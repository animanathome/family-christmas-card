// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/frame-nine-slice.ts
var CORNER_SRC_PX = 560;
var BAND_SRC_PX = 284;
var EDGE_SRC_W_PX = 916;
var HOLLY_ART = { corner: CORNER_SRC_PX, band: BAND_SRC_PX, edgeW: EDGE_SRC_W_PX, edgeH: 284 };
var GOLD_ART = { corner: 240, band: 60, edgeW: 256, edgeH: 240 };
var BAND_FRACTION = 0.07;
var BAND_MIN_CSS = 18;
var BAND_MAX_CSS = 110;
function tileStops(start, span, tileLen) {
  if (span <= 0 || tileLen <= 0) return [];
  const n = Math.max(1, Math.round(span / tileLen));
  const stops = [];
  for (let i = 0; i <= n; i++) stops.push(Math.round(start + span * i / n));
  return stops;
}
function nineSliceLayout(width, height, dpr = 1, art = HOLLY_ART) {
  const W = Math.max(0, Math.round(width));
  const H = Math.max(0, Math.round(height));
  const short = Math.min(W, H);
  const ratio = Math.max(0.1, dpr);
  let band = Math.min(Math.max(short * BAND_FRACTION, BAND_MIN_CSS * ratio), BAND_MAX_CSS * ratio);
  band = Math.min(band, short * art.band / (2 * art.corner));
  const scale = band / art.band;
  const C = Math.round(art.corner * scale);
  const tileW = art.edgeW * scale;
  const xs = tileStops(C, W - 2 * C, tileW);
  const ys = tileStops(C, H - 2 * C, tileW);
  const top = [];
  const bottom = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    top.push({ x: xs[i], y: 0, w: xs[i + 1] - xs[i], h: band });
    bottom.push({ x: xs[i], y: H - band, w: xs[i + 1] - xs[i], h: band });
  }
  const left = [];
  const right = [];
  for (let i = 0; i + 1 < ys.length; i++) {
    left.push({ x: 0, y: ys[i], w: band, h: ys[i + 1] - ys[i] });
    right.push({ x: W - band, y: ys[i], w: band, h: ys[i + 1] - ys[i] });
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
      br: { x: W - C, y: H - C, w: C, h: C }
    },
    top,
    bottom,
    left,
    right
  };
}
function drawNineSlice(ctx, layout, corner, edge) {
  const { width: W, height: H, corner: C, edgeH: B } = layout;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (W <= 0 || H <= 0 || C <= 0) return;
  const corners = [
    [1, 0, 0, 1, 0, 0],
    [-1, 0, 0, 1, W, 0],
    [1, 0, 0, -1, 0, H],
    [-1, 0, 0, -1, W, H]
  ];
  for (const t of corners) {
    ctx.setTransform(...t);
    ctx.drawImage(corner, 0, 0, C, C);
  }
  for (const t of [
    [1, 0, 0, 1, 0, 0],
    [1, 0, 0, -1, 0, H]
  ]) {
    ctx.setTransform(...t);
    for (const r of layout.top) ctx.drawImage(edge, r.x, 0, r.w, B);
  }
  for (const t of [
    [0, 1, 1, 0, 0, 0],
    [0, 1, -1, 0, W, 0]
  ]) {
    ctx.setTransform(...t);
    for (const r of layout.left) ctx.drawImage(edge, r.y, 0, r.h, B);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export {
  CORNER_SRC_PX,
  BAND_SRC_PX,
  EDGE_SRC_W_PX,
  HOLLY_ART,
  GOLD_ART,
  BAND_FRACTION,
  BAND_MIN_CSS,
  BAND_MAX_CSS,
  tileStops,
  nineSliceLayout,
  drawNineSlice
};
