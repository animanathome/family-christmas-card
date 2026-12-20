import { describe, expect, it } from 'vitest'

import { CLIP_SOUND_AT, ONE_SHOT_TAIL, oneShotClipTime, oneShotDone } from './moka-clip-timing'

describe('Moka one-shot clip timing', () => {
  it('puts the clip sound frame on the sound start, starting the lead earlier', () => {
    expect(oneShotClipTime(0, 1)).toBeCloseTo(CLIP_SOUND_AT)
    expect(oneShotClipTime(-0.2, 1)).toBeCloseTo(CLIP_SOUND_AT - 0.2)
    expect(oneShotClipTime(-0.5, 1)).toBe(0)
  })

  it('runs at the retuned howl rate so the mouth stays on the sound', () => {
    expect(oneShotClipTime(1, 1.25)).toBeCloseTo(CLIP_SOUND_AT + 1.25)
    expect(oneShotClipTime(-0.1, 0.75)).toBeCloseTo(CLIP_SOUND_AT - 0.075)
  })

  it('ends after the heard sound plus the tail', () => {
    expect(oneShotDone(1.0, 1.0)).toBe(false)
    expect(oneShotDone(1.0 + ONE_SHOT_TAIL, 1.0)).toBe(true)
  })
})
