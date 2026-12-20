import { describe, expect, it } from 'vitest'

import {
  DEFAULT_FRAMING,
  DEFAULT_VIEW_RECT,
  MIN_ZOOM,
  clampFraming,
  defaultFraming,
  insidePaintedArea,
  sceneToViewFramed,
  viewFit,
  viewToSceneFramed,
  viewToSceneInside,
  withSceneTransform,
  zoomFramingAt,
} from './camera-framing'
import { mergeOverrides, sanitizeOverrides } from './card-layout'
import { BAND_FRACTION } from './frame-nine-slice'
import { LAYERS, SCENE_H, SCENE_W } from './scene-layout'

const SHAPES: Array<[number, number]> = [
  [1920, 1080], // 16:9
  [2340, 1080], // 19.5:9
  [2520, 1080], // 21:9
  [1024, 768], // 4:3
  [900, 900], // square
  [390, 844], // portrait phone
  [1080, 1920], // portrait 9:16
]

describe('camera framing', () => {
  it('always covers the whole view: no letterbox on any shape or framing', () => {
    for (const [w, h] of SHAPES) {
      for (const f of [DEFAULT_FRAMING, defaultFraming(w, h), { x: 500, y: -300, zoom: 2 }, { x: -9999, y: 9999, zoom: 4 }]) {
        const fit = viewFit(w, h, f)
        expect(fit.vx).toBe(0)
        expect(fit.vy).toBe(0)
        expect(fit.vw).toBe(w)
        expect(fit.vh).toBe(h)
        expect(viewToSceneInside(fit, 1, 1)).not.toBeNull()
        expect(viewToSceneInside(fit, w - 1, h - 1)).not.toBeNull()
      }
    }
  })

  it('a view that fits the painting stays inside it (can pan past the room); the room is never missed otherwise', () => {
    for (const [w, h] of SHAPES) {
      for (const f of [DEFAULT_FRAMING, { x: 9999, y: -9999, zoom: 3 }, { x: 9999, y: 9999, zoom: MIN_ZOOM }]) {
        const fit = viewFit(w, h, f)
        // Per axis: inside the painting, or (a view bigger than it) containing the room.
        const insideX = insidePaintedArea({ ...fit, cy: 0, wh: 1 })
        const insideY = insidePaintedArea({ ...fit, cx: 0, ww: 1 })
        if (!insideX) expect(fit.ww / 2 - Math.abs(fit.cx)).toBeGreaterThanOrEqual(SCENE_W / 2 - 1e-6)
        if (!insideY) expect(fit.wh / 2 - Math.abs(fit.cy)).toBeGreaterThanOrEqual(SCENE_H / 2 - 1e-6)
      }
    }
  })

  it('a zoomed-in view can pan up past the top of the room onto the painted ceiling', () => {
    for (const zoom of [2, 4]) {
      const fit = viewFit(1920, 1080, { x: 0, y: -9999, zoom })
      expect(fit.cy - fit.wh / 2).toBeLessThan(-SCENE_H / 2 - 100)
      expect(insidePaintedArea(fit)).toBe(true)
    }
  })

  it('default framing never shows past the painted room on landscape, square and 3:4 shapes', () => {
    for (const [w, h] of [
      [1920, 1080],
      [2340, 1080],
      [1024, 768],
      [768, 1024],
      [900, 900],
    ]) {
      expect(insidePaintedArea(viewFit(w, h, defaultFraming(w, h)))).toBe(true)
    }
    // Panning a fitting view toward a corner is held inside the painting too.
    expect(insidePaintedArea(viewFit(1024, 768, { x: 9999, y: 9999, zoom: 0.8 }))).toBe(true)
  })

  it('wheel zoom keeps the room point under the cursor fixed', () => {
    const before = viewFit(1344, 756, DEFAULT_FRAMING)
    const p = viewToSceneFramed(before, 900, 300)
    const f = zoomFramingAt(1344, 756, DEFAULT_FRAMING, 2, 900, 300)
    const after = viewToSceneFramed(viewFit(1344, 756, f), 900, 300)
    expect(after.x).toBeCloseTo(p.x, 0)
    expect(after.y).toBeCloseTo(p.y, 0)
    const back = sceneToViewFramed(viewFit(1344, 756, f), after.x, after.y)
    expect(back.x).toBeCloseTo(900)
    expect(back.y).toBeCloseTo(300)
  })

  it('default framing keeps the whole family and Moka inside the frame band on every shape', () => {
    const people = LAYERS.filter((l) => l.kind === 'singer' || l.kind === 'dog')
    for (const [w, h] of SHAPES) {
      const fit = viewFit(w, h, defaultFraming(w, h))
      const band = BAND_FRACTION * Math.min(w, h)
      for (const l of people) {
        const tl = sceneToViewFramed(fit, l.left, Math.max(l.top, DEFAULT_VIEW_RECT.top))
        const br = sceneToViewFramed(fit, l.left + l.width, Math.min(l.top + l.height, DEFAULT_VIEW_RECT.bottom))
        expect(tl.x).toBeGreaterThanOrEqual(band - 1)
        expect(tl.y).toBeGreaterThanOrEqual(band - 1)
        expect(br.x).toBeLessThanOrEqual(w - band + 1)
        expect(br.y).toBeLessThanOrEqual(h - band + 1)
      }
    }
  })

  it('scene transform: view ↔ card px round-trips and moves/scales around the card centre', () => {
    const fit = viewFit(1920, 1080, defaultFraming(1920, 1080))
    const t = { x: 40, y: -25, scale: 1.5 }
    const sf = withSceneTransform(fit, t)
    // The card centre lands where the plain fit shows card centre + offset.
    const c = sceneToViewFramed(sf, SCENE_W / 2, SCENE_H / 2)
    const c0 = sceneToViewFramed(fit, SCENE_W / 2 + t.x, SCENE_H / 2 + t.y)
    expect(c.x).toBeCloseTo(c0.x)
    expect(c.y).toBeCloseTo(c0.y)
    // Distances from the centre grow by the scale.
    const p = sceneToViewFramed(sf, SCENE_W / 2 + 100, SCENE_H / 2)
    const p0 = sceneToViewFramed(fit, SCENE_W / 2 + 100, SCENE_H / 2)
    const q0 = sceneToViewFramed(fit, SCENE_W / 2, SCENE_H / 2)
    expect(p.x - c.x).toBeCloseTo((p0.x - q0.x) * 1.5)
    const back = viewToSceneFramed(sf, p.x, p.y)
    expect(back.x).toBeCloseTo(SCENE_W / 2 + 100)
    expect(back.y).toBeCloseTo(SCENE_H / 2)
  })

  it('camera framing and the scene group save with the layout; saved wins over content.json', () => {
    const content = sanitizeOverrides({
      camera: { x: 10, y: 0, zoom: 1.5 },
      manu: { x: 5, y: 0, scale: 1 },
      scene: { x: 12, y: 3, scale: 0.9 },
    })
    const saved = sanitizeOverrides({ camera: { x: -20, y: 5, zoom: 2 }, scene: { x: -4, y: 0, scale: 1.2 } })
    const merged = mergeOverrides(content, saved)
    expect(merged.camera).toEqual({ x: -20, y: 5, zoom: 2 })
    expect(merged.manu).toEqual({ x: 5, y: 0, scale: 1, flipX: false })
    expect(merged.scene).toEqual({ x: -4, y: 0, scale: 1.2 })
    expect(mergeOverrides(content).scene).toEqual({ x: 12, y: 3, scale: 0.9 })
    // Out-of-range input is pulled back into range.
    const pulled = sanitizeOverrides({ camera: { x: 5000, y: 0, zoom: 0.01 } }).camera
    expect(pulled).toEqual(clampFraming({ x: 5000, y: 0, zoom: MIN_ZOOM }))
    expect(pulled!.x).toBeGreaterThanOrEqual(SCENE_W / 2)
    expect(pulled!.x).toBeLessThan(5000)
    expect(sanitizeOverrides({ scene: { x: 'a', scale: 99 } }).scene).toEqual({ x: 0, y: 0, scale: 3 })
  })
})
