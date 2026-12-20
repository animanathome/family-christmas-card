import { describe, expect, it } from 'vitest'

import { dogTapIsHowl } from './music-rules'

describe('dogTapIsHowl', () => {
  it('howls on every 4th tap only when fewer than 3 sing', () => {
    const pattern = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => dogTapIsHowl(n, 2))
    expect(pattern).toEqual([false, false, false, true, false, false, false, true])
  })

  it('always howls while 3 or more people sing', () => {
    expect(dogTapIsHowl(1, 3)).toBe(true)
    expect(dogTapIsHowl(2, 4)).toBe(true)
  })
})
