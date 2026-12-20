import { describe, expect, it } from 'vitest'
import { SongClock } from './song-clock'

/** raw audible song time for a fake AudioContext: currentTime − latency − startTime. */
const raw = (ctxTime: number, latency = 0.04, startTime = 1.15) => ctxTime - latency - startTime

describe('SongClock pause / resume', () => {
  it('passes the raw audible time through while playing', () => {
    const clock = new SongClock()
    expect(clock.read(null)).toBeNull()
    expect(clock.read(raw(5))).toBeCloseTo(3.81, 6)
  })

  it('holds the song time at the pause point even while suspend() is still pending', () => {
    const clock = new SongClock()
    clock.pause(raw(10))
    // AudioContext ran on for 30 ms before it actually suspended, then stays frozen.
    expect(clock.read(raw(10.03))).toBeCloseTo(raw(10), 6)
    expect(clock.read(raw(10.03))).toBeCloseTo(raw(10), 6)
  })

  it('continues from the same loop position after resume (no jump for time spent paused)', () => {
    const clock = new SongClock()
    clock.pause(raw(10))
    clock.read(raw(10.03))
    clock.resume()
    // Suspended context resumes at the time it froze, regardless of wall time spent paused.
    expect(clock.read(raw(10.03))).toBeCloseTo(raw(10.03), 6)
    expect(clock.read(raw(10.53))).toBeCloseTo(raw(10.53), 6)
  })

  it('never steps backwards after resume when output latency grows', () => {
    const clock = new SongClock()
    clock.pause(raw(10, 0.04))
    clock.resume()
    // Latency is now 0.1 s, so raw reads 60 ms earlier than the pause point: hold at the pause point.
    expect(clock.read(raw(10, 0.1))).toBeCloseTo(raw(10, 0.04), 6)
    expect(clock.read(raw(10.05, 0.1))).toBeCloseTo(raw(10, 0.04), 6)
    // Once raw catches up it takes over again.
    expect(clock.read(raw(10.2, 0.1))).toBeCloseTo(raw(10.2, 0.1), 6)
    expect(clock.read(raw(10.3, 0.1))).toBeCloseTo(raw(10.3, 0.1), 6)
  })

  it('freezes at the first reading when the loops start while already paused', () => {
    const clock = new SongClock()
    clock.pause(null)
    expect(clock.read(null)).toBeNull()
    expect(clock.read(-0.15)).toBe(-0.15)
    expect(clock.read(2)).toBe(-0.15)
    clock.resume()
    expect(clock.read(-0.1)).toBe(-0.1)
  })

  it('pausing twice keeps the first pause point', () => {
    const clock = new SongClock()
    clock.pause(raw(10))
    clock.pause(raw(12))
    expect(clock.read(raw(12))).toBeCloseTo(raw(10), 6)
  })
})
