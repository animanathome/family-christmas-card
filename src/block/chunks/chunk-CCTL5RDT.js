import {
  BAND_FRACTION
} from "./chunk-SLAU4R4Y.js";
import {
  PAINTED_ROOM,
  PAINT_FEATHER_PX,
  SCENE_H,
  SCENE_OVERSCALE,
  SCENE_W
} from "./chunk-ZOAACUYC.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/camera-framing.ts
import * as BABYLON from "@babylonjs/core";
var DEFAULT_FRAMING = { x: 0, y: 0, zoom: 1 };
var MIN_ZOOM = 0.5;
var MAX_ZOOM = 4;
function clampFraming(f) {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, f.zoom));
  const bx = Math.max(SCENE_W / 2, Math.abs(PAINT_SAFE.x.c) + PAINT_SAFE.x.size / 2);
  const by = Math.max(SCENE_H / 2, Math.abs(PAINT_SAFE.y.c) + PAINT_SAFE.y.size / 2);
  return {
    x: Math.round(Math.max(-bx, Math.min(bx, f.x)) * 10) / 10,
    y: Math.round(Math.max(-by, Math.min(by, f.y)) * 10) / 10,
    zoom: Math.round(zoom * 1e3) / 1e3
  };
}
var PAINT_SAFE = {
  x: {
    c: (PAINTED_ROOM.left + PAINTED_ROOM.width / 2 - SCENE_W / 2) * SCENE_OVERSCALE,
    size: (PAINTED_ROOM.width - 2 * PAINT_FEATHER_PX) * SCENE_OVERSCALE
  },
  y: {
    c: (PAINTED_ROOM.top + PAINTED_ROOM.height / 2 - SCENE_H / 2) * SCENE_OVERSCALE,
    size: (PAINTED_ROOM.height - 2 * PAINT_FEATHER_PX) * SCENE_OVERSCALE
  }
};
function clampAxis(c, view, room, paint) {
  let lo;
  let hi;
  if (view <= paint.size) {
    lo = paint.c - (paint.size - view) / 2;
    hi = paint.c + (paint.size - view) / 2;
  } else {
    lo = -(view - room) / 2;
    hi = (view - room) / 2;
    const pm = Math.abs(paint.size - view) / 2;
    const plo = Math.max(lo, paint.c - pm);
    const phi = Math.min(hi, paint.c + pm);
    if (plo <= phi) {
      lo = plo;
      hi = phi;
    }
  }
  return Math.max(lo, Math.min(hi, c));
}
function insidePaintedArea(fit) {
  const e = 1e-6;
  return Math.abs(fit.cx - PAINT_SAFE.x.c) + fit.ww / 2 <= PAINT_SAFE.x.size / 2 + e && Math.abs(fit.cy - PAINT_SAFE.y.c) + fit.wh / 2 <= PAINT_SAFE.y.size / 2 + e;
}
function sanitizeFraming(raw) {
  if (!raw || typeof raw !== "object") return null;
  const o = raw;
  const num = (v, d) => typeof v === "number" && Number.isFinite(v) ? v : d;
  return clampFraming({ x: num(o.x, 0), y: num(o.y, 0), zoom: num(o.zoom, 1) });
}
function viewFit(viewW, viewH, framing) {
  const f = clampFraming(framing);
  const fw = SCENE_W / f.zoom;
  const fh = SCENE_H / f.zoom;
  const scale = Math.max(1e-6, Math.min(viewW / fw, viewH / fh));
  const ww = viewW / scale;
  const wh = viewH / scale;
  const cx = clampAxis(f.x, ww, SCENE_W, PAINT_SAFE.x);
  const cy = clampAxis(f.y, wh, SCENE_H, PAINT_SAFE.y);
  return { vx: 0, vy: 0, vw: viewW, vh: viewH, scale, cx, cy, ww, wh };
}
function withSceneTransform(fit, t) {
  if (!t || t.x === 0 && t.y === 0 && t.scale === 1) return fit;
  const s = Math.max(1e-6, t.scale);
  return {
    ...fit,
    scale: fit.scale * s,
    ww: fit.ww / s,
    wh: fit.wh / s,
    cx: (fit.cx - t.x * SCENE_OVERSCALE) / s,
    cy: (fit.cy - t.y * SCENE_OVERSCALE) / s
  };
}
var DEFAULT_VIEW_RECT = { left: 100, top: 67, right: 1288, bottom: 756 };
function defaultFraming(viewW, viewH) {
  const r = DEFAULT_VIEW_RECT;
  const rw = (r.right - r.left) * SCENE_OVERSCALE;
  const rh = (r.bottom - r.top) * SCENE_OVERSCALE;
  const cx = ((r.left + r.right) / 2 - SCENE_W / 2) * SCENE_OVERSCALE;
  const cy = ((r.top + r.bottom) / 2 - SCENE_H / 2) * SCENE_OVERSCALE;
  const w = viewW > 0 ? viewW : SCENE_W;
  const h = viewH > 0 ? viewH : SCENE_H;
  const inset = BAND_FRACTION * Math.min(w, h);
  const want = Math.min((w - 2 * inset) / rw, (h - 2 * inset) / rh);
  const base = Math.min(w / SCENE_W, h / SCENE_H);
  const fill = Math.max(w / PAINT_SAFE.x.size, h / PAINT_SAFE.y.size) * 1.003;
  const fillFits = Math.min((w - inset) / rw, (h - inset) / rh) >= fill;
  const scale = want < fill && fillFits ? fill : want;
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale / base));
  const fit = viewFit(w, h, { x: cx, y: cy, zoom });
  return clampFraming({ x: fit.cx, y: fit.cy, zoom });
}
function viewToWorld(fit, px, py) {
  return { x: fit.cx - fit.ww / 2 + (px - fit.vx) / fit.scale, y: fit.cy - fit.wh / 2 + (py - fit.vy) / fit.scale };
}
function viewToSceneFramed(fit, px, py) {
  const w = viewToWorld(fit, px, py);
  return { x: SCENE_W / 2 + w.x / SCENE_OVERSCALE, y: SCENE_H / 2 + w.y / SCENE_OVERSCALE };
}
function viewToSceneInside(fit, px, py) {
  if (px < fit.vx || py < fit.vy || px > fit.vx + fit.vw || py > fit.vy + fit.vh) return null;
  return viewToSceneFramed(fit, px, py);
}
function sceneToViewFramed(fit, sx, sy) {
  const wx = (sx - SCENE_W / 2) * SCENE_OVERSCALE;
  const wy = (sy - SCENE_H / 2) * SCENE_OVERSCALE;
  return { x: fit.vx + (wx - fit.cx + fit.ww / 2) * fit.scale, y: fit.vy + (wy - fit.cy + fit.wh / 2) * fit.scale };
}
function screenPerScenePx(fit) {
  return fit.scale * SCENE_OVERSCALE;
}
function zoomFramingAt(viewW, viewH, framing, factor, px, py) {
  const fit = viewFit(viewW, viewH, framing);
  const w = viewToWorld(fit, px, py);
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, clampFraming(framing).zoom * factor));
  const s1 = fit.scale * (zoom / clampFraming(framing).zoom);
  const vcx = viewW / 2;
  const vcy = viewH / 2;
  return clampFraming({ x: w.x - (px - vcx) / s1, y: w.y - (py - vcy) / s1, zoom });
}
function applyCameraFraming(camera, framing) {
  const engine = camera.getScene().getEngine();
  const w = engine.getRenderWidth();
  const h = engine.getRenderHeight();
  const fit = viewFit(w, h, framing);
  camera.viewport = new BABYLON.Viewport(fit.vx / w, fit.vy / h, fit.vw / w, fit.vh / h);
  camera.orthoLeft = fit.cx - fit.ww / 2;
  camera.orthoRight = fit.cx + fit.ww / 2;
  camera.orthoTop = -fit.cy + fit.wh / 2;
  camera.orthoBottom = -fit.cy - fit.wh / 2;
}

export {
  DEFAULT_FRAMING,
  MIN_ZOOM,
  MAX_ZOOM,
  clampFraming,
  insidePaintedArea,
  sanitizeFraming,
  viewFit,
  withSceneTransform,
  DEFAULT_VIEW_RECT,
  defaultFraming,
  viewToWorld,
  viewToSceneFramed,
  viewToSceneInside,
  sceneToViewFramed,
  screenPerScenePx,
  zoomFramingAt,
  applyCameraFraming
};
