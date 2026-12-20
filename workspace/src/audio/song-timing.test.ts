import { describe, expect, it } from 'vitest'
import { FestiveMeter, METER_DRAIN_SECONDS, METER_FILL_SECONDS } from './festive-meter'
import {
  BEAT_SECONDS,
  CHORD_PER_BEAT,
  EIGHTH_SECONDS,
  LOOP_SECONDS,
  chordAtSongTime,
  howlShiftSemitones,
  nextBeatTime,
  nextEighthTime,
  retuneRateToChord,
  semitonesToNearestChordTone,
} from './song-timing'

describe('chord at time', () => {
  it('has 24 beats and a 13.09 s loop', () => {
    expect(CHORD_PER_BEAT).toHaveLength(24)
    expect(LOOP_SECONDS).toBeCloseTo(13.0909, 4)
  })

  it('follows the progression and wraps across loops', () => {
    expect(chordAtSongTime(0)).toBe('G')
    expect(chordAtSongTime(3 * BEAT_SECONDS)).toBe('C') // exactly on a boundary
    expect(chordAtSongTime(3 * BEAT_SECONDS - 0.001)).toBe('G')
    expect(chordAtSongTime(20.5 * BEAT_SECONDS)).toBe('D7')
    expect(chordAtSongTime(23.9 * BEAT_SECONDS)).toBe('G')
    expect(chordAtSongTime(LOOP_SECONDS + 6.5 * BEAT_SECONDS)).toBe('A7')
    expect(chordAtSongTime(5 * LOOP_SECONDS + 15 * BEAT_SECONDS)).toBe('Em')
  })
})

describe('quantising', () => {
  const start = 10
  it('snaps to the next beat / eighth after now', () => {
    expect(nextBeatTime(start + 0.1, start)).toBeCloseTo(start + BEAT_SECONDS)
    expect(nextEighthTime(start + 0.1, start)).toBeCloseTo(start + EIGHTH_SECONDS)
    expect(nextEighthTime(start + EIGHTH_SECONDS + 0.01, start)).toBeCloseTo(start + 2 * EIGHTH_SECONDS)
  })

  it('respects the minimum lead when now sits just before a grid line', () => {
    const now = start + BEAT_SECONDS - 0.005
    expect(nextBeatTime(now, start, 0.01)).toBeCloseTo(start + 2 * BEAT_SECONDS)
  })

  it('before start, returns the start itself', () => {
    expect(nextBeatTime(start - 0.05, start)).toBeCloseTo(start)
  })
})

describe('retune maths', () => {
  it('moves to the nearest chord tone in any octave', () => {
    // Xylophone 84.09 (≈ C6) over C → C (-0.09)
    expect(semitonesToNearestChordTone(84.09, 'C')).toBeCloseTo(-0.09)
    // Over G: nearest of G/B/D to C6 is B5 (83) or D6 (86): B5 = -1.09
    expect(semitonesToNearestChordTone(84.09, 'G')).toBeCloseTo(-1.09)
    // Horn 60.09 over D7 (D F# C) → C4 (60)
    expect(semitonesToNearestChordTone(60.09, 'D7')).toBeCloseTo(-0.09)
    // Violin 59.59 over A7 (A C# E) → C#4 (61)
    expect(semitonesToNearestChordTone(59.59, 'A7')).toBeCloseTo(1.41)
    // Trumpet 71.99 (≈ C5): over C → +0.01, over G → B4 (-0.99)
    expect(retuneRateToChord(71.99, 'C')).toBeCloseTo(Math.pow(2, 0.01 / 12), 6)
    expect(retuneRateToChord(71.99, 'G')).toBeCloseTo(Math.pow(2, -0.99 / 12), 6)
  })

  it('shifts the howl from G to the chord root within ±6', () => {
    expect(howlShiftSemitones('G')).toBe(0)
    expect(howlShiftSemitones('C')).toBe(5)
    expect(howlShiftSemitones('A7')).toBe(2)
    expect(howlShiftSemitones('D')).toBe(-5)
    expect(howlShiftSemitones('B7')).toBe(4)
    expect(howlShiftSemitones('Em')).toBe(-3)
    for (const c of ['G', 'C', 'A7', 'D', 'B7', 'Em', 'D7'] as const) {
      expect(Math.abs(howlShiftSemitones(c))).toBeLessThanOrEqual(6)
    }
  })
})

describe('festive meter', () => {
  it('fills with 3+ singers, fires once, drains slowly otherwise', () => {
    const m = new FestiveMeter()
    let fired = 0
    for (let i = 0; i < METER_FILL_SECONDS * 10 + 5; i++) if (m.step(0.1, 3)) fired++
    expect(m.get()).toBe(1)
    expect(fired).toBe(1)
    for (let i = 0; i < 20; i++) if (m.step(0.1, 4)) fired++
    expect(fired).toBe(1) // no re-fire while staying full

    m.step(1, 2)
    expect(m.get()).toBeCloseTo(1 - 1 / METER_DRAIN_SECONDS)
    expect(m.step(1000, 0)).toBe(false)
    expect(m.get()).toBe(0)

    for (let i = 0; i < METER_FILL_SECONDS * 10 + 5; i++) if (m.step(0.1, 3)) fired++
    expect(fired).toBe(2) // re-armed after draining
  })

  it('does not fill with fewer than 3 singers', () => {
    const m = new FestiveMeter()
    m.step(100, 2)
    expect(m.get()).toBe(0)
  })
})
