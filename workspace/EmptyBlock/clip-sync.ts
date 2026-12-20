/** Pure timing helpers for the singer clips (no DOM, no Babylon). */

/** Wrap t into [0, period). */
export function wrapTime(t: number, period: number): number {
  return ((t % period) + period) % period
}

/**
 * Signed shortest distance from `target` to `current` on a loop of `period` seconds
 * (positive = video ahead). 13.08 vs 0.01 on a 13.09 loop is -0.02, not 13.07.
 */
export function loopDrift(current: number, target: number, period: number): number {
  const d = wrapTime(current - target, period)
  return d > period / 2 ? d - period : d
}

/**
 * Where an idle clip starts: `offset` wrapped by the clip's own duration (idle loops vary:
 * 4.5 s, 8.83 s, …). Unknown / invalid duration = start at 0 rather than assume a length.
 */
export function idleStartTime(offset: number, duration: number): number {
  return Number.isFinite(duration) && duration > 0 ? wrapTime(offset, duration) : 0
}

/** Past this drift (s) the singing clip seeks; below it the playback rate pulls it back in. */
export const SING_SEEK_DRIFT = 0.35
/** Never seek the singing clip again sooner than this (s): iOS seeks are slow and freeze the picture. */
export const SING_MIN_SEEK_GAP = 1.5
/**
 * Rate nudging has hysteresis: every playbackRate change makes iOS Safari re-time the video
 * pipeline (a visible hitch), and jittery currentTime around a single threshold flipped the rate
 * several times a second (stutter with the song running). Start nudging only past ENTER drift,
 * keep one fixed nudge until drift is back within EXIT (or overshoots), and never start a new nudge
 * sooner than SING_RATE_HOLD after the last rate change.
 */
export const SING_RATE_ENTER = 0.08
export const SING_RATE_EXIT = 0.02
export const SING_RATE_HOLD = 1
export const SING_RATE_NUDGE = 0.1

export type SingSyncStep = {
  /** Seek target (s), or null = keep playing. */
  seek: number | null
  /** playbackRate to use while playing. */
  rate: number
}

/**
 * How to keep a playing singing clip on the song clock. Small drift is absorbed by nudging the
 * playback rate (no picture stall); only a big drift seeks, at most once per SING_MIN_SEEK_GAP.
 * A stalled song clock (audio suspended) never seeks: re-seeking a playing video against a
 * frozen target froze the clip on iPhone.
 */
export function singSyncStep(o: {
  current: number
  target: number
  period: number
  seekLead: number
  sinceLastSeek: number
  clockAdvancing: boolean
  /** The video's playbackRate now (1 = not nudging). */
  currentRate: number
  /** Seconds since playbackRate last changed. */
  sinceRateChange: number
}): SingSyncStep {
  if (!o.clockAdvancing) return { seek: null, rate: 1 }
  const drift = loopDrift(o.current, o.target, o.period)
  if (Math.abs(drift) > SING_SEEK_DRIFT && o.sinceLastSeek >= SING_MIN_SEEK_GAP) {
    return { seek: wrapTime(o.target + o.seekLead, o.period), rate: 1 }
  }
  const nudging = Math.abs(o.currentRate - 1) > 0.001
  if (nudging) {
    // Slowing down (rate < 1) fixes a clip ahead (drift > 0); stop once back on time or past it.
    const fixingAhead = o.currentRate < 1
    const done = Math.abs(drift) <= SING_RATE_EXIT || (fixingAhead ? drift < 0 : drift > 0)
    return { seek: null, rate: done ? 1 : o.currentRate }
  }
  if (Math.abs(drift) <= SING_RATE_ENTER || o.sinceRateChange < SING_RATE_HOLD) return { seek: null, rate: 1 }
  return { seek: null, rate: drift > 0 ? 1 - SING_RATE_NUDGE : 1 + SING_RATE_NUDGE }
}

/** A clip that cannot draw for this long (s) shows the person's still instead (short seek gaps do not). */
export const CLIP_FALLBACK_AFTER = 1

/**
 * Seconds the shown clip has been undrawable, and whether the still should stand in for it.
 * Under memory pressure iOS drops decoded video frames / the GL context; the clip plane then draws
 * nothing while the still is hidden, so the person vanished.
 */
export function clipFallbackStep(brokenFor: number, healthy: boolean, dt: number): { brokenFor: number; fallback: boolean } {
  const next = healthy ? 0 : brokenFor + dt
  return { brokenFor: next, fallback: next > CLIP_FALLBACK_AFTER }
}

/** Re-seek only when the clip is further than `tolerance` from the song. */
export function needsResync(current: number, target: number, period: number, tolerance: number): boolean {
  return Math.abs(loopDrift(current, target, period)) > tolerance
}
