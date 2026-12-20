import * as BABYLON from '@babylonjs/core'

import type { ContentAssetRef } from '@/lib/interactive-store/content-asset-refs'

import {
  GOLD_ART,
  HOLLY_ART,
  drawNineSlice,
  nineSliceLayout,
  type FrameArt,
  type NineSliceCtx,
  type NineSliceLayout,
} from './frame-nine-slice'
import { towardCameraZ } from './scene-layout'

/** content.json assetRefs roles of the holly 9-slice frame art (transparent PNGs). */
export const FRAME_CORNER_PIN_ID = 'frameCorner'
export const FRAME_EDGE_PIN_ID = 'frameEdge'
/** Above every scene layer, notes (100) and the finale title (1000); GUI (HUD, edit UI) draws after. */
export const FRAME_ALPHA_INDEX = 5000

/** The selectable frames (edit-mode layers "Frame: holly" / "Frame: gold"). */
export type FrameId = 'holly' | 'gold'
export type FrameStyle = { id: FrameId; label: string; cornerPin: string; edgePin: string; art: FrameArt; alphaIndex: number }
export const FRAME_STYLES: readonly FrameStyle[] = [
  { id: 'holly', label: 'Frame: holly', cornerPin: FRAME_CORNER_PIN_ID, edgePin: FRAME_EDGE_PIN_ID, art: HOLLY_ART, alphaIndex: FRAME_ALPHA_INDEX },
  { id: 'gold', label: 'Frame: gold', cornerPin: 'frameGoldCorner', edgePin: 'frameGoldEdge', art: GOLD_ART, alphaIndex: FRAME_ALPHA_INDEX + 1 },
]
/** Visibility when neither content.json nor a save says otherwise. */
export const FRAME_DEFAULT_VISIBLE: Record<FrameId, boolean> = { holly: false, gold: true }

/** World z of the plane: between the layers (≈ 0) and the camera (1000), toward the camera. */
const FRAME_Z = 900

export type FramePins = { corner?: ContentAssetRef | null; edge?: ContentAssetRef | null }
export type FrameImageLoader = (pin: ContentAssetRef) => Promise<CanvasImageSource | null>
/** Pixel size of the area the frame covers (the card camera's viewport) and the CSS→device ratio. */
export type FrameScreen = { width: number; height: number; dpr: number }

/** Offscreen canvas the frame is composed into, uploaded as the plane's texture. */
export interface FrameSurface {
  texture: BABYLON.Texture
  ctx: NineSliceCtx
  commit(): void
  dispose(): void
}
export type FrameSurfaceFactory = (width: number, height: number) => FrameSurface

export type FrameOverlayOptions = {
  createSurface?: FrameSurfaceFactory
  getScreen?: (camera: BABYLON.Camera) => FrameScreen
  /** Art proportions (default holly). */
  art?: FrameArt
  /** Mesh / texture name suffix, so two frames are told apart in the inspector. */
  name?: string
  alphaIndex?: number
}

/**
 * Decorative 9-slice frame locked to the screen. The corner + edge art is composed once into an
 * offscreen canvas (DynamicTexture) sized to the card viewport in device px, and recomposed only
 * when that size or the DPR changes. The plane is stretched every frame over the camera's ortho
 * rect, so it never moves with pan/zoom or parallax. Missing pins = no mesh at all. Never
 * pickable, never a hit target. Syncs from onBeforeRender, so it follows edit-mode camera moves
 * and the Frame toggle while the card is paused.
 */
export class FrameOverlay {
  private mesh: BABYLON.Mesh | null = null
  private material: BABYLON.StandardMaterial | null = null
  private surface: FrameSurface | null = null
  private images: { corner: CanvasImageSource; edge: CanvasImageSource } | null = null
  private layout: NineSliceLayout | null = null
  private builtKey = ''
  private rebuilds = 0
  private generation = 0
  private pinKey = 'null'
  private state: 'no-pins' | 'loading' | 'ready' | 'load-failed' = 'no-pins'
  private error: string | null = null
  private readonly observer: BABYLON.Observer<BABYLON.Scene> | null
  private readonly createSurface: FrameSurfaceFactory
  private readonly getScreen: (camera: BABYLON.Camera) => FrameScreen
  private readonly art: FrameArt
  private readonly name: string
  private readonly alphaIndex: number

  constructor(
    private readonly scene: BABYLON.Scene,
    private readonly getCamera: () => BABYLON.Camera | null,
    private readonly isEnabled: () => boolean,
    private readonly load: FrameImageLoader,
    opts: FrameOverlayOptions = {}
  ) {
    this.art = opts.art ?? HOLLY_ART
    this.name = 'frameOverlay' + (opts.name ? '-' + opts.name : '')
    this.alphaIndex = opts.alphaIndex ?? FRAME_ALPHA_INDEX
    this.createSurface = opts.createSurface ?? ((w, h) => createDynamicSurface(scene, w, h, this.name + 'Canvas'))
    this.getScreen = opts.getScreen ?? ((cam) => engineScreen(scene.getEngine(), cam))
    this.observer = scene.onBeforeRenderObservable.add(() => this.sync())
  }

  /** Apply the corner + edge pins (either missing = no frame). Reloads only when they changed. */
  async setPins(pins: FramePins): Promise<void> {
    const corner = pins.corner ?? null
    const edge = pins.edge ?? null
    const key = JSON.stringify(corner && edge ? [corner, edge] : null)
    if (key === this.pinKey) return
    this.pinKey = key
    const gen = ++this.generation
    if (!corner || !edge) {
      this.state = 'no-pins'
      this.clear()
      return
    }
    this.state = 'loading'
    let loaded: [CanvasImageSource | null, CanvasImageSource | null] = [null, null]
    try {
      loaded = await Promise.all([this.load(corner), this.load(edge)])
    } catch (err) {
      console.warn('[ChristmasCard] Failed to load the frame art.', err)
    }
    if (gen !== this.generation) return
    if (!loaded[0] || !loaded[1]) {
      this.state = 'load-failed'
      this.clear()
      return
    }
    this.state = 'ready'
    this.clear()
    this.images = { corner: loaded[0], edge: loaded[1] }
    this.createMesh()
    this.sync()
  }

  /** True when the frame is on screen (art loaded, composed and showFrame on). */
  isDrawing(): boolean {
    return !!this.mesh && !!this.surface && this.mesh.isVisible && this.isEnabled()
  }

  /** The frame plane (null when there is no frame). Exposed for checks. */
  getMesh(): BABYLON.Mesh | null {
    return this.mesh
  }

  /** Current 9-slice layout in device px (null until composed). Exposed for checks. */
  getLayout(): NineSliceLayout | null {
    return this.layout
  }

  snapshot(): Record<string, unknown> {
    const l = this.layout
    const mesh = this.mesh
    return {
      state: this.state,
      loaded: !!this.images,
      corner: this.images ? imageSize(this.images.corner) : null,
      edge: this.images ? imageSize(this.images.edge) : null,
      enabled: this.isEnabled(),
      meshVisible: mesh?.isVisible ?? false,
      drawing: this.isDrawing(),
      canvas: l ? { w: l.width, h: l.height } : null,
      size: this.builtKey || null,
      rebuilds: this.rebuilds,
      band: l ? Math.round(l.band) : null,
      cornerPx: l ? l.corner : null,
      tiles: l ? { top: l.top.length, bottom: l.bottom.length, left: l.left.length, right: l.right.length } : null,
      plane: mesh
        ? {
            x: Math.round(mesh.position.x),
            y: Math.round(mesh.position.y),
            z: Math.round(mesh.position.z),
            w: Math.round(mesh.scaling.x),
            h: Math.round(mesh.scaling.y),
          }
        : null,
      error: this.error,
    }
  }

  /** Stretch over the visible card rect, apply the showFrame toggle, recompose on resize. */
  sync(): void {
    const mesh = this.mesh
    if (!mesh) return
    const enabled = this.isEnabled()
    const cam = this.getCamera()
    if (enabled && cam) {
      this.compose(this.getScreen(cam))
      const l = cam.orthoLeft ?? 0
      const r = cam.orthoRight ?? 0
      const t = cam.orthoTop ?? 0
      const b = cam.orthoBottom ?? 0
      // Ortho bounds are relative to the camera, which sits on the z axis looking at the origin.
      mesh.position.set(cam.position.x + (l + r) / 2, cam.position.y + (t + b) / 2, FRAME_Z * towardCameraZ(this.scene))
      mesh.scaling.set(Math.max(1e-3, r - l), Math.max(1e-3, t - b), 1)
    }
    // Never show the plane without its composed texture (it would draw as a white sheet).
    const visible = enabled && !!cam && !!this.surface
    if (mesh.isVisible !== visible) mesh.isVisible = visible
  }

  dispose(): void {
    this.generation++
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer)
    this.clear()
  }

  /** Rebuild the cached canvas only when the pixel size or DPR changed. */
  private compose(screen: FrameScreen): void {
    const images = this.images
    const material = this.material
    if (!images || !material) return
    const w = Math.round(screen.width)
    const h = Math.round(screen.height)
    if (w < 2 || h < 2) return
    const key = `${w}x${h}@${screen.dpr.toFixed(3)}`
    if (key === this.builtKey) return
    this.builtKey = key
    const layout = nineSliceLayout(w, h, screen.dpr, this.art)
    let surface: FrameSurface | null = null
    try {
      surface = this.createSurface(w, h)
      drawNineSlice(surface.ctx, layout, images.corner, images.edge)
      surface.commit()
    } catch (err) {
      // e.g. a tainted canvas refused by texImage2D. Keep the old surface; retry on next resize.
      surface?.dispose()
      this.error = 'compose: ' + (err instanceof Error ? err.message : String(err))
      console.warn('[FrameOverlay] could not compose the frame.', err)
      return
    }
    this.error = null
    surface.texture.hasAlpha = true
    surface.texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE
    surface.texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE
    material.diffuseTexture = surface.texture
    material.emissiveTexture = surface.texture
    this.surface?.dispose()
    this.surface = surface
    this.layout = layout
    this.rebuilds++
  }

  private createMesh(): void {
    const mesh = BABYLON.MeshBuilder.CreatePlane(this.name, { size: 1 }, this.scene)
    mesh.isPickable = false
    mesh.alphaIndex = this.alphaIndex
    // One screen-sized plane: never frustum-cull it, hidden until its texture is composed.
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isVisible = false
    const mat = new BABYLON.StandardMaterial(this.name + 'Mat', this.scene)
    // Unlit: art through emissive, alpha from diffuse (see LESSONS: unlit layers render black).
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
  }

  private clear(): void {
    this.surface?.dispose()
    this.material?.dispose()
    this.mesh?.dispose()
    this.surface = null
    this.material = null
    this.mesh = null
    this.images = null
    this.layout = null
    this.builtKey = ''
  }
}

function imageSize(src: CanvasImageSource): { w: number; h: number } {
  const s = src as { naturalWidth?: number; naturalHeight?: number; width?: unknown; height?: unknown }
  const num = (v: unknown): number => (typeof v === 'number' ? v : 0)
  return { w: s.naturalWidth || num(s.width), h: s.naturalHeight || num(s.height) }
}

/** Card viewport size in device px, and device px per CSS px. */
function engineScreen(engine: BABYLON.AbstractEngine, cam: BABYLON.Camera): FrameScreen {
  const rw = engine.getRenderWidth()
  const rh = engine.getRenderHeight()
  const vp = cam.viewport
  let dpr = 1 / Math.max(1e-3, engine.getHardwareScalingLevel())
  const cssWidth = (engine.getRenderingCanvas() as HTMLCanvasElement | null)?.clientWidth ?? 0
  if (cssWidth > 0) dpr = rw / cssWidth
  return { width: rw * vp.width, height: rh * vp.height, dpr }
}

function createDynamicSurface(scene: BABYLON.Scene, width: number, height: number, name: string): FrameSurface {
  const texture = new BABYLON.DynamicTexture(
    name,
    { width, height },
    scene,
    false,
    BABYLON.Texture.BILINEAR_SAMPLINGMODE
  )
  return {
    texture,
    ctx: texture.getContext() as unknown as NineSliceCtx,
    commit: () => texture.update(),
    dispose: () => texture.dispose(),
  }
}
