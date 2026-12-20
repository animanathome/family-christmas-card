/** Pure timing for Moka's bark / howl one-shot clips (no DOM, no Babylon). */

/** Clip time (s) at which the bark / howl sound starts in both one-shot clips. */
export const CLIP_SOUND_AT = 0.3
/** Keep the one-shot on screen this long after the sound ends, then fade back to idle. */
export const ONE_SHOT_TAIL = 0.4
/** Heard length of a bark when no sound was scheduled (song not running yet). */
export const SILENT_BARK_SECONDS = 0.6

/**
 * Where the one-shot clip should be, given `sinceSound` = seconds since the sound started
 * (negative before it starts). The clip runs at the sound's playback rate, so clip time
 * CLIP_SOUND_AT lands exactly on the sound start. Clamped at 0 when the lead is longer than that.
 */
export function oneShotClipTime(sinceSound: number, rate: number): number {
  return Math.max(0, CLIP_SOUND_AT + sinceSound * rate)
}

/** True once the sound (heard `soundDuration` s) has finished plus the tail. */
export function oneShotDone(sinceSound: number, soundDuration: number): boolean {
  return sinceSound >= soundDuration + ONE_SHOT_TAIL
}
