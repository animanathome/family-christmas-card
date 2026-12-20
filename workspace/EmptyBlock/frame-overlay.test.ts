import * as BABYLON from '@babylonjs/core'
import { describe, expect, it } from 'vitest'

import type { ContentAssetRef } from '@/lib/interactive-store/content-asset-refs'

import {
  BAND_FRACTION,
  BAND_MAX_CSS,
  BAND_MIN_CSS,
  BAND_SRC_PX,
  CORNER_SRC_PX,
  EDGE_SRC_W_PX,
  GOLD_ART,
  drawNineSlice,
  nineSliceLayout,
  type NineSliceCtx,
  type NineSliceLayout,
  type Rect,
} from './frame-nine-slice'
import { FRAME_ALPHA_INDEX, FrameOverlay, type FrameScreen } from './frame-overlay'

function pin(id: string): ContentAssetRef {
  return {
    id,
    type: 'image',
    assetId: id + '-a',
    assetVersionId: id + '-v',
    versionNumber: 1,
    name: id,
    url: id + '.png',
  } as unknown as ContentAssetRef
}
const PINS = { corner: pin('frameCorner'), edge: pin('frameEdge') }
const CORNER_IMG = { tag: 'corner' } as unknown as CanvasImageSource
const EDGE_IMG = { tag: 'edge' } as unknown as CanvasImageSource

type Draw = { image: CanvasImageSource; m: number[]; rect: Rect }

/** Records each drawImage as a screen-space rect plus the transform it was drawn with. */
function fakeCtx(): NineSliceCtx & { draws: Draw[]; clears: number } {
  let m = [1, 0, 0, 1, 0, 0]
  const ctx = {
    draws: [] as Draw[],
    clears: 0,
    setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
      m = [a, b, c, d, e, f]
    },
    clearRect() {
      ctx.clears++
    },
    drawImage(image: CanvasImageSource, dx: number, dy: number, dw: number, dh: number) {
      const p = (x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
      const [x0, y0] = p(dx, dy)
      const [x1, y1] = p(dx + dw, dy + dh)
      ctx.draws.push({
        image,
        m: [...m],
        rect: { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) },
      })
    },
  }
  return ctx
}

function expectTilesFill(tiles: Rect[], axis: 'x' | 'y', start: number, end: number, tileLen: number) {
  const len = axis === 'x' ? 'w' : 'h'
  expect(tiles.length).toBe(Math.max(1, Math.round((end - start) / tileLen)))
  expect(tiles[0][axis]).toBe(start)
  for (let i = 1; i < tiles.length; i++) expect(tiles[i][axis]).toBe(tiles[i - 1][axis] + tiles[i - 1][len])
  const last = tiles[tiles.length - 1]
  expect(last[axis] + last[len]).toBe(end)
  // Each repeat is only stretched slightly (never a cut-off half tile).
  for (const t of tiles) {
    expect(t[len] / tileLen).toBeGreaterThan(0.66)
    expect(t[len] / tileLen).toBeLessThan(1.5)
  }
}

function expectLayout(l: NineSliceLayout, W: number, H: number) {
  const short = Math.min(W, H)
  expect(l.band).toBeCloseTo(short * BAND_FRACTION, 6)
  expect(l.corner).toBe(Math.round(CORNER_SRC_PX * l.scale))
  expect(l.band).toBeCloseTo(BAND_SRC_PX * l.scale, 6)
  const C = l.corner
  expect(l.corners.tl).toEqual({ x: 0, y: 0, w: C, h: C })
  expect(l.corners.tr).toEqual({ x: W - C, y: 0, w: C, h: C })
  expect(l.corners.bl).toEqual({ x: 0, y: H - C, w: C, h: C })
  expect(l.corners.br).toEqual({ x: W - C, y: H - C, w: C, h: C })
  const tileLen = EDGE_SRC_W_PX * l.scale
  expectTilesFill(l.top, 'x', C, W - C, tileLen)
  expectTilesFill(l.left, 'y', C, H - C, tileLen)
  expect(l.bottom.map((r) => [r.x, r.w, r.y])).toEqual(l.top.map((r) => [r.x, r.w, H - l.band]))
  expect(l.right.map((r) => [r.y, r.h, r.x])).toEqual(l.left.map((r) => [r.y, r.h, W - l.band]))
}

describe('frame 9-slice layout', () => {
  it.each([
    ['16:9', 1600, 900],
    ['9:16 portrait', 900, 1600],
    ['1:1', 1000, 1000],
  ])('%s: corners in place, whole tile count, band ≈ 7%% of the shorter side', (_n, W, H) => {
    expectLayout(nineSliceLayout(W, H, 1), W, H)
  })

  it('16:9 at 1600×900 gives 7 repeats across and 3 down', () => {
    const l = nineSliceLayout(1600, 900)
    // band 63 → s ≈ 0.222, corner 124, tile ≈ 203 px; span 1352 → 7, span 652 → 3.
    expect(l.top.length).toBe(7)
    expect(l.left.length).toBe(3)
  })

  it('clamps the band in CSS px for tiny phones and big monitors, scaled by DPR', () => {
    expect(nineSliceLayout(320, 180, 1).band).toBe(BAND_MIN_CSS)
    expect(nineSliceLayout(3840, 2160, 1).band).toBe(BAND_MAX_CSS)
    expect(nineSliceLayout(3840, 2160, 2).band).toBeCloseTo(2160 * BAND_FRACTION, 6)
    // Two corners always fit along the shorter side.
    const tiny = nineSliceLayout(60, 300, 1)
    expect(2 * tiny.corner).toBeLessThanOrEqual(60)
  })
})

describe('gold frame art (corner 240, band 60, edge 256×240)', () => {
  it.each([
    ['16:9', 1600, 900],
    ['9:16', 900, 1600],
  ])('%s: same band as holly, corners from its own art, edges drawn at full tile height', (_n, W, H) => {
    const l = nineSliceLayout(W, H, 1, GOLD_ART)
    expect(l.band).toBeCloseTo(nineSliceLayout(W, H, 1).band, 6)
    expect(l.corner).toBe(Math.round(240 * l.scale))
    expect(l.edgeH).toBeCloseTo(4 * l.band, 6)
    expectTilesFill(l.top, 'x', l.corner, W - l.corner, 256 * l.scale)
    expectTilesFill(l.left, 'y', l.corner, H - l.corner, 256 * l.scale)
    const ctx = fakeCtx()
    drawNineSlice(ctx, l, CORNER_IMG, EDGE_IMG)
    const edges = ctx.draws.filter((d) => d.image === EDGE_IMG)
    // Bottom tiles hug the bottom edge; right tiles hug the right edge.
    const n = l.top.length
    const s = l.left.length
    expect(edges[n].rect.y + edges[n].rect.h).toBeCloseTo(H, 6)
    expect(edges[n].rect.h).toBeCloseTo(l.edgeH, 6)
    expect(edges[2 * n + s].rect.x + edges[2 * n + s].rect.w).toBeCloseTo(W, 6)
  })
})

describe('frame 9-slice drawing', () => {
  it('mirrors / rotates the corners and transposes the side edges', () => {
    const W = 900
    const H = 1600
    const l = nineSliceLayout(W, H)
    const ctx = fakeCtx()
    drawNineSlice(ctx, l, CORNER_IMG, EDGE_IMG)
    const corners = ctx.draws.filter((d) => d.image === CORNER_IMG)
    expect(corners.map((d) => d.rect)).toEqual([l.corners.tl, l.corners.tr, l.corners.bl, l.corners.br])
    // Linear parts: TL as is, TR mirrored in x, BL mirrored in y, BR rotated 180°.
    expect(corners.map((d) => d.m.slice(0, 4))).toEqual([
      [1, 0, 0, 1],
      [-1, 0, 0, 1],
      [1, 0, 0, -1],
      [-1, 0, 0, -1],
    ])
    const edges = ctx.draws.filter((d) => d.image === EDGE_IMG)
    const n = l.top.length
    const s = l.left.length
    expect(edges.length).toBe(2 * n + 2 * s)
    const r3 = (r: Rect) => ({ x: +r.x.toFixed(3), y: +r.y.toFixed(3), w: +r.w.toFixed(3), h: +r.h.toFixed(3) })
    expect(edges.slice(0, n).map((d) => r3(d.rect))).toEqual(l.top.map(r3))
    expect(edges.slice(n, 2 * n).map((d) => r3(d.rect))).toEqual(l.bottom.map(r3))
    expect(edges.slice(2 * n, 2 * n + s).map((d) => r3(d.rect))).toEqual(l.left.map(r3))
    expect(edges.slice(2 * n + s).map((d) => r3(d.rect))).toEqual(l.right.map(r3))
    // Bottom is mirrored in y (row 0 at the screen bottom); left is a transpose (row 0 at x = 0).
    expect(edges[n].m.slice(0, 4)).toEqual([1, 0, 0, -1])
    expect(edges[2 * n].m.slice(0, 4)).toEqual([0, 1, 1, 0])
    expect(edges[2 * n + s].m).toEqual([0, 1, -1, 0, W, 0])
    expect(ctx.clears).toBe(1)
  })
})

function setup(opts: { enabled?: () => boolean } = {}) {
  const engine = new BABYLON.NullEngine()
  const scene = new BABYLON.Scene(engine)
  const camera = new BABYLON.FreeCamera('cam', new BABYLON.Vector3(0, 0, -1000), scene)
  camera.setTarget(BABYLON.Vector3.Zero())
  camera.mode = BABYLON.Camera.ORTHOGRAPHIC_CAMERA
  camera.orthoLeft = -400
  camera.orthoRight = 200
  camera.orthoTop = 150
  camera.orthoBottom = -200
  scene.activeCamera = camera
  let loads = 0
  let surfaces = 0
  const screen: FrameScreen = { width: 1600, height: 900, dpr: 1 }
  const overlay = new FrameOverlay(
    scene,
    () => camera,
    opts.enabled ?? (() => true),
    async (p) => {
      loads++
      return p.id === 'frameCorner' ? CORNER_IMG : EDGE_IMG
    },
    {
      getScreen: () => screen,
      createSurface: () => {
        surfaces++
        const texture = new BABYLON.RawTexture(new Uint8Array(4), 1, 1, BABYLON.Constants.TEXTUREFORMAT_RGBA, scene)
        return { texture, ctx: fakeCtx(), commit: () => {}, dispose: () => texture.dispose() }
      },
    }
  )
  return { scene, camera, overlay, screen, loads: () => loads, surfaces: () => surfaces }
}

describe('frame overlay', () => {
  it.each([
    ['both pins missing', {}],
    ['corner missing', { edge: PINS.edge }],
    ['edge missing', { corner: PINS.corner }],
  ])('draws nothing when %s', async (_n, pins) => {
    const { scene, overlay, loads, surfaces } = setup()
    await overlay.setPins(pins)
    overlay.sync()
    expect(overlay.getMesh()).toBeNull()
    expect(overlay.isDrawing()).toBe(false)
    expect(loads()).toBe(0)
    expect(surfaces()).toBe(0)
    expect(scene.meshes.length).toBe(0)
  })

  it('covers the visible card rect above the scene and follows the camera framing, not the world', async () => {
    const { overlay, camera } = setup()
    await overlay.setPins(PINS)
    const mesh = overlay.getMesh()!
    expect(overlay.isDrawing()).toBe(true)
    expect(mesh.alphaIndex).toBe(FRAME_ALPHA_INDEX)
    expect(mesh.scaling.x).toBe(600)
    expect(mesh.scaling.y).toBe(350)
    expect(mesh.position.x).toBe(-100)
    expect(mesh.position.y).toBe(-25)
    camera.orthoLeft = -100
    camera.orthoRight = 100
    overlay.sync()
    expect(mesh.scaling.x).toBe(200)
    expect(mesh.position.x).toBe(0)
  })

  it('composes once and rebuilds only on resize or DPR change', async () => {
    const { overlay, screen, surfaces } = setup()
    await overlay.setPins(PINS)
    overlay.sync()
    overlay.sync()
    expect(surfaces()).toBe(1)
    expect(overlay.getLayout()!.width).toBe(1600)
    screen.width = 900
    screen.height = 1600
    overlay.sync()
    overlay.sync()
    expect(surfaces()).toBe(2)
    expect(overlay.getLayout()!.height).toBe(1600)
    screen.dpr = 2
    overlay.sync()
    expect(surfaces()).toBe(3)
  })

  it('ignores taps: never pickable, a scene pick through it finds nothing', async () => {
    const { scene, overlay } = setup()
    await overlay.setPins(PINS)
    const mesh = overlay.getMesh()!
    expect(mesh.isPickable).toBe(false)
    mesh.computeWorldMatrix(true)
    const ray = new BABYLON.Ray(new BABYLON.Vector3(-100, -25, -2000), new BABYLON.Vector3(0, 0, 1), 5000)
    expect(scene.pickWithRay(ray)?.hit ?? false).toBe(false)
    expect(scene.pickWithRay(ray, (m) => m === mesh)?.hit).toBe(true)
  })

  it('hides with showFrame off and removes the mesh when a pin goes away', async () => {
    let on = true
    const { overlay } = setup({ enabled: () => on })
    await overlay.setPins(PINS)
    on = false
    overlay.sync()
    expect(overlay.isDrawing()).toBe(false)
    expect(overlay.getMesh()!.isVisible).toBe(false)
    await overlay.setPins({ corner: PINS.corner })
    expect(overlay.getMesh()).toBeNull()
  })

  it('stays hidden (no white sheet) when composing fails, and reports it', async () => {
    const scene = new BABYLON.Scene(new BABYLON.NullEngine())
    const camera = new BABYLON.FreeCamera('cam', new BABYLON.Vector3(0, 0, -1000), scene)
    camera.mode = BABYLON.Camera.ORTHOGRAPHIC_CAMERA
    camera.orthoLeft = -100
    camera.orthoRight = 100
    camera.orthoTop = 100
    camera.orthoBottom = -100
    const overlay = new FrameOverlay(scene, () => camera, () => true, async () => CORNER_IMG, {
      getScreen: () => ({ width: 800, height: 600, dpr: 1 }),
      createSurface: () => {
        throw new Error('tainted')
      },
    })
    await overlay.setPins(PINS)
    overlay.sync()
    expect(overlay.getMesh()!.isVisible).toBe(false)
    expect(overlay.isDrawing()).toBe(false)
    expect(overlay.snapshot().error).toContain('tainted')
    expect(overlay.snapshot().state).toBe('ready')
  })

  it('does not reload unchanged pins', async () => {
    const { overlay, loads } = setup()
    await overlay.setPins(PINS)
    await overlay.setPins({ corner: { ...PINS.corner }, edge: { ...PINS.edge } } as typeof PINS)
    expect(loads()).toBe(2)
  })
})
