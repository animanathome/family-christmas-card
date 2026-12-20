import { MAX_ZOOM, MIN_ZOOM, viewFit, viewToWorld, type CameraFraming } from './camera-framing'

/**
 * Smooth edit-mode camera: input sets a target framing, `step` eases the shown framing toward it.
 * Zoom eases in log space with the room point under the cursor held fixed; pans ease linearly and
 * keep drifting after a flick (inertia). Targets are clamped to the visible room edge on this view.
 * Pure (no Babylon): view sizes are CSS px, times are seconds.
 */

/** Ease time constant: ~95 % of a step lands within 150 ms. */
const EASE_TAU = 0.05
/** Tighter while a finger/mouse drags, so the room stays under the pointer. */
const DRAG_TAU = 0.03
/** Flick inertia decay. */
const INERTIA_TAU = 0.3
/** Inertia stops below this speed (view px/s). */
const STOP_PX_PER_S = 10
/** Release velocity is measured over the last stretch of the drag. */
const VELOCITY_WINDOW = 0.1
/** A drag held still this long before release does not flick. */
const STILL_BEFORE_RELEASE = 0.08
/** Arrow-key pan speed (view px/s). */
export const KEY_PAN_PX_PER_S = 700

export type View = { w: number; h: number }
type Anchor = { px: number; py: number; wx: number; wy: number }

export function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))
}

/** View px per world unit at this zoom (independent of x/y). */
function scaleAt(view: View, zoom: number): number {
  return viewFit(view.w, view.h, { x: 0, y: 0, zoom }).scale
}

/** Clamp to the room edge as actually visible on this view (no dead travel past it). */
export function clampToView(view: View, f: CameraFraming): CameraFraming {
  const zoom = clampZoom(f.zoom)
  const fit = viewFit(view.w, view.h, { x: f.x, y: f.y, zoom })
  return { x: fit.cx, y: fit.cy, zoom }
}

function anchored(view: View, a: Anchor, zoom: number): CameraFraming {
  const s = scaleAt(view, zoom)
  return clampToView(view, { x: a.wx - (a.px - view.w / 2) / s, y: a.wy - (a.py - view.h / 2) / s, zoom })
}

export class CameraMotion {
  private cur: CameraFraming
  private target: CameraFraming
  private anchor: Anchor | null = null
  /** Inertia, world units/s. */
  private vel = { x: 0, y: 0 }
  private dragging = false
  private samples: { t: number; x: number; y: number }[] = []
  /** Held arrow keys, unit direction of the view centre. */
  private keyDir = { x: 0, y: 0 }

  constructor(f: CameraFraming) {
    this.cur = { ...f }
    this.target = { ...f }
  }

  current(): CameraFraming {
    return { ...this.cur }
  }

  goal(): CameraFraming {
    return { ...this.target }
  }

  isDragging(): boolean {
    return this.dragging
  }

  isMoving(): boolean {
    return (
      this.dragging ||
      this.keyDir.x !== 0 ||
      this.keyDir.y !== 0 ||
      this.vel.x !== 0 ||
      this.vel.y !== 0 ||
      this.cur.zoom !== this.target.zoom ||
      this.cur.x !== this.target.x ||
      this.cur.y !== this.target.y
    )
  }

  /** Adopt a framing set elsewhere (layout reset, load): no animation. */
  sync(f: CameraFraming): void {
    this.cur = { ...f }
    this.target = { ...f }
    this.stopMotion()
  }

  /** Jump to the target now (leaving edit mode keeps the framing it was heading to). */
  finish(): void {
    this.cur = { ...this.target }
    this.stopMotion()
  }

  /** Zoom by `factor` around view px (px, py), eased. Repeated calls accumulate on the target. */
  zoomAt(view: View, factor: number, px: number, py: number): void {
    const w = viewToWorld(viewFit(view.w, view.h, this.cur), px, py)
    this.anchor = { px, py, wx: w.x, wy: w.y }
    this.vel = { x: 0, y: 0 }
    this.target = anchored(view, this.anchor, clampZoom(this.target.zoom * factor))
  }

  /** Move the view centre by (dx, dy) view px, eased (trackpad scroll). */
  panBy(view: View, dx: number, dy: number): void {
    this.anchor = null
    this.vel = { x: 0, y: 0 }
    const s = scaleAt(view, this.target.zoom)
    this.target = clampToView(view, { x: this.target.x + dx / s, y: this.target.y + dy / s, zoom: this.target.zoom })
  }

  /** Ease to a framing (Reset camera). */
  animateTo(view: View, f: CameraFraming): void {
    this.stopMotion()
    this.target = clampToView(view, f)
  }

  beginDrag(): void {
    this.stopMotion()
    this.dragging = true
  }

  /** While dragging: where the view should be now (the pointer drag math lives in the caller). */
  dragTo(view: View, f: CameraFraming, t: number): void {
    this.target = clampToView(view, { ...f, zoom: this.target.zoom })
    this.samples.push({ t, x: this.target.x, y: this.target.y })
    while (this.samples.length > 2 && t - this.samples[0].t > VELOCITY_WINDOW) this.samples.shift()
  }

  /** Release: flick with the recent drag velocity. */
  endDrag(t: number): void {
    if (!this.dragging) return
    this.dragging = false
    const s = this.samples
    this.samples = []
    if (s.length < 2) return
    const a = s[0]
    const b = s[s.length - 1]
    const span = b.t - a.t
    if (span < 0.016 || t - b.t > STILL_BEFORE_RELEASE) return
    this.vel = { x: (b.x - a.x) / span, y: (b.y - a.y) / span }
  }

  /** Pinch on touch follows the fingers exactly. */
  jumpTo(view: View, f: CameraFraming): void {
    this.stopMotion()
    this.cur = clampToView(view, f)
    this.target = { ...this.cur }
  }

  setKeyDirection(x: number, y: number): void {
    this.keyDir = { x: Math.sign(x), y: Math.sign(y) }
    if (x || y) {
      this.anchor = null
      this.vel = { x: 0, y: 0 }
    }
  }

  /** Advance by dt seconds; returns the framing to show. */
  step(view: View, dt: number): CameraFraming {
    dt = Math.max(0, Math.min(0.1, dt))
    const s = scaleAt(view, this.target.zoom)
    if (this.keyDir.x || this.keyDir.y) {
      const n = Math.hypot(this.keyDir.x, this.keyDir.y)
      const d = (KEY_PAN_PX_PER_S * dt) / s / n
      this.target = clampToView(view, {
        x: this.target.x + this.keyDir.x * d,
        y: this.target.y + this.keyDir.y * d,
        zoom: this.target.zoom,
      })
    }
    if (!this.dragging && (this.vel.x || this.vel.y)) {
      const want = { x: this.target.x + this.vel.x * dt, y: this.target.y + this.vel.y * dt }
      this.target = clampToView(view, { ...want, zoom: this.target.zoom })
      const decay = Math.exp(-dt / INERTIA_TAU)
      // Hitting the room edge kills that axis instead of pushing into it.
      this.vel.x = Math.abs(this.target.x - want.x) > 1e-6 ? 0 : this.vel.x * decay
      this.vel.y = Math.abs(this.target.y - want.y) > 1e-6 ? 0 : this.vel.y * decay
      if (Math.hypot(this.vel.x, this.vel.y) * s < STOP_PX_PER_S) this.vel = { x: 0, y: 0 }
    }

    const k = 1 - Math.exp(-dt / (this.dragging ? DRAG_TAU : EASE_TAU))
    const lz = Math.log(this.cur.zoom)
    let zoom = Math.exp(lz + (Math.log(this.target.zoom) - lz) * k)
    if (Math.abs(zoom - this.target.zoom) < 1e-4) zoom = this.target.zoom

    if (this.anchor && zoom !== this.target.zoom) {
      this.cur = anchored(view, this.anchor, zoom)
    } else {
      if (zoom === this.target.zoom) this.anchor = null
      const x = this.cur.x + (this.target.x - this.cur.x) * k
      const y = this.cur.y + (this.target.y - this.cur.y) * k
      // Snap once under a tenth of a view px.
      const eps = 0.1 / scaleAt(view, zoom)
      this.cur = {
        x: Math.abs(this.target.x - x) < eps ? this.target.x : x,
        y: Math.abs(this.target.y - y) < eps ? this.target.y : y,
        zoom,
      }
    }
    return this.current()
  }

  private stopMotion(): void {
    this.anchor = null
    this.vel = { x: 0, y: 0 }
    this.dragging = false
    this.samples = []
  }
}
