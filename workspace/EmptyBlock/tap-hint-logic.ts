import type { AlphaMask, HitTarget } from './hit-test'

/**
 * Idle tap hint, pure part: when to show it, which character it points at, the motion curve,
 * and the layer-local → scene point math (camera / parallax / edit-mode flip are applied here,
 * screen mapping lives in tap-hint.ts). No Babylon imports, so it unit-tests directly.
 */

/** Tappable characters (singers + Moka), layer ids. */
export const HINT_CHARACTER_IDS = ['manu', 'ambre', 'lani', 'marlo', 'moka'] as const

/** First hint this long after the lights come on (no character tapped yet). */
export const FIRST_IDLE_S = 8
/** Later hints after this long without a character tap (or since the last hint ended). */
export const REPEAT_IDLE_S = 12
/** Stop for good once this many different characters were tapped. */
export const STOP_AFTER_DISTINCT = 3

export type HintTimeline = { appear: number; glide: number; press: number; linger: number; fade: number }

/** Full motion: appear at the edge, glide over, tap (press + ripple), linger, fade. */
export const MOTION_TIMELINE: HintTimeline = { appear: 0.35, glide: 1.2, press: 0.5, linger: 0.7, fade: 0.45 }
/** prefers-reduced-motion: fade in at the target, pulse once, fade out. */
export const REDUCED_TIMELINE: HintTimeline = { appear: 0.4, glide: 0, press: 0.6, linger: 0.4, fade: 0.45 }

export function hintDuration(tl: HintTimeline): number {
  return tl.appear + tl.glide + tl.press + tl.linger + tl.fade
}

export type HintContext = {
  lightsOn: boolean
  editing: boolean
  /** Host pause / tab hidden: the hint freezes (no timers advance). */
  paused: boolean
  /** Ids of characters currently singing. Any singer blocks the hint. */
  singing: readonly string[]
}

export type ActiveHint = { target: string; t: number; reduced: boolean }

/** Pick a character: not singing and available, untapped first, not the previous target if possible. */
export function chooseHintTarget(
  tapped: ReadonlySet<string>,
  singing: readonly string[],
  lastTarget: string | null,
  rng: () => number,
  isAvailable: (id: string) => boolean = () => true
): string | null {
  const pool = HINT_CHARACTER_IDS.filter((id) => !singing.includes(id) && isAvailable(id))
  if (pool.length === 0) return null
  const untapped = pool.filter((id) => !tapped.has(id))
  const base = untapped.length > 0 ? untapped : pool
  const fresh = base.filter((id) => id !== lastTarget)
  const list = fresh.length > 0 ? fresh : base
  const i = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)))
  return list[i]
}

/** Idle timer + lifecycle of one hint at a time. */
export class TapHintLogic {
  private idle = 0
  private tapped = new Set<string>()
  private lastTarget: string | null = null
  private hintsShown = 0
  private characterTapped = false
  private current: ActiveHint | null = null

  get done(): boolean {
    return this.tapped.size >= STOP_AFTER_DISTINCT
  }

  get active(): ActiveHint | null {
    return this.current
  }

  get idleSeconds(): number {
    return this.idle
  }

  /** Seconds of idle needed before the next hint. */
  threshold(): number {
    return this.hintsShown === 0 && !this.characterTapped ? FIRST_IDLE_S : REPEAT_IDLE_S
  }

  /** A character was tapped (restarts the idle period, counts towards the stop). */
  noteCharacterTap(id: string): void {
    if ((HINT_CHARACTER_IDS as readonly string[]).includes(id)) this.tapped.add(id)
    this.characterTapped = true
    this.idle = 0
    this.hide()
  }

  /** Any tap anywhere hides the hint at once. */
  noteAnyTap(): void {
    this.hide()
  }

  hide(): void {
    if (!this.current) return
    this.current = null
    this.idle = 0
    this.hintsShown++
  }

  /**
   * Advance by dt seconds. Returns the hint to draw (null = nothing).
   * `isAvailable` filters targets that are off screen right now.
   */
  update(
    dt: number,
    ctx: HintContext,
    reduced: boolean,
    rng: () => number = Math.random,
    isAvailable?: (id: string) => boolean
  ): ActiveHint | null {
    if (this.done || !ctx.lightsOn) {
      this.current = null
      return null
    }
    if (ctx.editing || ctx.singing.length > 0) {
      this.hide()
      this.idle = 0
      return null
    }
    if (ctx.paused) return this.current
    if (this.current) {
      this.current.t += dt
      const tl = this.current.reduced ? REDUCED_TIMELINE : MOTION_TIMELINE
      if (this.current.t >= hintDuration(tl)) this.hide()
      return this.current
    }
    this.idle += dt
    if (this.idle < this.threshold()) return null
    const target = chooseHintTarget(this.tapped, ctx.singing, this.lastTarget, rng, isAvailable)
    if (!target) return null
    this.current = { target, t: 0, reduced }
    this.lastTarget = target
    this.idle = 0
    return this.current
  }

  snapshot(): Record<string, unknown> {
    return {
      visible: !!this.current,
      target: this.current?.target ?? null,
      tapped: [...this.tapped],
      hintsShown: this.hintsShown,
      done: this.done,
    }
  }
}

export type HintPose = {
  /** 0 = at the start (edge) point, 1 = on the target. */
  travel: number
  alpha: number
  scale: number
  /** Ripple ring: k 0..1 grows the ring; null when not drawn. */
  ripple: { k: number; alpha: number } | null
}

const easeInOut = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
const clamp01 = (k: number): number => Math.max(0, Math.min(1, k))
const RIPPLE_SECONDS = 0.65

/** Pose of the hand t seconds into a hint. */
export function hintPose(t: number, reduced: boolean): HintPose {
  const tl = reduced ? REDUCED_TIMELINE : MOTION_TIMELINE
  const tGlide = tl.appear
  const tPress = tGlide + tl.glide
  const tLinger = tPress + tl.press
  const tFade = tLinger + tl.linger
  const end = tFade + tl.fade
  const alpha = t < tl.appear ? clamp01(t / tl.appear) : t < tFade ? 1 : clamp01((end - t) / tl.fade)
  const travel = reduced ? 1 : easeInOut(clamp01((t - tGlide) / Math.max(1e-6, tl.glide)))
  let scale = 1
  let ripple: HintPose['ripple'] = null
  const pk = (t - tPress) / tl.press
  if (pk >= 0 && pk <= 1) {
    // Full motion presses down (tap); reduced motion swells once (pulse).
    scale = reduced ? 1 + 0.14 * Math.sin(pk * Math.PI) : 1 - 0.2 * Math.sin(pk * Math.PI)
  }
  if (!reduced) {
    const rk = (t - (tPress + tl.press * 0.45)) / RIPPLE_SECONDS
    if (rk >= 0 && rk <= 1) ripple = { k: easeOut(rk), alpha: 0.85 * (1 - rk) }
  }
  return { travel, alpha, scale, ripple }
}

function easeOut(k: number): number {
  return 1 - (1 - k) * (1 - k)
}

/** Chest band (fraction of layer height) per character kind. */
const CHEST_BAND: Record<string, { v0: number; v1: number; u: number }> = {
  singer: { v0: 0.34, v1: 0.48, u: 0.5 },
  dog: { v0: 0.45, v1: 0.75, u: 0.5 },
}

const chestCache = new WeakMap<AlphaMask, { u: number; v: number }>()

/**
 * Body/chest point in layer UV (0..1 from top-left): centre of the solid pixels in the chest
 * band when the alpha mask is ready, the band centre otherwise.
 */
export function chestUV(kind: string, mask: AlphaMask | null): { u: number; v: number } {
  const band = CHEST_BAND[kind] ?? CHEST_BAND.singer
  const fallback = { u: band.u, v: (band.v0 + band.v1) / 2 }
  if (!mask) return fallback
  const cached = chestCache.get(mask)
  if (cached) return cached
  const y0 = Math.floor(band.v0 * mask.height)
  const y1 = Math.min(mask.height, Math.ceil(band.v1 * mask.height))
  let sx = 0
  let sy = 0
  let n = 0
  for (let y = y0; y < y1; y += 2) {
    for (let x = 0; x < mask.width; x += 2) {
      if (!mask.solid[y * mask.width + x]) continue
      sx += x
      sy += y
      n++
    }
  }
  const out = n > 0 ? { u: (sx / n + 0.5) / mask.width, v: (sy / n + 0.5) / mask.height } : fallback
  chestCache.set(mask, out)
  return out
}

/**
 * Layer UV → unscaled scene px, including the layer's parallax offset (local) and its group's
 * edit-mode frame (flip around cx, scale around ax/ay, then offset). Inverse of hit-test localPoint.
 */
export function layerUVToScene(t: HitTarget, u: number, v: number): { x: number; y: number } {
  const lx = t.def.left + t.offsetX + u * t.def.width
  const ly = t.def.top + t.offsetY + v * t.def.height
  const f = t.frame
  if (!f) return { x: lx, y: ly }
  const mx = f.flipX ? 2 * (f.cx ?? f.ax) - lx : lx
  return { x: f.ax + f.dx + (mx - f.ax) * f.scale, y: f.ay + f.dy + (ly - f.ay) * f.scale }
}

/** Edge start point for the glide: below the target, a quarter screen towards the centre. */
export function hintStartPoint(
  target: { x: number; y: number },
  viewW: number,
  viewH: number,
  margin: number
): { x: number; y: number } {
  const dir = target.x < viewW / 2 ? 1 : -1
  const x = Math.max(margin, Math.min(viewW - margin, target.x + dir * viewW * 0.22))
  return { x, y: viewH - margin }
}
