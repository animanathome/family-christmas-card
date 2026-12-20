import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/tap-hint-logic.ts
var HINT_CHARACTER_IDS = ["manu", "ambre", "lani", "marlo", "moka"];
var FIRST_IDLE_S = 8;
var REPEAT_IDLE_S = 12;
var STOP_AFTER_DISTINCT = 3;
var MOTION_TIMELINE = { appear: 0.35, glide: 1.2, press: 0.5, linger: 0.7, fade: 0.45 };
var REDUCED_TIMELINE = { appear: 0.4, glide: 0, press: 0.6, linger: 0.4, fade: 0.45 };
function hintDuration(tl) {
  return tl.appear + tl.glide + tl.press + tl.linger + tl.fade;
}
function chooseHintTarget(tapped, singing, lastTarget, rng, isAvailable = () => true) {
  const pool = HINT_CHARACTER_IDS.filter((id) => !singing.includes(id) && isAvailable(id));
  if (pool.length === 0) return null;
  const untapped = pool.filter((id) => !tapped.has(id));
  const base = untapped.length > 0 ? untapped : pool;
  const fresh = base.filter((id) => id !== lastTarget);
  const list = fresh.length > 0 ? fresh : base;
  const i = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
  return list[i];
}
var TapHintLogic = class {
  constructor() {
    __publicField(this, "idle", 0);
    __publicField(this, "tapped", /* @__PURE__ */ new Set());
    __publicField(this, "lastTarget", null);
    __publicField(this, "hintsShown", 0);
    __publicField(this, "characterTapped", false);
    __publicField(this, "current", null);
  }
  get done() {
    return this.tapped.size >= STOP_AFTER_DISTINCT;
  }
  get active() {
    return this.current;
  }
  get idleSeconds() {
    return this.idle;
  }
  /** Seconds of idle needed before the next hint. */
  threshold() {
    return this.hintsShown === 0 && !this.characterTapped ? FIRST_IDLE_S : REPEAT_IDLE_S;
  }
  /** A character was tapped (restarts the idle period, counts towards the stop). */
  noteCharacterTap(id) {
    if (HINT_CHARACTER_IDS.includes(id)) this.tapped.add(id);
    this.characterTapped = true;
    this.idle = 0;
    this.hide();
  }
  /** Any tap anywhere hides the hint at once. */
  noteAnyTap() {
    this.hide();
  }
  hide() {
    if (!this.current) return;
    this.current = null;
    this.idle = 0;
    this.hintsShown++;
  }
  /**
   * Advance by dt seconds. Returns the hint to draw (null = nothing).
   * `isAvailable` filters targets that are off screen right now.
   */
  update(dt, ctx, reduced, rng = Math.random, isAvailable) {
    if (this.done || !ctx.lightsOn) {
      this.current = null;
      return null;
    }
    if (ctx.editing || ctx.singing.length > 0) {
      this.hide();
      this.idle = 0;
      return null;
    }
    if (ctx.paused) return this.current;
    if (this.current) {
      this.current.t += dt;
      const tl = this.current.reduced ? REDUCED_TIMELINE : MOTION_TIMELINE;
      if (this.current.t >= hintDuration(tl)) this.hide();
      return this.current;
    }
    this.idle += dt;
    if (this.idle < this.threshold()) return null;
    const target = chooseHintTarget(this.tapped, ctx.singing, this.lastTarget, rng, isAvailable);
    if (!target) return null;
    this.current = { target, t: 0, reduced };
    this.lastTarget = target;
    this.idle = 0;
    return this.current;
  }
  snapshot() {
    return {
      visible: !!this.current,
      target: this.current?.target ?? null,
      tapped: [...this.tapped],
      hintsShown: this.hintsShown,
      done: this.done
    };
  }
};
var easeInOut = (k) => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
var clamp01 = (k) => Math.max(0, Math.min(1, k));
var RIPPLE_SECONDS = 0.65;
function hintPose(t, reduced) {
  const tl = reduced ? REDUCED_TIMELINE : MOTION_TIMELINE;
  const tGlide = tl.appear;
  const tPress = tGlide + tl.glide;
  const tLinger = tPress + tl.press;
  const tFade = tLinger + tl.linger;
  const end = tFade + tl.fade;
  const alpha = t < tl.appear ? clamp01(t / tl.appear) : t < tFade ? 1 : clamp01((end - t) / tl.fade);
  const travel = reduced ? 1 : easeInOut(clamp01((t - tGlide) / Math.max(1e-6, tl.glide)));
  let scale = 1;
  let ripple = null;
  const pk = (t - tPress) / tl.press;
  if (pk >= 0 && pk <= 1) {
    scale = reduced ? 1 + 0.14 * Math.sin(pk * Math.PI) : 1 - 0.2 * Math.sin(pk * Math.PI);
  }
  if (!reduced) {
    const rk = (t - (tPress + tl.press * 0.45)) / RIPPLE_SECONDS;
    if (rk >= 0 && rk <= 1) ripple = { k: easeOut(rk), alpha: 0.85 * (1 - rk) };
  }
  return { travel, alpha, scale, ripple };
}
function easeOut(k) {
  return 1 - (1 - k) * (1 - k);
}
var CHEST_BAND = {
  singer: { v0: 0.34, v1: 0.48, u: 0.5 },
  dog: { v0: 0.45, v1: 0.75, u: 0.5 }
};
var chestCache = /* @__PURE__ */ new WeakMap();
function chestUV(kind, mask) {
  const band = CHEST_BAND[kind] ?? CHEST_BAND.singer;
  const fallback = { u: band.u, v: (band.v0 + band.v1) / 2 };
  if (!mask) return fallback;
  const cached = chestCache.get(mask);
  if (cached) return cached;
  const y0 = Math.floor(band.v0 * mask.height);
  const y1 = Math.min(mask.height, Math.ceil(band.v1 * mask.height));
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = 0; x < mask.width; x += 2) {
      if (!mask.solid[y * mask.width + x]) continue;
      sx += x;
      sy += y;
      n++;
    }
  }
  const out = n > 0 ? { u: (sx / n + 0.5) / mask.width, v: (sy / n + 0.5) / mask.height } : fallback;
  chestCache.set(mask, out);
  return out;
}
function layerUVToScene(t, u, v) {
  const lx = t.def.left + t.offsetX + u * t.def.width;
  const ly = t.def.top + t.offsetY + v * t.def.height;
  const f = t.frame;
  if (!f) return { x: lx, y: ly };
  const mx = f.flipX ? 2 * (f.cx ?? f.ax) - lx : lx;
  return { x: f.ax + f.dx + (mx - f.ax) * f.scale, y: f.ay + f.dy + (ly - f.ay) * f.scale };
}
function hintStartPoint(target, viewW, viewH, margin) {
  const dir = target.x < viewW / 2 ? 1 : -1;
  const x = Math.max(margin, Math.min(viewW - margin, target.x + dir * viewW * 0.22));
  return { x, y: viewH - margin };
}

export {
  HINT_CHARACTER_IDS,
  FIRST_IDLE_S,
  REPEAT_IDLE_S,
  STOP_AFTER_DISTINCT,
  MOTION_TIMELINE,
  REDUCED_TIMELINE,
  hintDuration,
  chooseHintTarget,
  TapHintLogic,
  hintPose,
  chestUV,
  layerUVToScene,
  hintStartPoint
};
