import * as BABYLON from '@babylonjs/core'

import { FRAME_ALPHA_INDEX } from './frame-overlay'
import { towardCameraZ } from './scene-layout'

/** Just under the frames (5000 / 5001); GUI (HUD, edit UI) draws after both. */
export const GUIDE_ALPHA_INDEX = FRAME_ALPHA_INDEX - 1
/** World z: in front of the layers, just behind the frame plane (900). */
const GUIDE_Z = 890

export type GuideKind = 'centre' | 'quarter' | 'eighth'
export type GuideLine = { fraction: number; kind: GuideKind }

/** Vertical guides at every 1/8 of the visible card width: centre, quarters, then eighths. */
export function guideLines(): GuideLine[] {
  const out: GuideLine[] = []
  for (let i = 1; i < 8; i++) {
    out.push({ fraction: i / 8, kind: i === 4 ? 'centre' : i % 2 === 0 ? 'quarter' : 'eighth' })
  }
  return out
}

/** Line look per kind, CSS px: white core over a dark outline, semi-transparent. */
const STYLE: Record<GuideKind, { core: number; outline: number; alpha: number }> = {
  centre: { core: 2, outline: 1, alpha: 0.9 },
  quarter: { core: 1.25, outline: 0.75, alpha: 0.65 },
  eighth: { core: 1, outline: 0.5, alpha: 0.35 },
}

/**
 * Edit-mode vertical guide lines, drawn into a screen-sized DynamicTexture on a world plane that
 * is stretched over the card camera's ortho rect every frame (like the frame overlay), so the
 * lines sit at fixed fractions of the visible card on any aspect ratio. Recomposed only when the
 * viewport size / DPR changes. Never pickable; hidden whenever `isEnabled()` is false.
 */
export class GuideLinesOverlay {
  private mesh: BABYLON.Mesh
  private material: BABYLON.StandardMaterial
  private texture: BABYLON.DynamicTexture | null = null
  private builtKey = ''
  private readonly observer: BABYLON.Observer<BABYLON.Scene> | null

  constructor(
    private readonly scene: BABYLON.Scene,
    private readonly getCamera: () => BABYLON.Camera | null,
    private readonly isEnabled: () => boolean
  ) {
    const mesh = BABYLON.MeshBuilder.CreatePlane('editGuideLines', { size: 1 }, scene)
    mesh.isPickable = false
    mesh.alphaIndex = GUIDE_ALPHA_INDEX
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isVisible = false
    const mat = new BABYLON.StandardMaterial('editGuideLinesMat', scene)
    // Unlit: colour through emissive, alpha from diffuse (LESSONS: unlit layers render black).
    mat.disableLighting = true
    mat.diffuseColor = BABYLON.Color3.Black()
    mat.specularColor = BABYLON.Color3.Black()
    mat.emissiveColor = BABYLON.Color3.White()
    mat.useAlphaFromDiffuseTexture = true
    mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND
    mat.backFaceCulling = false
    mat.disableDepthWrite = true
    mesh.material = mat
    this.mesh = mesh
    this.material = mat
    this.observer = scene.onBeforeRenderObservable.add(() => this.sync())
  }

  isDrawing(): boolean {
    return this.mesh.isVisible
  }

  snapshot(): Record<string, unknown> {
    return {
      drawing: this.mesh.isVisible,
      size: this.builtKey || null,
      lines: guideLines().length,
    }
  }

  sync(): void {
    const cam = this.getCamera()
    const enabled = this.isEnabled() && !!cam
    if (enabled && cam) {
      this.compose(cam)
      const l = cam.orthoLeft ?? 0
      const r = cam.orthoRight ?? 0
      const t = cam.orthoTop ?? 0
      const b = cam.orthoBottom ?? 0
      this.mesh.position.set(cam.position.x + (l + r) / 2, cam.position.y + (t + b) / 2, GUIDE_Z * towardCameraZ(this.scene))
      this.mesh.scaling.set(Math.max(1e-3, r - l), Math.max(1e-3, t - b), 1)
    }
    const visible = enabled && !!this.texture
    if (this.mesh.isVisible !== visible) this.mesh.isVisible = visible
  }

  dispose(): void {
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer)
    this.texture?.dispose()
    this.material.dispose()
    this.mesh.dispose()
    this.texture = null
  }

  private compose(cam: BABYLON.Camera): void {
    const engine = this.scene.getEngine()
    const vp = cam.viewport
    const w = Math.round(engine.getRenderWidth() * vp.width)
    const h = Math.round(engine.getRenderHeight() * vp.height)
    if (w < 2 || h < 2) return
    const cssW = (engine.getRenderingCanvas() as HTMLCanvasElement | null)?.clientWidth ?? 0
    const dpr = cssW > 0 ? engine.getRenderWidth() / cssW : 1 / Math.max(1e-3, engine.getHardwareScalingLevel())
    const key = `${w}x${h}@${dpr.toFixed(3)}`
    if (key === this.builtKey) return
    this.builtKey = key
    const tex = new BABYLON.DynamicTexture('editGuideLinesTex', { width: w, height: h }, this.scene, false)
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
    ctx.clearRect(0, 0, w, h)
    for (const line of guideLines()) {
      const s = STYLE[line.kind]
      const x = Math.round(line.fraction * w)
      const core = Math.max(1, Math.round(s.core * dpr))
      const outline = Math.max(1, Math.round(s.outline * dpr))
      const left = x - Math.floor(core / 2)
      ctx.globalAlpha = s.alpha
      ctx.fillStyle = 'rgba(20,10,6,0.9)'
      ctx.fillRect(left - outline, 0, core + outline * 2, h)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(left, 0, core, h)
    }
    ctx.globalAlpha = 1
    tex.update()
    tex.hasAlpha = true
    tex.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE
    tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE
    this.material.diffuseTexture = tex
    this.material.emissiveTexture = tex
    this.texture?.dispose()
    this.texture = tex
  }
}
