// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/pointer-icon.ts
import * as GUI from "@babylonjs/gui";
var VIEW_BOX = { x: 4, y: 2, w: 56, h: 60 };
var STROKE = "#ffffff";
var STROKE_WIDTH = 2.5;
var MIN_STROKE_PX = 2;
var HALO_COLOR = "rgba(0,0,0,0.45)";
var HALO_SPREAD_PX = 1.5;
var HALO_BLUR_PX = 5;
var HALO_SHIFT = 1e4;
var PATHS = [
  "M21 38 V12 a4.5 4.5 0 0 1 9 0 V29 a4.5 4.5 0 0 1 9 0 v2 a4 4 0 0 1 8 0 v2 a3.5 3.5 0 0 1 7 0 v8 c0 10 -7 17 -16 17 h-4 c-5 0 -8.5 -2 -12 -6 l-8 -10 a3.5 3.5 0 0 1 5.2 -4.6 l4.8 4.6 Z",
  "M30 29 v5 M39 31 v4 M47 33 v3"
];
var TIP = { x: 25.5, y: 8 };
var POINTER_ASPECT = VIEW_BOX.w / VIEW_BOX.h;
var POINTER_TIP_U = (TIP.x - VIEW_BOX.x) / VIEW_BOX.w;
var POINTER_TIP_V = (TIP.y - VIEW_BOX.y) / VIEW_BOX.h;
var cachedPaths = null;
function paths() {
  if (!cachedPaths) cachedPaths = PATHS.map((d) => new Path2D(d));
  return cachedPaths;
}
var PointerIcon = class extends GUI.Control {
  constructor(name) {
    super(name);
    this.transformCenterX = POINTER_TIP_U;
    this.transformCenterY = POINTER_TIP_V;
    this.shadowColor = "transparent";
    this.shadowBlur = HALO_BLUR_PX + HALO_SPREAD_PX * 2;
  }
  _getTypeName() {
    return "PointerIcon";
  }
  _draw(context) {
    const ctx = context;
    const m = this._currentMeasure;
    if (m.width <= 0 || m.height <= 0) return;
    const k = m.height / VIEW_BOX.h;
    const lineWidth = Math.max(STROKE_WIDTH, MIN_STROKE_PX / k);
    ctx.save();
    ctx.translate(m.left, m.top);
    ctx.scale(k, k);
    ctx.translate(-VIEW_BOX.x, -VIEW_BOX.y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const base = ctx.getTransform();
    ctx.setTransform(new DOMMatrix().translateSelf(-HALO_SHIFT, 0).multiplySelf(base));
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = lineWidth + HALO_SPREAD_PX * 2 / k;
    ctx.shadowColor = HALO_COLOR;
    ctx.shadowBlur = HALO_BLUR_PX;
    ctx.shadowOffsetX = HALO_SHIFT;
    ctx.shadowOffsetY = 0;
    for (const p of paths()) ctx.stroke(p);
    ctx.setTransform(base);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = STROKE;
    ctx.lineWidth = lineWidth;
    for (const p of paths()) ctx.stroke(p);
    ctx.restore();
  }
};

export {
  POINTER_ASPECT,
  POINTER_TIP_U,
  POINTER_TIP_V,
  PointerIcon
};
