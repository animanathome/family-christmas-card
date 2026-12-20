/**
 * Pure song maths for "We Wish You a Merry Christmas" (3/4, 110 BPM, 8-bar loop).
 * No Web Audio here — everything is unit-testable.
 */

export const BPM = 110
export const BEAT_SECONDS = 60 / BPM
export const EIGHTH_SECONDS = BEAT_SECONDS / 2
export const BEATS_PER_BAR = 3
export const LOOP_BEATS = 24
export const LOOP_SECONDS = LOOP_BEATS * BEAT_SECONDS // ≈ 13.0909 s

export type ChordName = 'G' | 'C' | 'A7' | 'D' | 'B7' | 'Em' | 'D7'

/** Chord tones as MIDI notes. */
export const CHORD_TONES: Record<ChordName, readonly number[]> = {
  G: [67, 71, 74],
  C: [72, 76, 79],
  A7: [69, 73, 76],
  D: [74, 78, 81],
  B7: [71, 75, 78],
  Em: [76, 79, 83],
  D7: [74, 78, 72],
}

/** Root pitch class (0 = C). */
export const CHORD_ROOT_PC: Record<ChordName, number> = {
  G: 7,
  C: 0,
  A7: 9,
  D: 2,
  B7: 11,
  Em: 4,
  D7: 2,
}

function repeat(name: ChordName, n: number): ChordName[] {
  return Array.from({ length: n }, () => name)
}

/** One chord per beat, 24 beats. */
export const CHORD_PER_BEAT: readonly ChordName[] = [
  ...repeat('G', 3),
  ...repeat('C', 3),
  ...repeat('A7', 3),
  ...repeat('D', 3),
  ...repeat('B7', 3),
  ...repeat('Em', 3),
  ...repeat('C', 2),
  ...repeat('D7', 1),
  ...repeat('G', 3),
]

const EPS = 1e-6

function mod(x: number, m: number): number {
  return ((x % m) + m) % m
}

/** Beat index within the loop (0..23) for a song time in seconds (time since loop start). */
export function beatInLoopAt(songTime: number): number {
  const t = mod(songTime, LOOP_SECONDS)
  return Math.min(LOOP_BEATS - 1, Math.floor(t / BEAT_SECONDS + EPS)) % LOOP_BEATS
}

/** Chord sounding at a song time (seconds since the shared loop start). */
export function chordAtSongTime(songTime: number): ChordName {
  return CHORD_PER_BEAT[beatInLoopAt(songTime)]
}

/**
 * First grid time (in context seconds) strictly at or after `now + minLead`,
 * on a grid of `step` seconds anchored at `startTime`.
 */
export function nextGridTime(now: number, startTime: number, step: number, minLead = 0): number {
  const earliest = now + minLead
  const k = Math.ceil((earliest - startTime) / step - EPS)
  return startTime + k * step
}

export function nextBeatTime(now: number, startTime: number, minLead = 0): number {
  return nextGridTime(now, startTime, BEAT_SECONDS, minLead)
}

export function nextEighthTime(now: number, startTime: number, minLead = 0): number {
  return nextGridTime(now, startTime, EIGHTH_SECONDS, minLead)
}

/** Absolute beat count since start (floor), negative before start. */
export function absoluteBeatAt(songTime: number): number {
  return Math.floor(songTime / BEAT_SECONDS + EPS)
}

export function semitonesToRate(semitones: number): number {
  return Math.pow(2, semitones / 12)
}

/**
 * Semitone shift from a recorded (possibly fractional) MIDI pitch to the nearest
 * tone of the chord, in any octave.
 */
export function semitonesToNearestChordTone(recordedMidi: number, chord: ChordName): number {
  let best = Number.POSITIVE_INFINITY
  for (const tone of CHORD_TONES[chord]) {
    const pc = mod(tone, 12)
    const k = Math.round((recordedMidi - pc) / 12)
    const diff = pc + 12 * k - recordedMidi
    if (Math.abs(diff) < Math.abs(best)) best = diff
  }
  return best
}

export function retuneRateToChord(recordedMidi: number, chord: ChordName): number {
  return semitonesToRate(semitonesToNearestChordTone(recordedMidi, chord))
}

/** Howl recorded on G (pc 7): shift to the chord root, within -6..+6 semitones. */
export const HOWL_RECORDED_PC = 7

export function howlShiftSemitones(chord: ChordName): number {
  const d = mod(CHORD_ROOT_PC[chord] - HOWL_RECORDED_PC, 12)
  return d > 6 ? d - 12 : d
}

export function howlRate(chord: ChordName): number {
  return semitonesToRate(howlShiftSemitones(chord))
}
