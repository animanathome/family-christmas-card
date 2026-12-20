import { describe, expect, it } from 'vitest'

import { clipFallbackStep, idleStartTime, loopDrift, needsResync, singSyncStep, wrapTime } from './clip-sync'

const LOOP = 13.09

describe('clip fallback', () => {
  it('shows the still only after the clip stays undrawable, and drops it as soon as it draws', () => {
    let s = { brokenFor: 0, fallback: false }
    for (let i = 0; i < 30; i++) s = clipFallbackStep(s.brokenFor, false, 1 / 60)
    expect(s.fallback).toBe(false)
    for (let i = 0; i < 40; i++) s = clipFallbackStep(s.brokenFor, false, 1 / 60)
    expect(s.fallback).toBe(true)
    s = clipFallbackStep(s.brokenFor, true, 1 / 60)
    expect(s).toEqual({ brokenFor: 0, fallback: false })
  })
})

describe('clip sync', () => {
  it('wraps negative song time into the loop', () => {
    expect(wrapTime(-0.5, LOOP)).toBeCloseTo(12.59)
    expect(wrapTime(26.2, LOOP)).toBeCloseTo(0.02)
  })

  it('measures drift across the loop seam the short way', () => {
    expect(loopDrift(13.08, 0.01, LOOP)).toBeCloseTo(-0.02)
    expect(loopDrift(0.01, 13.08, LOOP)).toBeCloseTo(0.02)
    expect(loopDrift(5.2, 5.0, LOOP)).toBeCloseTo(0.2)
  })

  it('wraps the idle offset by the clip’s own length, never a fixed 6 s', () => {
    expect(idleStartTime(4.3, 4.5)).toBeCloseTo(4.3)
    expect(idleStartTime(6.2, 4.5)).toBeCloseTo(1.7)
    expect(idleStartTime(7.0, 8.83)).toBeCloseTo(7.0)
    expect(idleStartTime(3.2, Number.NaN)).toBe(0)
    expect(idleStartTime(3.2, 0)).toBe(0)
  })

  it('singing clip: nudges rate for small drift, seeks big drift at most once per gap', () => {
    const base = {
      period: LOOP,
      seekLead: 0.2,
      sinceLastSeek: 10,
      clockAdvancing: true,
      currentRate: 1,
      sinceRateChange: 10,
    }
    // Small drift: no seek (a seek stalls the picture on iOS), slow down / speed up instead.
    expect(singSyncStep({ ...base, current: 5.1, target: 5.0 })).toEqual({ seek: null, rate: 0.9 })
    expect(singSyncStep({ ...base, current: 4.9, target: 5.0 }).rate).toBeGreaterThan(1)
    expect(singSyncStep({ ...base, current: 13.085, target: 0.002 })).toEqual({ seek: null, rate: 1 })
    // Big drift seeks ahead by the seek lead...
    expect(singSyncStep({ ...base, current: 2, target: 5 }).seek).toBeCloseTo(5.2)
    // ...but not again right after a seek, and never against a frozen song clock.
    expect(singSyncStep({ ...base, current: 2, target: 5, sinceLastSeek: 0.2 }).seek).toBeNull()
    expect(singSyncStep({ ...base, current: 2, target: 5, clockAdvancing: false })).toEqual({ seek: null, rate: 1 })
  })

  it('singing clip: jittery drift around the threshold does not flip the playback rate', () => {
    // Each playbackRate change hitches iOS video; simulate a clip slowly drifting ahead with
    // ±20 ms currentTime jitter for 10 s at 60 fps and count rate changes.
    let rate = 1
    let sinceRateChange = 10
    let changes = 0
    let offset = 0.06
    for (let i = 0; i < 600; i++) {
      const dt = 1 / 60
      offset += (rate - 1) * dt + 0.004 * dt
      const jitter = (i % 3 === 0 ? 0.02 : i % 3 === 1 ? -0.02 : 0)
      const step = singSyncStep({
        current: 5 + offset + jitter,
        target: 5,
        period: LOOP,
        seekLead: 0.1,
        sinceLastSeek: 10,
        clockAdvancing: true,
        currentRate: rate,
        sinceRateChange,
      })
      expect(step.seek).toBeNull()
      if (step.rate !== rate) {
        rate = step.rate
        sinceRateChange = 0
        changes++
      } else sinceRateChange += dt
    }
    expect(changes).toBeLessThanOrEqual(4)
    expect(Math.abs(offset)).toBeLessThan(0.12)
  })

  it('does not re-seek at the seam when the clip is on time', () => {
    expect(needsResync(13.085, 0.002, LOOP, 1 / 15)).toBe(false)
    expect(needsResync(4.0, 4.2, LOOP, 1 / 15)).toBe(true)
  })
})
