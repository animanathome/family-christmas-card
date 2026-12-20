import { describe, expect, it } from 'vitest'

import {
  BAR_FADE_SECONDS,
  BAR_FILL_SECONDS,
  BAR_HOLD_SECONDS,
  BLACK_PAUSE_SECONDS,
  LineBag,
  MIN_LOADING_SECONDS,
  PreloadTracker,
  ROOM_FADE_SECONDS,
  STALL_SECONDS,
  loadingDone,
  preloadFinish,
  withRetry,
} from './preload-logic'

const noSleep = (): Promise<void> => Promise.resolve()

describe('PreloadTracker progress', () => {
  it('weights files by bytes and counts failed files as settled', () => {
    const t = new PreloadTracker(0)
    t.add('room', 'image', 3000)
    t.add('clip', 'video', 1000)
    expect(t.progress()).toBe(0)
    t.begin('clip', 1)
    t.end('clip', false, 2)
    expect(t.progress()).toBeCloseTo(0.25)
    expect(t.allSettled()).toBe(false)
    t.begin('room', 2)
    t.end('room', true, 3)
    expect(t.progress()).toBe(1)
    expect(t.allSettled()).toBe(true)
  })

  it('never goes backwards, even when a file is added later', () => {
    const t = new PreloadTracker(0)
    t.add('a', 'audio', 1000)
    t.notePartial('a', 0.5, 1)
    expect(t.progress()).toBeCloseTo(0.5)
    t.add('b', 'audio', 9000)
    expect(t.progress()).toBeCloseTo(0.5)
    t.notePartial('a', 0.2, 2)
    expect(t.progress()).toBeCloseTo(0.5)
  })

  it('a failed path does not fail an image another path is still loading', () => {
    const t = new PreloadTracker(0)
    t.add('frame', 'image', 100)
    t.begin('frame', 0)
    t.begin('frame', 0)
    t.end('frame', false, 1)
    expect(t.settled('frame')).toBe(false)
    t.end('frame', true, 2)
    expect(t.get('frame')?.state).toBe('loaded')
  })
})

describe('stall rule', () => {
  it('waits for every file, and gives up only after 25 s without progress', () => {
    const t = new PreloadTracker(0)
    t.add('big', 'video', 5_000_000)
    t.begin('big', 0)
    t.notePartial('big', 0.1, 20)
    // 40 s in, but data arrived 20 s ago: keep waiting (no fixed total limit).
    expect(loadingDone(t.allSettled(), t.idleSeconds(40))).toBe(false)
    expect(loadingDone(t.allSettled(), t.idleSeconds(20 + STALL_SECONDS))).toBe(true)
    t.end('big', true, 50)
    expect(loadingDone(t.allSettled(), t.idleSeconds(50))).toBe(true)
  })
})

describe('end of loading (preloadFinish)', () => {
  const FADE_END = BAR_FILL_SECONDS + BAR_HOLD_SECONDS + BAR_FADE_SECONDS
  const REVEAL_START = FADE_END + BLACK_PAUSE_SECONDS

  it('runs fill → full → bar fade → plain black → room fade, in that order', () => {
    const at = (t: number) => preloadFinish(10 + t, 10)
    expect(at(0.1).step).toBe('filling')
    expect(at(0.1).fillToFull).toBeGreaterThan(0)
    expect(at(0.1).fillToFull).toBeLessThan(1)
    expect(at(0.1).barAlpha).toBe(1)

    const full = at(BAR_FILL_SECONDS + 0.1)
    expect(full).toMatchObject({ step: 'full', fillToFull: 1, barAlpha: 1, blackAlpha: 1, showRoom: false })

    // The bar never fades before it is full.
    const fading = at(BAR_FILL_SECONDS + BAR_HOLD_SECONDS + 0.1)
    expect(fading.step).toBe('fadingOut')
    expect(fading.fillToFull).toBe(1)
    expect(fading.barAlpha).toBeLessThan(1)

    // Bar and line completely gone, black still opaque, no room yet.
    const black = at(FADE_END + 0.05)
    expect(black).toMatchObject({ step: 'black', barAlpha: 0, blackAlpha: 1, showRoom: false, tapAllowed: false })

    // Only now the room (and its prompt) shows, with the bar already invisible.
    const reveal = at(REVEAL_START + ROOM_FADE_SECONDS / 2)
    expect(reveal).toMatchObject({ step: 'revealing', barAlpha: 0, showRoom: true, tapAllowed: true })
    expect(reveal.blackAlpha).toBeGreaterThan(0)
    expect(reveal.blackAlpha).toBeLessThan(1)

    expect(at(REVEAL_START + ROOM_FADE_SECONDS + 0.01)).toMatchObject({ step: 'ready', blackAlpha: 0 })
  })

  it('blocks taps and hides the room for every moment before the reveal', () => {
    for (let t = 0; t < REVEAL_START; t += 0.01) {
      const s = preloadFinish(10 + t, 10)
      expect(s.tapAllowed).toBe(false)
      expect(s.showRoom).toBe(false)
      expect(s.blackAlpha).toBe(1)
    }
    expect(preloadFinish(5, null)).toMatchObject({ step: 'loading', tapAllowed: false, showRoom: false })
  })

  it('keeps the screen up at least 2.5 s on a fast load, with no extra wait on a slow one', () => {
    expect(preloadFinish(1.0, 0.4).step).toBe('loading')
    expect(preloadFinish(MIN_LOADING_SECONDS - 0.01, 0.4).step).toBe('loading')
    expect(preloadFinish(MIN_LOADING_SECONDS + 0.01, 0.4).step).toBe('filling')
    // Slow load: the sequence starts the moment loading ends.
    expect(preloadFinish(6.01, 6).step).toBe('filling')
  })
})

describe('withRetry fallback', () => {
  it('retries a failing load twice, then resolves null', async () => {
    let calls = 0
    const out = await withRetry(
      async () => {
        calls++
        throw new Error('404')
      },
      { sleep: noSleep }
    )
    expect(out).toBeNull()
    expect(calls).toBe(3)
  })

  it('stops at the first success (null counts as a failure)', async () => {
    let calls = 0
    const out = await withRetry(async () => (++calls === 2 ? 'ok' : null), { sleep: noSleep })
    expect(out).toBe('ok')
    expect(calls).toBe(2)
  })
})

describe('LineBag', () => {
  it('shows every line once per round and never the same line twice in a row', () => {
    const lines = ['a', 'b', 'c', 'd']
    let seed = 7
    const rng = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const bag = new LineBag(lines, rng)
    const seq = Array.from({ length: 40 }, () => bag.next())
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1])
    for (let r = 0; r < 10; r++) expect(new Set(seq.slice(r * 4, r * 4 + 4)).size).toBe(4)
  })
})
