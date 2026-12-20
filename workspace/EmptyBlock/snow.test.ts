import { describe, expect, it } from 'vitest'

import {
  SNOW_BANDS,
  SNOW_SIZE_JITTER,
  snowBandCounts,
  snowFlakeCount,
  snowSpriteScenePx,
} from './snow'

/** Before Manu's play-test: 150 flakes, padded sprites of 10 / 14 / 20 scene px per band. */
const OLD_COUNT = 150
const OLD_REDUCED_COUNT = 83
const OLD_SPRITE_PX = [10, 14, 20]

function averageSprite(px: number[], counts: number[]): number {
  const total = counts.reduce((a, b) => a + b, 0)
  return px.reduce((sum, p, i) => sum + p * counts[i], 0) / total
}

describe('garden snow', () => {
  it('is denser than before, and reduced motion keeps about the same fraction of flakes', () => {
    expect(snowFlakeCount(false)).toBeGreaterThan(OLD_COUNT * 2)
    expect(snowFlakeCount(true) / snowFlakeCount(false)).toBeCloseTo(OLD_REDUCED_COUNT / OLD_COUNT, 1)
    expect(snowFlakeCount(true)).toBeLessThan(snowFlakeCount(false))
  })

  it('splits every flake into a band', () => {
    for (const n of [snowFlakeCount(false), snowFlakeCount(true)]) {
      const counts = snowBandCounts(n)
      expect(counts.reduce((a, b) => a + b, 0)).toBe(n)
      expect(Math.min(...counts)).toBeGreaterThan(0)
    }
  })

  it('draws flakes at about half their old size on average, with size variety for depth', () => {
    const counts = snowBandCounts(OLD_COUNT)
    const now = averageSprite(
      SNOW_BANDS.map((b) => snowSpriteScenePx(b.diameter, 1)),
      counts
    )
    expect(now / averageSprite(OLD_SPRITE_PX, counts)).toBeCloseTo(0.5, 2)
    const smallest = snowSpriteScenePx(SNOW_BANDS[0].diameter, SNOW_SIZE_JITTER.min)
    const largest = snowSpriteScenePx(SNOW_BANDS[SNOW_BANDS.length - 1].diameter, SNOW_SIZE_JITTER.max)
    expect(largest / smallest).toBeGreaterThan(2)
    // Back bands are smaller than front bands.
    for (let i = 1; i < SNOW_BANDS.length; i++) {
      expect(SNOW_BANDS[i].diameter).toBeGreaterThan(SNOW_BANDS[i - 1].diameter)
    }
  })
})
