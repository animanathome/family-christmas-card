import * as BABYLON from '@babylonjs/core'

/** Max shift at depth 1, scene px. */
export const PARALLAX_MAX_X = 10
export const PARALLAX_MAX_Y = 5
/** Parallax strength (edit-mode slider, saved as layout.parallax): 0 = none, 1 = the authored depth. */
export const PARALLAX_STRENGTH_MIN = 0
export const PARALLAX_STRENGTH_MAX = 1.5
export const PARALLAX_STRENGTH_DEFAULT = 0

export function clampParallaxStrength(v: number): number {
  return Math.max(PARALLAX_STRENGTH_MIN, Math.min(PARALLAX_STRENGTH_MAX, v))
}

/**
 * Shift of a layer at `depth` for the controller's vector (scene px, x right, y down).
 * The vector from `ParallaxController.update` already carries the strength multiplier, so every
 * layer (and anything else that uses this, e.g. garden / snow) follows the slider.
 */
export function parallaxShift(vec: { x: number; y: number }, depth: number): { x: number; y: number } {
  return { x: -vec.x * PARALLAX_MAX_X * depth, y: -vec.y * PARALLAX_MAX_Y * depth }
}

/** Degrees of tilt (from the resting pose) that reach the full shift. */
const TILT_RANGE_DEG = 18
/** How fast the shift follows its target (1/s). */
const FOLLOW_RATE = 7
/** Resting pose drifts toward the current pose so holding the phone differently re-centres. */
const TILT_RECENTER_RATE = 0.15
/** Idle sway for touch devices without tilt (amplitude in -1..1 units). */
const IDLE_SWAY = 0.35

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>
}

/**
 * Pointer (desktop) or device tilt (phones) → a smoothed -1..1 vector.
 * Layers shift by -vector × max × depth. Touch devices without tilt get a slow idle sway,
 * and dragging a finger still steers it.
 */
export class ParallaxController {
  private target = { x: 0, y: 0 }
  private current = { x: 0, y: 0 }
  private tiltActive = false
  private tiltBase: { x: number; y: number } | null = null
  private lastPointerMs = -Infinity
  private time = 0
  private readonly coarse: boolean
  private pointerObserver: BABYLON.Observer<BABYLON.PointerInfo> | null = null
  private readonly onOrientation = (e: DeviceOrientationEvent) => this.handleOrientation(e)

  constructor(
    private scene: BABYLON.Scene,
    private canvas: HTMLCanvasElement
  ) {
    this.coarse =
      typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches
    this.pointerObserver = scene.onPointerObservable.add((info) => {
      if (info.type !== BABYLON.PointerEventTypes.POINTERMOVE) return
      if (this.tiltActive) return
      const w = this.canvas.clientWidth || 1
      const h = this.canvas.clientHeight || 1
      this.target.x = clamp((scene.pointerX / w) * 2 - 1)
      this.target.y = clamp((scene.pointerY / h) * 2 - 1)
      this.lastPointerMs = performance.now()
    })
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      const DOE = window.DeviceOrientationEvent as DeviceOrientationEventWithPermission
      // iOS needs a permission prompt from a user gesture (see requestTiltPermission).
      if (typeof DOE.requestPermission !== 'function') {
        window.addEventListener('deviceorientation', this.onOrientation)
      }
    }
  }

  /** Call from a user gesture (the intro tap). No-op where permission is not needed. */
  requestTiltPermission(): void {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return
    const DOE = window.DeviceOrientationEvent as DeviceOrientationEventWithPermission
    if (typeof DOE.requestPermission !== 'function') return
    DOE.requestPermission()
      .then((state) => {
        if (state === 'granted') window.addEventListener('deviceorientation', this.onOrientation)
      })
      .catch(() => {
        /* denied or not allowed here: pointer + idle sway fallback stays on */
      })
  }

  private strength = PARALLAX_STRENGTH_DEFAULT

  /** Multiplier on every layer's shift (layout.parallax). */
  setStrength(v: number): void {
    this.strength = clampParallaxStrength(Number.isFinite(v) ? v : PARALLAX_STRENGTH_DEFAULT)
  }

  getStrength(): number {
    return this.strength
  }

  /** Advance smoothing; returns the current vector (-1..1 × strength). */
  update(dt: number): { x: number; y: number } {
    this.time += dt
    const idle = !this.tiltActive && this.coarse && performance.now() - this.lastPointerMs > 2500
    if (idle) {
      this.target.x = Math.sin(this.time * 0.45) * IDLE_SWAY
      this.target.y = Math.sin(this.time * 0.31 + 1.3) * IDLE_SWAY * 0.6
    }
    const k = 1 - Math.exp(-FOLLOW_RATE * dt)
    this.current.x += (this.target.x - this.current.x) * k
    this.current.y += (this.target.y - this.current.y) * k
    if (this.tiltActive && this.tiltBase) {
      const r = Math.min(1, TILT_RECENTER_RATE * dt)
      this.tiltBase.x += (this.lastTilt.x - this.tiltBase.x) * r
      this.tiltBase.y += (this.lastTilt.y - this.tiltBase.y) * r
    }
    return { x: this.current.x * this.strength, y: this.current.y * this.strength }
  }

  isTiltActive(): boolean {
    return this.tiltActive
  }

  dispose(): void {
    if (this.pointerObserver) this.scene.onPointerObservable.remove(this.pointerObserver)
    this.pointerObserver = null
    if (typeof window !== 'undefined')
      window.removeEventListener('deviceorientation', this.onOrientation)
  }

  private lastTilt = { x: 0, y: 0 }

  private handleOrientation(e: DeviceOrientationEvent): void {
    if (e.beta == null || e.gamma == null) return
    const angle = screenAngle()
    let x: number
    let y: number
    if (angle === 90) {
      x = e.beta
      y = -e.gamma
    } else if (angle === 270) {
      x = -e.beta
      y = e.gamma
    } else if (angle === 180) {
      x = -e.gamma
      y = -e.beta
    } else {
      x = e.gamma
      y = e.beta
    }
    this.lastTilt = { x, y }
    if (!this.tiltBase) this.tiltBase = { x, y }
    this.tiltActive = true
    this.target.x = clamp((x - this.tiltBase.x) / TILT_RANGE_DEG)
    this.target.y = clamp((y - this.tiltBase.y) / TILT_RANGE_DEG)
  }
}

function screenAngle(): number {
  const a =
    (typeof screen !== 'undefined' && screen.orientation?.angle) ??
    (typeof window !== 'undefined' ? (window as { orientation?: number }).orientation : 0) ??
    0
  return ((Number(a) % 360) + 360) % 360
}

function clamp(v: number): number {
  return Math.max(-1, Math.min(1, v))
}
