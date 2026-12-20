import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/parallax.ts
import * as BABYLON from "@babylonjs/core";
var PARALLAX_MAX_X = 10;
var PARALLAX_MAX_Y = 5;
var PARALLAX_STRENGTH_MIN = 0;
var PARALLAX_STRENGTH_MAX = 1.5;
var PARALLAX_STRENGTH_DEFAULT = 0;
function clampParallaxStrength(v) {
  return Math.max(PARALLAX_STRENGTH_MIN, Math.min(PARALLAX_STRENGTH_MAX, v));
}
function parallaxShift(vec, depth) {
  return { x: -vec.x * PARALLAX_MAX_X * depth, y: -vec.y * PARALLAX_MAX_Y * depth };
}
var TILT_RANGE_DEG = 18;
var FOLLOW_RATE = 7;
var TILT_RECENTER_RATE = 0.15;
var IDLE_SWAY = 0.35;
var ParallaxController = class {
  constructor(scene, canvas) {
    __publicField(this, "scene", scene);
    __publicField(this, "canvas", canvas);
    __publicField(this, "target", { x: 0, y: 0 });
    __publicField(this, "current", { x: 0, y: 0 });
    __publicField(this, "tiltActive", false);
    __publicField(this, "tiltBase", null);
    __publicField(this, "lastPointerMs", -Infinity);
    __publicField(this, "time", 0);
    __publicField(this, "coarse");
    __publicField(this, "pointerObserver", null);
    __publicField(this, "onOrientation", (e) => this.handleOrientation(e));
    __publicField(this, "strength", PARALLAX_STRENGTH_DEFAULT);
    __publicField(this, "lastTilt", { x: 0, y: 0 });
    this.coarse = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)")?.matches;
    this.pointerObserver = scene.onPointerObservable.add((info) => {
      if (info.type !== BABYLON.PointerEventTypes.POINTERMOVE) return;
      if (this.tiltActive) return;
      const w = this.canvas.clientWidth || 1;
      const h = this.canvas.clientHeight || 1;
      this.target.x = clamp(scene.pointerX / w * 2 - 1);
      this.target.y = clamp(scene.pointerY / h * 2 - 1);
      this.lastPointerMs = performance.now();
    });
    if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
      const DOE = window.DeviceOrientationEvent;
      if (typeof DOE.requestPermission !== "function") {
        window.addEventListener("deviceorientation", this.onOrientation);
      }
    }
  }
  /** Call from a user gesture (the intro tap). No-op where permission is not needed. */
  requestTiltPermission() {
    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return;
    const DOE = window.DeviceOrientationEvent;
    if (typeof DOE.requestPermission !== "function") return;
    DOE.requestPermission().then((state) => {
      if (state === "granted") window.addEventListener("deviceorientation", this.onOrientation);
    }).catch(() => {
    });
  }
  /** Multiplier on every layer's shift (layout.parallax). */
  setStrength(v) {
    this.strength = clampParallaxStrength(Number.isFinite(v) ? v : PARALLAX_STRENGTH_DEFAULT);
  }
  getStrength() {
    return this.strength;
  }
  /** Advance smoothing; returns the current vector (-1..1 × strength). */
  update(dt) {
    this.time += dt;
    const idle = !this.tiltActive && this.coarse && performance.now() - this.lastPointerMs > 2500;
    if (idle) {
      this.target.x = Math.sin(this.time * 0.45) * IDLE_SWAY;
      this.target.y = Math.sin(this.time * 0.31 + 1.3) * IDLE_SWAY * 0.6;
    }
    const k = 1 - Math.exp(-FOLLOW_RATE * dt);
    this.current.x += (this.target.x - this.current.x) * k;
    this.current.y += (this.target.y - this.current.y) * k;
    if (this.tiltActive && this.tiltBase) {
      const r = Math.min(1, TILT_RECENTER_RATE * dt);
      this.tiltBase.x += (this.lastTilt.x - this.tiltBase.x) * r;
      this.tiltBase.y += (this.lastTilt.y - this.tiltBase.y) * r;
    }
    return { x: this.current.x * this.strength, y: this.current.y * this.strength };
  }
  isTiltActive() {
    return this.tiltActive;
  }
  dispose() {
    if (this.pointerObserver) this.scene.onPointerObservable.remove(this.pointerObserver);
    this.pointerObserver = null;
    if (typeof window !== "undefined")
      window.removeEventListener("deviceorientation", this.onOrientation);
  }
  handleOrientation(e) {
    if (e.beta == null || e.gamma == null) return;
    const angle = screenAngle();
    let x;
    let y;
    if (angle === 90) {
      x = e.beta;
      y = -e.gamma;
    } else if (angle === 270) {
      x = -e.beta;
      y = e.gamma;
    } else if (angle === 180) {
      x = -e.gamma;
      y = -e.beta;
    } else {
      x = e.gamma;
      y = e.beta;
    }
    this.lastTilt = { x, y };
    if (!this.tiltBase) this.tiltBase = { x, y };
    this.tiltActive = true;
    this.target.x = clamp((x - this.tiltBase.x) / TILT_RANGE_DEG);
    this.target.y = clamp((y - this.tiltBase.y) / TILT_RANGE_DEG);
  }
};
function screenAngle() {
  const a = (typeof screen !== "undefined" && screen.orientation?.angle) ?? (typeof window !== "undefined" ? window.orientation : 0) ?? 0;
  return (Number(a) % 360 + 360) % 360;
}
function clamp(v) {
  return Math.max(-1, Math.min(1, v));
}

export {
  PARALLAX_MAX_X,
  PARALLAX_MAX_Y,
  PARALLAX_STRENGTH_MIN,
  PARALLAX_STRENGTH_MAX,
  PARALLAX_STRENGTH_DEFAULT,
  clampParallaxStrength,
  parallaxShift,
  ParallaxController
};
