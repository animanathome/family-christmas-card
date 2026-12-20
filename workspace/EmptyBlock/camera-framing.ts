import * as BABYLON from '@babylonjs/core'

import { BAND_FRACTION } from './frame-nine-slice'
import { PAINTED_ROOM, PAINT_FEATHER_PX, SCENE_H, SCENE_OVERSCALE, SCENE_W } from './scene-layout'

/**
 * Edit-mode camera framing: the view centre's offset from the card centre (world units, y down)
 * and a zoom (1 = the whole card contained). The camera always fills the whole screen (no
 * letterbox): the framed rect (SCENE_W/zoom × SCENE_H/zoom) is always fully visible and the
 * rest of the screen shows more room, or the backdrop extension (backdrop-extension.ts) where
 * the room ends.
 */
export type CameraFraming = { x: number; y: number; zoom: number }

/** Scene group transform (layout `scene`): offset in scene px (y down) and scale around the card centre. */
export type SceneTransform = { x: number; y: number; scale: number }

export const DEFAULT_FRAMING: CameraFraming = { x: 0, y: 0, zoom: 1 }
export const MIN_ZOOM = 0.5
export const MAX_ZOOM = 4

/** Keep zoom in range and the centre inside the room (x/y rounded to 0.1 for saving). */
export function clampFraming(f: CameraFraming): CameraFraming {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, f.zoom))
  // The centre may go anywhere on the extended painting (viewFit then clamps it per view size).
  const bx = Math.max(SCENE_W / 2, Math.abs(PAINT_SAFE.x.c) + PAINT_SAFE.x.size / 2)
  const by = Math.max(SCENE_H / 2, Math.abs(PAINT_SAFE.y.c) + PAINT_SAFE.y.size / 2)
  return {
    x: Math.round(Math.max(-bx, Math.min(bx, f.x)) * 10) / 10,
    y: Math.round(Math.max(-by, Math.min(by, f.y)) * 10) / 10,
    zoom: Math.round(zoom * 1000) / 1000,
  }
}

/**
 * Painted extent per axis in world units (y down): the extended room painting minus the
 * backdrop feather band, so a framing inside it never shows the fade. Room (depth 0) never
 * parallaxes.
 */
const PAINT_SAFE = {
  x: {
    c: (PAINTED_ROOM.left + PAINTED_ROOM.width / 2 - SCENE_W / 2) * SCENE_OVERSCALE,
    size: (PAINTED_ROOM.width - 2 * PAINT_FEATHER_PX) * SCENE_OVERSCALE,
  },
  y: {
    c: (PAINTED_ROOM.top + PAINTED_ROOM.height / 2 - SCENE_H / 2) * SCENE_OVERSCALE,
    size: (PAINTED_ROOM.height - 2 * PAINT_FEATHER_PX) * SCENE_OVERSCALE,
  },
}

/**
 * Centre clamp on one axis: a view that fits inside the painted area stays inside it (so the
 * camera can pan up/down/sideways past the room onto the extended painting). A view bigger
 * than the painted area contains the room and the painted area (the backdrop fade shows past it).
 */
function clampAxis(c: number, view: number, room: number, paint: { c: number; size: number }): number {
  let lo: number
  let hi: number
  if (view <= paint.size) {
    // The extended painting reaches past the room (ceiling, floor, sides): pan anywhere in it.
    lo = paint.c - (paint.size - view) / 2
    hi = paint.c + (paint.size - view) / 2
  } else {
    lo = -(view - room) / 2
    hi = (view - room) / 2
    const pm = Math.abs(paint.size - view) / 2
    const plo = Math.max(lo, paint.c - pm)
    const phi = Math.min(hi, paint.c + pm)
    if (plo <= phi) {
      lo = plo
      hi = phi
    }
  }
  return Math.max(lo, Math.min(hi, c))
}

/** True when a view of ww × wh world units (centred at cx, cy) shows nothing past the painted area. */
export function insidePaintedArea(fit: Pick<ViewFit, 'cx' | 'cy' | 'ww' | 'wh'>): boolean {
  const e = 1e-6
  return (
    Math.abs(fit.cx - PAINT_SAFE.x.c) + fit.ww / 2 <= PAINT_SAFE.x.size / 2 + e &&
    Math.abs(fit.cy - PAINT_SAFE.y.c) + fit.wh / 2 <= PAINT_SAFE.y.size / 2 + e
  )
}

/** Accepts anything from JSON; null when it is not a usable framing. */
export function sanitizeFraming(raw: unknown): CameraFraming | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
  return clampFraming({ x: num(o.x, 0), y: num(o.y, 0), zoom: num(o.zoom, 1) })
}

/**
 * How the framing lands on a view of viewW × viewH (CSS or render px).
 * World units: origin at the card centre, x right, y DOWN here (scene px × overscale).
 */
export type ViewFit = {
  /** Viewport rect in view px (letterbox outside it). */
  vx: number
  vy: number
  vw: number
  vh: number
  /** View px per world unit. */
  scale: number
  /** Visible world rect: centre and size (y down). */
  cx: number
  cy: number
  ww: number
  wh: number
}

export function viewFit(viewW: number, viewH: number, framing: CameraFraming): ViewFit {
  const f = clampFraming(framing)
  const fw = SCENE_W / f.zoom
  const fh = SCENE_H / f.zoom
  const scale = Math.max(1e-6, Math.min(viewW / fw, viewH / fh))
  // The camera covers the whole view; only the centre is clamped (see clampAxis).
  const ww = viewW / scale
  const wh = viewH / scale
  const cx = clampAxis(f.x, ww, SCENE_W, PAINT_SAFE.x)
  const cy = clampAxis(f.y, wh, SCENE_H, PAINT_SAFE.y)
  return { vx: 0, vy: 0, vw: viewW, vh: viewH, scale, cx, cy, ww, wh }
}

/**
 * The same view with the scene group transform folded in, so view px ↔ scene px helpers map
 * to the card's own (untransformed) scene px. Use for hit tests and screen overlays; camera
 * pan/zoom math keeps the plain viewFit.
 */
export function withSceneTransform(fit: ViewFit, t: SceneTransform | null | undefined): ViewFit {
  if (!t || (t.x === 0 && t.y === 0 && t.scale === 1)) return fit
  const s = Math.max(1e-6, t.scale)
  return {
    ...fit,
    scale: fit.scale * s,
    ww: fit.ww / s,
    wh: fit.wh / s,
    cx: (fit.cx - t.x * SCENE_OVERSCALE) / s,
    cy: (fit.cy - t.y * SCENE_OVERSCALE) / s,
  }
}

/**
 * Default opening framing, scene px (1344×756, y down): the whole family and Moka (Ambre's
 * left edge to just past Moka), just above the title down to the floor.
 */
export const DEFAULT_VIEW_RECT = { left: 100, top: 67, right: 1288, bottom: 756 } as const

/**
 * Framing that contains DEFAULT_VIEW_RECT inside the frame band on a view of viewW × viewH,
 * centred on it: landscape fits the height, portrait the width. Spare width/height shows the
 * room around it (and the backdrop extension past the room).
 */
export function defaultFraming(viewW: number, viewH: number): CameraFraming {
  const r = DEFAULT_VIEW_RECT
  const rw = (r.right - r.left) * SCENE_OVERSCALE
  const rh = (r.bottom - r.top) * SCENE_OVERSCALE
  const cx = ((r.left + r.right) / 2 - SCENE_W / 2) * SCENE_OVERSCALE
  const cy = ((r.top + r.bottom) / 2 - SCENE_H / 2) * SCENE_OVERSCALE
  const w = viewW > 0 ? viewW : SCENE_W
  const h = viewH > 0 ? viewH : SCENE_H
  // Keep the rect inside the frame band (its thickness follows the short side).
  const inset = BAND_FRACTION * Math.min(w, h)
  // viewFit scale = zoom × (contain scale at zoom 1).
  const want = Math.min((w - 2 * inset) / rw, (h - 2 * inset) / rh)
  const base = Math.min(w / SCENE_W, h / SCENE_H)
  // When the view would show past the painted room (e.g. 3:4), zoom in just enough to fill
  // it, as long as the rect still keeps at least half the frame band. Taller shapes keep the
  // band and show the backdrop fade instead.
  const fill = Math.max(w / PAINT_SAFE.x.size, h / PAINT_SAFE.y.size) * 1.003 // zoom is saved to 0.001
  const fillFits = Math.min((w - inset) / rw, (h - inset) / rh) >= fill
  const scale = want < fill && fillFits ? fill : want
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale / base))
  // Centre as far toward the rect centre as the room allows on this view.
  const fit = viewFit(w, h, { x: cx, y: cy, zoom })
  return clampFraming({ x: fit.cx, y: fit.cy, zoom })
}

/** View px → world (y down), unclamped. */
export function viewToWorld(fit: ViewFit, px: number, py: number): { x: number; y: number } {
  return { x: fit.cx - fit.ww / 2 + (px - fit.vx) / fit.scale, y: fit.cy - fit.wh / 2 + (py - fit.vy) / fit.scale }
}

/** View px → unscaled scene px (before overscale and layer parallax). Unclamped. */
export function viewToSceneFramed(fit: ViewFit, px: number, py: number): { x: number; y: number } {
  const w = viewToWorld(fit, px, py)
  return { x: SCENE_W / 2 + w.x / SCENE_OVERSCALE, y: SCENE_H / 2 + w.y / SCENE_OVERSCALE }
}

/** Like viewToSceneFramed, but null in the letterbox. */
export function viewToSceneInside(fit: ViewFit, px: number, py: number): { x: number; y: number } | null {
  if (px < fit.vx || py < fit.vy || px > fit.vx + fit.vw || py > fit.vy + fit.vh) return null
  return viewToSceneFramed(fit, px, py)
}

export function sceneToViewFramed(fit: ViewFit, sx: number, sy: number): { x: number; y: number } {
  const wx = (sx - SCENE_W / 2) * SCENE_OVERSCALE
  const wy = (sy - SCENE_H / 2) * SCENE_OVERSCALE
  return { x: fit.vx + (wx - fit.cx + fit.ww / 2) * fit.scale, y: fit.vy + (wy - fit.cy + fit.wh / 2) * fit.scale }
}

/** On-screen px per unscaled scene px (for minimum tap sizes). */
export function screenPerScenePx(fit: ViewFit): number {
  return fit.scale * SCENE_OVERSCALE
}

/**
 * New framing after zooming by `factor` so the world point under view px (px, py) stays put.
 * Uses the actual visible centre, so it behaves at the room edges too.
 */
export function zoomFramingAt(
  viewW: number,
  viewH: number,
  framing: CameraFraming,
  factor: number,
  px: number,
  py: number
): CameraFraming {
  const fit = viewFit(viewW, viewH, framing)
  const w = viewToWorld(fit, px, py)
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, clampFraming(framing).zoom * factor))
  const s1 = fit.scale * (zoom / clampFraming(framing).zoom)
  const vcx = viewW / 2
  const vcy = viewH / 2
  return clampFraming({ x: w.x - (px - vcx) / s1, y: w.y - (py - vcy) / s1, zoom })
}

/** Apply the framing to the orthographic card camera (call on resize and on every change). */
export function applyCameraFraming(camera: BABYLON.Camera, framing: CameraFraming): void {
  const engine = camera.getScene().getEngine()
  const w = engine.getRenderWidth()
  const h = engine.getRenderHeight()
  const fit = viewFit(w, h, framing)
  camera.viewport = new BABYLON.Viewport(fit.vx / w, fit.vy / h, fit.vw / w, fit.vh / h)
  camera.orthoLeft = fit.cx - fit.ww / 2
  camera.orthoRight = fit.cx + fit.ww / 2
  // World y is up in Babylon; fit.cy is y down.
  camera.orthoTop = -fit.cy + fit.wh / 2
  camera.orthoBottom = -fit.cy - fit.wh / 2
}
