import * as BABYLON from '@babylonjs/core'

import { shapeBounds } from './hit-test'
import { sceneToWorld, towardCameraZ, type LayerView } from './scene-layout'
import { tapPropCentre, type TapProp } from './tap-props'

/** Glow flash + a few twinkling stars over a tapped present / bauble / pane. */
const LIFE = 0.75
const GLOW_PEAK = 0.85
const STAR_SIZE = 16
const STAR_COUNT = { present: 5, bauble: 4, pane: 3 } as const
/** Warm gold for presents and baubles, frosty blue-white for glass panes. */
const WARM = new BABYLON.Color3(1, 0.86, 0.55)
const FROST = new BABYLON.Color3(0.75, 0.88, 1)

type Burst = {
  prop: TapProp
  layerId: string
  t: number
  glow: BABYLON.Mesh
  glowMat: BABYLON.StandardMaterial
  stars: { mesh: BABYLON.Mesh; vx: number; vy: number; spin: number }[]
  cx: number
  cy: number
}

export class TapSparkles {
  private bursts: Burst[] = []
  private glowTex: BABYLON.DynamicTexture
  private starTex: BABYLON.DynamicTexture
  private starMats: { warm: BABYLON.StandardMaterial; frost: BABYLON.StandardMaterial }

  constructor(
    private scene: BABYLON.Scene,
    private views: Map<string, LayerView>
  ) {
    this.glowTex = makeTexture(scene, 'tapGlowTex', drawGlow)
    this.starTex = makeTexture(scene, 'tapStarTex', drawStar)
    this.starMats = {
      warm: additiveMaterial(scene, 'tapStarWarm', this.starTex, WARM),
      frost: additiveMaterial(scene, 'tapStarFrost', this.starTex, FROST),
    }
  }

  burst(prop: TapProp): void {
    const view = this.views.get(prop.layerId)
    if (!view) return
    // Retrigger: one burst per prop at a time.
    const old = this.bursts.findIndex((b) => b.prop.id === prop.id)
    if (old >= 0) this.disposeBurst(this.bursts.splice(old, 1)[0])

    const parent = view.mesh.parent ?? null
    const b = shapeBounds(prop.shape)
    const c = tapPropCentre(prop)
    const frost = prop.kind === 'pane'
    const z = view.mesh.position.z + 0.25 * towardCameraZ(this.scene)
    const order = view.mesh.alphaIndex + 0.5

    const glow = BABYLON.MeshBuilder.CreatePlane('tapGlow-' + prop.id, { size: 1 }, this.scene)
    glow.parent = parent
    glow.isPickable = false
    const pad = frost ? 1.15 : 1.9
    glow.scaling.set(b.width * pad, b.height * pad, 1)
    glow.alphaIndex = order
    const glowMat = additiveMaterial(this.scene, 'tapGlowMat-' + prop.id, this.glowTex, frost ? FROST : WARM)
    glowMat.alpha = GLOW_PEAK
    glow.material = glowMat

    const stars: Burst['stars'] = []
    const n = STAR_COUNT[prop.kind]
    for (let i = 0; i < n; i++) {
      const mesh = BABYLON.MeshBuilder.CreatePlane('tapStar-' + prop.id + '-' + i, { size: STAR_SIZE }, this.scene)
      mesh.parent = parent
      mesh.isPickable = false
      mesh.alphaIndex = order
      mesh.material = frost ? this.starMats.frost : this.starMats.warm
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.8
      const speed = 40 + Math.random() * 40
      stars.push({ mesh, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 30, spin: (Math.random() - 0.5) * 8 })
      mesh.position.z = z
    }
    glow.position.z = z
    const burst: Burst = { prop, layerId: prop.layerId, t: 0, glow, glowMat, stars, cx: c.x, cy: c.y }
    this.bursts.push(burst)
    this.place(burst, { x: 0, y: 0 })
  }

  /** `offsets`: each layer's current local parallax shift (CardFeedback.offsets). */
  update(dt: number, offsets: ReadonlyMap<string, { x: number; y: number }>): void {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]
      b.t += dt
      if (b.t >= LIFE) {
        this.disposeBurst(b)
        this.bursts.splice(i, 1)
        continue
      }
      this.place(b, offsets.get(b.layerId) ?? { x: 0, y: 0 })
    }
  }

  activeCount(): number {
    return this.bursts.length
  }

  dispose(): void {
    for (const b of this.bursts) this.disposeBurst(b)
    this.bursts = []
    this.starMats.warm.dispose()
    this.starMats.frost.dispose()
    this.glowTex.dispose()
    this.starTex.dispose()
  }

  private place(b: Burst, off: { x: number; y: number }): void {
    const p = b.t / LIFE
    const w = sceneToWorld(b.cx, b.cy)
    b.glow.position.x = w.x + off.x
    b.glow.position.y = w.y - off.y
    b.glowMat.alpha = GLOW_PEAK * Math.exp(-4 * b.t) * (p < 0.08 ? p / 0.08 : 1)
    for (const s of b.stars) {
      const e = 1 - (1 - p) * (1 - p)
      s.mesh.position.x = w.x + off.x + s.vx * e
      s.mesh.position.y = w.y - off.y - s.vy * e
      s.mesh.rotation.z = s.spin * b.t
      const scale = Math.sin(Math.PI * Math.min(1, p * 1.1)) * 1.1 + 0.05
      s.mesh.scaling.set(scale, scale, 1)
      s.mesh.visibility = 1 - p * p
    }
  }

  private disposeBurst(b: Burst): void {
    b.glow.dispose()
    b.glowMat.dispose()
    for (const s of b.stars) s.mesh.dispose()
  }
}

function makeTexture(
  scene: BABYLON.Scene,
  name: string,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
): BABYLON.DynamicTexture {
  const size = 128
  const tex = new BABYLON.DynamicTexture(name, { width: size, height: size }, scene, true)
  const ctx = tex.getContext() as CanvasRenderingContext2D
  ctx.clearRect(0, 0, size, size)
  draw(ctx, size)
  tex.hasAlpha = true
  tex.update()
  return tex
}

function drawGlow(ctx: CanvasRenderingContext2D, s: number): void {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
}

/** Four-point twinkle star with a soft core. */
function drawStar(ctx: CanvasRenderingContext2D, s: number): void {
  const c = s / 2
  const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.45)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  const r = c * 0.95
  const w = c * 0.12
  ctx.moveTo(c, c - r)
  ctx.quadraticCurveTo(c + w, c - w, c + r, c)
  ctx.quadraticCurveTo(c + w, c + w, c, c + r)
  ctx.quadraticCurveTo(c - w, c + w, c - r, c)
  ctx.quadraticCurveTo(c - w, c - w, c, c - r)
  ctx.fill()
}

function additiveMaterial(
  scene: BABYLON.Scene,
  name: string,
  tex: BABYLON.Texture,
  tint: BABYLON.Color3
): BABYLON.StandardMaterial {
  const mat = new BABYLON.StandardMaterial(name, scene)
  mat.disableLighting = true
  mat.diffuseTexture = tex
  mat.emissiveTexture = tex
  mat.diffuseColor = BABYLON.Color3.Black()
  mat.emissiveColor = tint.clone()
  mat.specularColor = BABYLON.Color3.Black()
  mat.useAlphaFromDiffuseTexture = true
  mat.alphaMode = BABYLON.Constants.ALPHA_ADD
  // Flipped edit groups mirror their children: keep both faces.
  mat.backFaceCulling = false
  return mat
}
