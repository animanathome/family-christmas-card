import { describe, expect, it } from 'vitest'

import { TAP_PITCH_JITTER, jitteredRate, pickAvoidingLast } from './tap-samples'

const KEYS = ['a', 'b', 'c'] as const

describe('tap samples', () => {
  it('never repeats the previous variant when there is another choice', () => {
    let last: string | null = null
    for (let i = 0; i < 300; i++) {
      const next = pickAvoidingLast(KEYS, last)
      expect(next).not.toBeNull()
      expect(next).not.toBe(last)
      last = next
    }
  })

  it('reaches every other variant and stays in range at the random extremes', () => {
    expect(pickAvoidingLast(KEYS, 'a', () => 0)).toBe('b')
    expect(pickAvoidingLast(KEYS, 'a', () => 0.9999)).toBe('c')
    expect(pickAvoidingLast(KEYS, null, () => 0.9999)).toBe('c')
  })

  it('falls back to the only loaded variant, and to nothing when none loaded', () => {
    expect(pickAvoidingLast(['a'], 'a')).toBe('a')
    expect(pickAvoidingLast([], null)).toBeNull()
  })

  it('varies pitch by at most ±4 %', () => {
    expect(jitteredRate(() => 0)).toBeCloseTo(1 - TAP_PITCH_JITTER)
    expect(jitteredRate(() => 1)).toBeCloseTo(1 + TAP_PITCH_JITTER)
    expect(jitteredRate(() => 0.5)).toBeCloseTo(1)
  })
})
