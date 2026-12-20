import { describe, expect, it } from 'vitest'

import { DEFAULT_FRAMING, viewFit, viewToWorld } from './camera-framing'
import { CameraMotion } from './camera-motion'

const VIEW = { w: 1344, h: 756 }

function run(m: CameraMotion, seconds: number, onFrame?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 60) {
    m.step(VIEW, 1 / 60)
    onFrame?.()
  }
}

describe('camera motion', () => {
  it('eased wheel zoom keeps the room point under the cursor fixed every frame and lands in ~150 ms', () => {
    const m = new CameraMotion(DEFAULT_FRAMING)
    const w0 = viewToWorld(viewFit(VIEW.w, VIEW.h, m.current()), 900, 300)
    m.zoomAt(VIEW, 1.5, 900, 300)
    run(m, 0.15, () => {
      const w = viewToWorld(viewFit(VIEW.w, VIEW.h, m.current()), 900, 300)
      expect(w.x).toBeCloseTo(w0.x, 0)
      expect(w.y).toBeCloseTo(w0.y, 0)
    })
    expect(m.current().zoom).toBeGreaterThan(1.45)
    run(m, 0.5)
    expect(m.isMoving()).toBe(false)
    expect(m.current()).toEqual(m.goal())
  })

  it('a flick keeps drifting after release, stops at the room edge, and never leaves the room', () => {
    const m = new CameraMotion({ x: 0, y: 0, zoom: 2 })
    m.beginDrag()
    for (let i = 0; i <= 6; i++) m.dragTo(VIEW, { x: i * 20, y: 0, zoom: 2 }, i / 60)
    m.endDrag(6 / 60)
    const atRelease = m.goal().x
    run(m, 3)
    expect(m.isMoving()).toBe(false)
    expect(m.current().x).toBeGreaterThan(atRelease)
    const fit = viewFit(VIEW.w, VIEW.h, m.current())
    expect(m.current().x).toBeCloseTo(fit.cx)
  })

  it('a drag held still before release does not flick', () => {
    const m = new CameraMotion({ x: 0, y: 0, zoom: 2 })
    m.beginDrag()
    for (let i = 0; i <= 6; i++) m.dragTo(VIEW, { x: i * 10, y: 0, zoom: 2 }, i / 60)
    m.endDrag(6 / 60 + 0.3)
    run(m, 1)
    expect(m.current().x).toBeCloseTo(60, 0)
  })

  it('arrow keys pan while held and stop when released', () => {
    const m = new CameraMotion({ x: 0, y: 0, zoom: 3 })
    m.setKeyDirection(-1, 0)
    run(m, 0.2)
    m.setKeyDirection(0, 0)
    run(m, 0.5)
    expect(m.current().x).toBeLessThan(-10)
    expect(m.isMoving()).toBe(false)
  })
})
