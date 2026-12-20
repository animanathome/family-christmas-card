/**
 * Recorded tap sounds for window panes and presents: three variants each, one picked at random per
 * tap (never the same one twice in a row) with a small random pitch change. Pure helpers, no Web Audio.
 */
export type TapSampleKind = 'pane' | 'present'

export const TAP_SAMPLE_KEYS = {
  pane: ['tapGlass1', 'tapGlass2', 'tapGlass3'],
  present: ['tapPresent1', 'tapPresent2', 'tapPresent3'],
} as const

export type TapSampleKey = (typeof TAP_SAMPLE_KEYS)[TapSampleKind][number]

/** ±4 % playback-rate variation per tap. */
export const TAP_PITCH_JITTER = 0.04

/**
 * Pick one of `options` at random, skipping `last` when there is another choice.
 * Null when `options` is empty.
 */
export function pickAvoidingLast<T>(options: readonly T[], last: T | null, rand: () => number = Math.random): T | null {
  if (options.length === 0) return null
  const pool = options.length > 1 && last !== null ? options.filter((o) => o !== last) : options
  const list = pool.length > 0 ? pool : options
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))]
}

/** Playback rate in [1 - TAP_PITCH_JITTER, 1 + TAP_PITCH_JITTER]. */
export function jitteredRate(rand: () => number = Math.random): number {
  return 1 + (rand() * 2 - 1) * TAP_PITCH_JITTER
}
