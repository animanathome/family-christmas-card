import {
  MAX_ZOOM,
  MIN_ZOOM,
  viewFit,
  viewToWorld
} from "./chunk-CCTL5RDT.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/camera-motion.ts
var EASE_TAU = 0.05;
var DRAG_TAU = 0.03;
var INERTIA_TAU = 0.3;
var STOP_PX_PER_S = 10;
var VELOCITY_WINDOW = 0.1;
var STILL_BEFORE_RELEASE = 0.08;
var KEY_PAN_PX_PER_S = 700;
function clampZoom(z) {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
}
function scaleAt(view, zoom) {
  return viewFit(view.w, view.h, { x: 0, y: 0, zoom }).scale;
}
function clampToView(view, f) {
  const zoom = clampZoom(f.zoom);
  const fit = viewFit(view.w, view.h, { x: f.x, y: f.y, zoom });
  return { x: fit.cx, y: fit.cy, zoom };
}
function anchored(view, a, zoom) {
  const s = scaleAt(view, zoom);
  return clampToView(view, { x: a.wx - (a.px - view.w / 2) / s, y: a.wy - (a.py - view.h / 2) / s, zoom });
}
var CameraMotion = class {
  constructor(f) {
    __publicField(this, "cur");
    __publicField(this, "target");
    __publicField(this, "anchor", null);
    /** Inertia, world units/s. */
    __publicField(this, "vel", { x: 0, y: 0 });
    __publicField(this, "dragging", false);
    __publicField(this, "samples", []);
    /** Held arrow keys, unit direction of the view centre. */
    __publicField(this, "keyDir", { x: 0, y: 0 });
    this.cur = { ...f };
    this.target = { ...f };
  }
  current() {
    return { ...this.cur };
  }
  goal() {
    return { ...this.target };
  }
  isDragging() {
    return this.dragging;
  }
  isMoving() {
    return this.dragging || this.keyDir.x !== 0 || this.keyDir.y !== 0 || this.vel.x !== 0 || this.vel.y !== 0 || this.cur.zoom !== this.target.zoom || this.cur.x !== this.target.x || this.cur.y !== this.target.y;
  }
  /** Adopt a framing set elsewhere (layout reset, load): no animation. */
  sync(f) {
    this.cur = { ...f };
    this.target = { ...f };
    this.stopMotion();
  }
  /** Jump to the target now (leaving edit mode keeps the framing it was heading to). */
  finish() {
    this.cur = { ...this.target };
    this.stopMotion();
  }
  /** Zoom by `factor` around view px (px, py), eased. Repeated calls accumulate on the target. */
  zoomAt(view, factor, px, py) {
    const w = viewToWorld(viewFit(view.w, view.h, this.cur), px, py);
    this.anchor = { px, py, wx: w.x, wy: w.y };
    this.vel = { x: 0, y: 0 };
    this.target = anchored(view, this.anchor, clampZoom(this.target.zoom * factor));
  }
  /** Move the view centre by (dx, dy) view px, eased (trackpad scroll). */
  panBy(view, dx, dy) {
    this.anchor = null;
    this.vel = { x: 0, y: 0 };
    const s = scaleAt(view, this.target.zoom);
    this.target = clampToView(view, { x: this.target.x + dx / s, y: this.target.y + dy / s, zoom: this.target.zoom });
  }
  /** Ease to a framing (Reset camera). */
  animateTo(view, f) {
    this.stopMotion();
    this.target = clampToView(view, f);
  }
  beginDrag() {
    this.stopMotion();
    this.dragging = true;
  }
  /** While dragging: where the view should be now (the pointer drag math lives in the caller). */
  dragTo(view, f, t) {
    this.target = clampToView(view, { ...f, zoom: this.target.zoom });
    this.samples.push({ t, x: this.target.x, y: this.target.y });
    while (this.samples.length > 2 && t - this.samples[0].t > VELOCITY_WINDOW) this.samples.shift();
  }
  /** Release: flick with the recent drag velocity. */
  endDrag(t) {
    if (!this.dragging) return;
    this.dragging = false;
    const s = this.samples;
    this.samples = [];
    if (s.length < 2) return;
    const a = s[0];
    const b = s[s.length - 1];
    const span = b.t - a.t;
    if (span < 0.016 || t - b.t > STILL_BEFORE_RELEASE) return;
    this.vel = { x: (b.x - a.x) / span, y: (b.y - a.y) / span };
  }
  /** Pinch on touch follows the fingers exactly. */
  jumpTo(view, f) {
    this.stopMotion();
    this.cur = clampToView(view, f);
    this.target = { ...this.cur };
  }
  setKeyDirection(x, y) {
    this.keyDir = { x: Math.sign(x), y: Math.sign(y) };
    if (x || y) {
      this.anchor = null;
      this.vel = { x: 0, y: 0 };
    }
  }
  /** Advance by dt seconds; returns the framing to show. */
  step(view, dt) {
    dt = Math.max(0, Math.min(0.1, dt));
    const s = scaleAt(view, this.target.zoom);
    if (this.keyDir.x || this.keyDir.y) {
      const n = Math.hypot(this.keyDir.x, this.keyDir.y);
      const d = KEY_PAN_PX_PER_S * dt / s / n;
      this.target = clampToView(view, {
        x: this.target.x + this.keyDir.x * d,
        y: this.target.y + this.keyDir.y * d,
        zoom: this.target.zoom
      });
    }
    if (!this.dragging && (this.vel.x || this.vel.y)) {
      const want = { x: this.target.x + this.vel.x * dt, y: this.target.y + this.vel.y * dt };
      this.target = clampToView(view, { ...want, zoom: this.target.zoom });
      const decay = Math.exp(-dt / INERTIA_TAU);
      this.vel.x = Math.abs(this.target.x - want.x) > 1e-6 ? 0 : this.vel.x * decay;
      this.vel.y = Math.abs(this.target.y - want.y) > 1e-6 ? 0 : this.vel.y * decay;
      if (Math.hypot(this.vel.x, this.vel.y) * s < STOP_PX_PER_S) this.vel = { x: 0, y: 0 };
    }
    const k = 1 - Math.exp(-dt / (this.dragging ? DRAG_TAU : EASE_TAU));
    const lz = Math.log(this.cur.zoom);
    let zoom = Math.exp(lz + (Math.log(this.target.zoom) - lz) * k);
    if (Math.abs(zoom - this.target.zoom) < 1e-4) zoom = this.target.zoom;
    if (this.anchor && zoom !== this.target.zoom) {
      this.cur = anchored(view, this.anchor, zoom);
    } else {
      if (zoom === this.target.zoom) this.anchor = null;
      const x = this.cur.x + (this.target.x - this.cur.x) * k;
      const y = this.cur.y + (this.target.y - this.cur.y) * k;
      const eps = 0.1 / scaleAt(view, zoom);
      this.cur = {
        x: Math.abs(this.target.x - x) < eps ? this.target.x : x,
        y: Math.abs(this.target.y - y) < eps ? this.target.y : y,
        zoom
      };
    }
    return this.current();
  }
  stopMotion() {
    this.anchor = null;
    this.vel = { x: 0, y: 0 };
    this.dragging = false;
    this.samples = [];
  }
};

export {
  KEY_PAN_PX_PER_S,
  clampZoom,
  clampToView,
  CameraMotion
};
