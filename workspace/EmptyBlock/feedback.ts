import * as BABYLON from '@babylonjs/core'

import { BEATS_PER_BAR } from './beat-clock'
import { SINGER_IDS, type OrnamentId, type SingerId } from './card-events'
import { parallaxShift } from './parallax'
import { SINGER_NOTE_ANCHORS, sceneToWorld, towardCameraZ, type LayerView } from './scene-layout'

/** Not-singing brightness (singing = 1). */
const IDLE_BRIGHTNESS = 0.84
const BRIGHTNESS_RATE = 22
/**
 * Singer tap "pop" so every tap reads instantly: a quick scale about the layer's bottom pivot
 * (scene-layout.ts), so feet never leave the floor. People get no code-driven bob or breathing,
 * and Moka gets no code motion at all: their video clips carry all body motion (moka-clips.ts).
 */
const POP_SCALE = 0.05
const POP_DURATION = 0.2
/** Ornament swing from its hook + glow. */
const WOBBLE_ANGLE = 0.3
const WOBBLE_FREQ = 15
const WOBBLE_DECAY = 3.2
const GLOW_PEAK = 0.9
const GLOW_DECAY = 3.5
/** Floating notes. */
const NOTE_SIZE = 38
const NOTE_RISE = 80
const NOTE_LIFE = 1.6

type Anim = {
  popT: number
  wobbleT: number
  brightness: number
}

type Note = { mesh: BABYLON.Mesh; t: number; singer: SingerId; x: number; y: number; drift: number }

export class CardFeedback {
  private singing: Record<SingerId, boolean> = { manu: false, ambre: false, lani: false, marlo: false }
  private anims = new Map<string, Anim>()
  private glows = new Map<OrnamentId, BABYLON.Mesh>()
  private glowMaterials = new Map<OrnamentId, BABYLON.StandardMaterial>()
  private notes: Note[] = []
  private noteMaterials: BABYLON.StandardMaterial[] = []
  private noteFlip = 0
  private glowTexture: BABYLON.DynamicTexture
  /** Current parallax shift per layer id, scene px (x right, y down). */
  readonly offsets = new Map<string, { x: number; y: number }>()

  constructor(
    private scene: BABYLON.Scene,
    private root: BABYLON.TransformNode,
    private views: Map<string, LayerView>
  ) {
    for (const id of views.keys()) {
      this.anims.set(id, { popT: 99, wobbleT: 99, brightness: 1 })
      this.offsets.set(id, { x: 0, y: 0 })
    }
    for (const id of SINGER_IDS) {
      const a = this.anims.get(id)
      if (a) a.brightness = IDLE_BRIGHTNESS
    }
    this.glowTexture = makeGlowTexture(scene)
    for (const view of views.values()) {
      if (view.def.kind === 'ornament') this.createGlow(view)
    }
    this.noteMaterials = ['♪', '♫'].map((glyph, i) => makeNoteMaterial(scene, glyph, i))
  }

  isSinging(id: SingerId): boolean {
    return this.singing[id]
  }

  singingSnapshot(): Record<SingerId, boolean> {
    return { ...this.singing }
  }

  toggleSinger(id: SingerId): boolean {
    const on = !this.singing[id]
    this.singing[id] = on
    const a = this.anims.get(id)
    if (a) a.popT = 0
    if (on) this.spawnNote(id)
    return on
  }

  /** Force a singer's visual state (the music engine is the truth). */
  setSinging(id: SingerId, on: boolean): void {
    if (this.singing[id] === on) return
    this.singing[id] = on
  }

  wobbleOrnament(id: OrnamentId): void {
    const a = this.anims.get(id)
    if (a) a.wobbleT = 0
  }

  /** Song beats only spawn floating notes now (downbeats); nobody moves on the beat. */
  onBeat(beatIndex: number): void {
    if (beatIndex % BEATS_PER_BAR !== 0) return
    for (const id of SINGER_IDS) {
      if (this.singing[id]) this.spawnNote(id)
    }
  }

  update(dt: number, parallax: { x: number; y: number }): void {
    for (const [id, view] of this.views) {
      const a = this.anims.get(id)
      if (!a) continue
      const def = view.def
      const off = this.offsets.get(id)!
      const shift = parallaxShift(parallax, def.depth)
      // Offsets are local to the group node: a flipped group mirrors x, so negate to keep the
      // on-screen parallax direction (hit targets read these local offsets too).
      off.x = shift.x * mirrorSign(view.mesh)
      off.y = shift.y

      let rot = 0
      let sx = 1
      let sy = 1

      if (def.kind === 'singer') {
        const target = this.singing[id as SingerId] ? 1 : IDLE_BRIGHTNESS
        a.brightness += (target - a.brightness) * (1 - Math.exp(-BRIGHTNESS_RATE * dt))
        view.material.emissiveColor.set(a.brightness, a.brightness, a.brightness)
        a.popT += dt
        if (a.popT < POP_DURATION) {
          const s = 1 + POP_SCALE * Math.sin((Math.PI * a.popT) / POP_DURATION)
          sx = s
          sy = s
        }
      } else if (def.kind === 'ornament') {
        a.wobbleT += dt
        const decay = Math.exp(-WOBBLE_DECAY * a.wobbleT)
        if (decay > 0.002) rot = WOBBLE_ANGLE * decay * Math.sin(WOBBLE_FREQ * a.wobbleT)
        const glow = this.glows.get(id as OrnamentId)
        const gm = this.glowMaterials.get(id as OrnamentId)
        if (glow && gm) {
          const g = GLOW_PEAK * Math.exp(-GLOW_DECAY * a.wobbleT)
          gm.alpha = g
          glow.isVisible = g > 0.01
          glow.position.x = view.base.x + off.x
          glow.position.y = view.base.y - off.y
        }
      }
      // Moka (kind 'dog') gets parallax only: her bark / howl motion lives in her clips (moka-clips.ts).

      view.mesh.position.x = view.base.x + off.x
      view.mesh.position.y = view.base.y - off.y
      view.mesh.rotation.z = rot
      view.mesh.scaling.set(sx, sy, 1)
    }
    this.updateNotes(dt)
  }

  dispose(): void {
    for (const n of this.notes) n.mesh.dispose()
    this.notes = []
    for (const g of this.glows.values()) g.dispose()
    for (const m of this.glowMaterials.values()) m.dispose()
    this.glows.clear()
    this.glowMaterials.clear()
    for (const m of this.noteMaterials) {
      m.diffuseTexture?.dispose()
      m.dispose()
    }
    this.noteMaterials = []
    this.glowTexture.dispose()
  }

  private createGlow(view: LayerView): void {
    const id = view.def.id as OrnamentId
    const size = Math.max(view.def.width, view.def.height) * 1.9
    const mesh = BABYLON.MeshBuilder.CreatePlane('glow-' + id, { size }, this.scene)
    // Sibling of the ornament (its edit-mode group node), so it follows layout moves.
    mesh.parent = view.mesh.parent ?? this.root
    mesh.isPickable = false
    mesh.position.set(view.base.x, view.base.y, view.mesh.position.z + 0.25 * towardCameraZ(this.scene))
    mesh.alphaIndex = view.mesh.alphaIndex + 0.5
    const mat = new BABYLON.StandardMaterial('glowMat-' + id, this.scene)
    mat.disableLighting = true
    mat.diffuseTexture = this.glowTexture
    mat.emissiveTexture = this.glowTexture
    mat.diffuseColor = BABYLON.Color3.Black()
    mat.emissiveColor = BABYLON.Color3.White()
    mat.useAlphaFromDiffuseTexture = true
    mat.alphaMode = BABYLON.Constants.ALPHA_ADD
    mat.backFaceCulling = false
    mat.alpha = 0
    mesh.material = mat
    mesh.isVisible = false
    this.glows.set(id, mesh)
    this.glowMaterials.set(id, mat)
  }

  private spawnNote(singer: SingerId): void {
    const anchor = SINGER_NOTE_ANCHORS[singer]
    const mat = this.noteMaterials[this.noteFlip++ % this.noteMaterials.length]
    const mesh = BABYLON.MeshBuilder.CreatePlane('note-' + singer, { size: NOTE_SIZE }, this.scene)
    // The singer's edit-mode group node, so notes pop from the moved / scaled singer.
    mesh.parent = this.views.get(singer)?.mesh.parent ?? this.root
    mesh.isPickable = false
    mesh.material = mat
    mesh.alphaIndex = 100
    const jitter = (Math.random() - 0.5) * 24
    this.notes.push({ mesh, t: 0, singer, x: anchor.x + jitter, y: anchor.y, drift: Math.random() * 6 })
    this.placeNote(this.notes[this.notes.length - 1])
  }

  private updateNotes(dt: number): void {
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i]
      n.t += dt
      if (n.t >= NOTE_LIFE) {
        n.mesh.dispose()
        this.notes.splice(i, 1)
        continue
      }
      this.placeNote(n)
    }
  }

  private placeNote(n: Note): void {
    const p = n.t / NOTE_LIFE
    const off = this.offsets.get(n.singer) ?? { x: 0, y: 0 }
    const x = n.x + Math.sin(n.t * 5 + n.drift) * 8 + off.x
    const y = n.y - NOTE_RISE * easeOut(p) + off.y
    const w = sceneToWorld(x, y)
    n.mesh.position.set(w.x, w.y, 40 * towardCameraZ(this.scene))
    const s = 0.6 + 0.5 * Math.min(1, p * 5)
    // Counter a flipped singer's mirror so the ♪ glyph never reads backwards.
    n.mesh.scaling.set(s * mirrorSign(n.mesh), s, 1)
    n.mesh.rotation.z = Math.sin(n.t * 6 + n.drift) * 0.25
    n.mesh.visibility = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3
  }
}

/** -1 when the mesh's parent (its edit-mode group node) is mirrored by a layout flip. */
function mirrorSign(mesh: BABYLON.Node): number {
  const parent = mesh.parent as BABYLON.TransformNode | null
  return parent && parent.scaling && parent.scaling.x < 0 ? -1 : 1
}

function easeOut(p: number): number {
  return 1 - (1 - p) * (1 - p)
}

function makeGlowTexture(scene: BABYLON.Scene): BABYLON.DynamicTexture {
  const tex = new BABYLON.DynamicTexture('ornamentGlow', { width: 128, height: 128 }, scene, true)
  const ctx = tex.getContext() as CanvasRenderingContext2D
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,236,170,1)')
  g.addColorStop(0.35, 'rgba(255,205,110,0.55)')
  g.addColorStop(1, 'rgba(255,170,60,0)')
  ctx.clearRect(0, 0, 128, 128)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  tex.hasAlpha = true
  tex.update()
  return tex
}

function makeNoteMaterial(scene: BABYLON.Scene, glyph: string, i: number): BABYLON.StandardMaterial {
  const tex = new BABYLON.DynamicTexture('noteTex' + i, { width: 128, height: 128 }, scene, true)
  const ctx = tex.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, 128, 128)
  ctx.font = 'bold 104px "Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(255,190,80,0.9)'
  ctx.shadowBlur = 14
  ctx.lineWidth = 6
  ctx.strokeStyle = 'rgba(70,20,10,0.85)'
  ctx.strokeText(glyph, 64, 68)
  ctx.fillStyle = '#ffd46b'
  ctx.fillText(glyph, 64, 68)
  tex.hasAlpha = true
  tex.update()
  const mat = new BABYLON.StandardMaterial('noteMat' + i, scene)
  mat.disableLighting = true
  mat.diffuseTexture = tex
  mat.emissiveTexture = tex
  mat.diffuseColor = BABYLON.Color3.Black()
  mat.emissiveColor = BABYLON.Color3.White()
  mat.useAlphaFromDiffuseTexture = true
  mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND
  mat.backFaceCulling = false
  return mat
}
