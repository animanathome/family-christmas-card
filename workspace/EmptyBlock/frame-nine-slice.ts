/**
 * 9-slice geometry and drawing for the card frame (pure, no Babylon).
 *
 * Art (source px, per frame in FrameArt): the corner is the TOP-LEFT corner (holly 560², band 284;
 * gold 240², band 60). The edge tile is the TOP edge, seamless horizontally, row 0 = outer edge.
 * All layout values are in device px of the composed canvas.
 */

export const CORNER_SRC_PX = 560
export const BAND_SRC_PX = 284
export const EDGE_SRC_W_PX = 916

/**
 * Source px of one frame's art. `band` is the visible outer band (what BAND_FRACTION sizes);
 * the edge tile may be taller than the band (transparent below it), it is drawn at full height.
 */
export type FrameArt = { corner: number; band: number; edgeW: number; edgeH: number }

/** Holly frame: corner 560², band 284, edge 916×284. */
export const HOLLY_ART: FrameArt = { corner: CORNER_SRC_PX, band: BAND_SRC_PX, edgeW: EDGE_SRC_W_PX, edgeH: 284 }
/** Gold frame (v2 foil): corner 240², band ≈ 60 (outer), edge 256×240 (transparent below the band). */
export const GOLD_ART: FrameArt = { corner: 240, band: 60, edgeW: 256, edgeH: 240 }

/** Band thickness as a share of the shorter screen side. */
export const BAND_FRACTION = 0.07
/** Band clamp in CSS px (tiny phones / big monitors). */
export const BAND_MIN_CSS = 18
export const BAND_MAX_CSS = 110

export type Rect = { x: number; y: number; w: number; h: number }

export type NineSliceLayout = {
  width: number
  height: number
  /** Art scale: source px → device px. */
  scale: number
  /** Band thickness (art.band × scale). */
  band: number
  /** Drawn height of an edge tile (art.edgeH × scale; ≥ band). */
  edgeH: number
  /** Corner size (art.corner × scale, rounded). */
  corner: number
  corners: { tl: Rect; tr: Rect; bl: Rect; br: Rect }
  /** Edge tiles in screen space. top/bottom share x; left/right share y. */
  top: Rect[]
  bottom: Rect[]
  left: Rect[]
  right: Rect[]
}

/** Whole-number tile boundaries that exactly fill [start, start + span] (integer px). */
export function tileStops(start: number, span: number, tileLen: number): number[] {
  if (span <= 0 || tileLen <= 0) return []
  const n = Math.max(1, Math.round(span / tileLen))
  const stops: number[] = []
  for (let i = 0; i <= n; i++) stops.push(Math.round(start + (span * i) / n))
  return stops
}

export function nineSliceLayout(width: number, height: number, dpr = 1, art: FrameArt = HOLLY_ART): NineSliceLayout {
  const W = Math.max(0, Math.round(width))
  const H = Math.max(0, Math.round(height))
  const short = Math.min(W, H)
  const ratio = Math.max(0.1, dpr)
  let band = Math.min(Math.max(short * BAND_FRACTION, BAND_MIN_CSS * ratio), BAND_MAX_CSS * ratio)
  // Two corners must always fit along the shorter side.
  band = Math.min(band, (short * art.band) / (2 * art.corner))
  const scale = band / art.band
  const C = Math.round(art.corner * scale)
  const tileW = art.edgeW * scale

  const xs = tileStops(C, W - 2 * C, tileW)
  const ys = tileStops(C, H - 2 * C, tileW)
  const top: Rect[] = []
  const bottom: Rect[] = []
  for (let i = 0; i + 1 < xs.length; i++) {
    top.push({ x: xs[i], y: 0, w: xs[i + 1] - xs[i], h: band })
    bottom.push({ x: xs[i], y: H - band, w: xs[i + 1] - xs[i], h: band })
  }
  const left: Rect[] = []
  const right: Rect[] = []
  for (let i = 0; i + 1 < ys.length; i++) {
    left.push({ x: 0, y: ys[i], w: band, h: ys[i + 1] - ys[i] })
    right.push({ x: W - band, y: ys[i], w: band, h: ys[i + 1] - ys[i] })
  }
  return {
    width: W,
    height: H,
    scale,
    band,
    edgeH: art.edgeH * scale,
    corner: C,
    corners: {
      tl: { x: 0, y: 0, w: C, h: C },
      tr: { x: W - C, y: 0, w: C, h: C },
      bl: { x: 0, y: H - C, w: C, h: C },
      br: { x: W - C, y: H - C, w: C, h: C },
    },
    top,
    bottom,
    left,
    right,
  }
}

/** The 2D-context calls the composer needs (a real CanvasRenderingContext2D satisfies it). */
export type NineSliceCtx = {
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void
  clearRect(x: number, y: number, w: number, h: number): void
  drawImage(image: CanvasImageSource, dx: number, dy: number, dw: number, dh: number): void
}

/**
 * Compose the frame: corners (TL as is, TR mirrored in x, BL mirrored in y, BR rotated 180°),
 * top edge tiled, bottom = top mirrored in y, left = edge transposed (outer row on the left),
 * right = left mirrored in x.
 */
export function drawNineSlice(
  ctx: NineSliceCtx,
  layout: NineSliceLayout,
  corner: CanvasImageSource,
  edge: CanvasImageSource
): void {
  // Edge tiles are drawn at their full art height (the part below the band is transparent).
  const { width: W, height: H, corner: C, edgeH: B } = layout
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)
  if (W <= 0 || H <= 0 || C <= 0) return
  const corners: Array<[number, number, number, number, number, number]> = [
    [1, 0, 0, 1, 0, 0],
    [-1, 0, 0, 1, W, 0],
    [1, 0, 0, -1, 0, H],
    [-1, 0, 0, -1, W, H],
  ]
  for (const t of corners) {
    ctx.setTransform(...t)
    ctx.drawImage(corner, 0, 0, C, C)
  }
  // Top, then bottom (mirror in y): image x runs along the edge, row 0 faces the screen edge.
  for (const t of [
    [1, 0, 0, 1, 0, 0],
    [1, 0, 0, -1, 0, H],
  ] as Array<[number, number, number, number, number, number]>) {
    ctx.setTransform(...t)
    for (const r of layout.top) ctx.drawImage(edge, r.x, 0, r.w, B)
  }
  // Left = transpose ((x, y) → (y, x)); right = left mirrored in x (X = W − y).
  for (const t of [
    [0, 1, 1, 0, 0, 0],
    [0, 1, -1, 0, W, 0],
  ] as Array<[number, number, number, number, number, number]>) {
    ctx.setTransform(...t)
    for (const r of layout.left) ctx.drawImage(edge, r.y, 0, r.h, B)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}
