import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/preload-logic.ts
var STALL_SECONDS = 25;
var LOAD_ATTEMPTS = 3;
var DEFAULT_BYTES = 25e4;
var PARTIAL_CAP = 0.95;
var PRELOAD_LINES = [
  "Ambre is wiping the chocolate off Marlo's face\u2026",
  "Manu is trying to get the Christmas lights to work\u2026",
  "Lani's adjusting her hair for the 100th time in 2 minutes\u2026",
  "Marlo is kicking the ball around the house\u2026",
  "Moka is chewing on a stocking (again)\u2026",
  "Manu is reading the fairy light manual\u2026",
  "Ambre is adding just one more ornament\u2026",
  "Lani is rolling her eyes at the song choice\u2026",
  "Marlo is asking if it's Christmas yet\u2026",
  "Moka ate the sheet music\u2026"
];
var PreloadTracker = class {
  constructor(now) {
    __publicField(this, "items", /* @__PURE__ */ new Map());
    __publicField(this, "inflight", /* @__PURE__ */ new Map());
    __publicField(this, "shown", 0);
    __publicField(this, "lastActivity");
    this.lastActivity = now;
  }
  /** Idempotent: re-adding keeps the state already reached. */
  add(id, kind, bytes) {
    if (this.items.has(id)) return;
    const b = typeof bytes === "number" && bytes > 0 ? bytes : DEFAULT_BYTES;
    this.items.set(id, { id, kind, bytes: b, state: "pending", partial: 0, attempts: 0 });
  }
  has(id) {
    return this.items.has(id);
  }
  get(id) {
    return this.items.get(id);
  }
  /** A load of `id` started (several paths may load the same image). */
  begin(id, now) {
    this.inflight.set(id, (this.inflight.get(id) ?? 0) + 1);
    this.lastActivity = now;
  }
  noteAttempt(id, now) {
    const it = this.items.get(id);
    if (it) it.attempts++;
    this.lastActivity = now;
  }
  /** Download progress of a pending file (0..1). Growth counts as activity. */
  notePartial(id, fraction, now) {
    const it = this.items.get(id);
    if (!it || it.state !== "pending") return;
    const p = Math.min(PARTIAL_CAP, Math.max(0, fraction));
    if (p > it.partial) {
      it.partial = p;
      this.lastActivity = now;
    }
  }
  /** Any sign of life from the network (bytes arriving) without a measurable fraction. */
  noteActivity(now) {
    this.lastActivity = now;
  }
  /** A load of `id` ended. Failure counts only once no other load of it is still running. */
  end(id, ok, now) {
    const left = Math.max(0, (this.inflight.get(id) ?? 1) - 1);
    this.inflight.set(id, left);
    const it = this.items.get(id);
    if (!it) return;
    this.lastActivity = now;
    if (ok) it.state = "loaded";
    else if (left === 0 && it.state === "pending") it.state = "failed";
  }
  settled(id) {
    const it = this.items.get(id);
    return !it || it.state !== "pending";
  }
  allSettled() {
    return [...this.items.values()].every((i) => i.state !== "pending");
  }
  /** Seconds since any file last made progress. */
  idleSeconds(now) {
    return Math.max(0, now - this.lastActivity);
  }
  /** 0..1 share of all bytes loaded; never goes backwards. */
  progress() {
    const items = [...this.items.values()];
    const total = items.reduce((s, i) => s + i.bytes, 0);
    const done = items.reduce((s, i) => s + i.bytes * (i.state === "pending" ? i.partial : 1), 0);
    const p = total > 0 ? done / total : 1;
    this.shown = Math.max(this.shown, Math.min(1, p));
    return this.shown;
  }
  totalBytes() {
    return [...this.items.values()].reduce((s, i) => s + i.bytes, 0);
  }
  snapshot() {
    const items = [...this.items.values()];
    return {
      progress: Math.round(this.progress() * 1e3) / 1e3,
      files: items.length,
      loaded: items.filter((i) => i.state === "loaded").length,
      failed: items.filter((i) => i.state === "failed").map((i) => i.id),
      pending: items.filter((i) => i.state === "pending").map((i) => i.id),
      retried: items.filter((i) => i.attempts > 1).map((i) => i.id + " x" + i.attempts)
    };
  }
};
function loadingDone(allSettled, idleSeconds) {
  return allSettled || idleSeconds >= STALL_SECONDS;
}
var MIN_LOADING_SECONDS = 2.5;
var BAR_FILL_SECONDS = 0.3;
var BAR_HOLD_SECONDS = 0.25;
var BAR_FADE_SECONDS = 0.3;
var BLACK_PAUSE_SECONDS = 0.2;
var ROOM_FADE_SECONDS = 0.8;
function preloadFinish(elapsed, loadedAt) {
  const state = {
    step: "loading",
    fillToFull: 0,
    barAlpha: 1,
    blackAlpha: 1,
    showRoom: false,
    tapAllowed: false
  };
  if (loadedAt === null) return state;
  let t = elapsed - Math.max(loadedAt, MIN_LOADING_SECONDS);
  if (t < 0) return state;
  if (t < BAR_FILL_SECONDS) return { ...state, step: "filling", fillToFull: smoothstep(t / BAR_FILL_SECONDS) };
  state.fillToFull = 1;
  t -= BAR_FILL_SECONDS;
  if (t < BAR_HOLD_SECONDS) return { ...state, step: "full" };
  t -= BAR_HOLD_SECONDS;
  if (t < BAR_FADE_SECONDS) return { ...state, step: "fadingOut", barAlpha: 1 - smoothstep(t / BAR_FADE_SECONDS) };
  state.barAlpha = 0;
  t -= BAR_FADE_SECONDS;
  if (t < BLACK_PAUSE_SECONDS) return { ...state, step: "black" };
  t -= BLACK_PAUSE_SECONDS;
  state.showRoom = true;
  state.tapAllowed = true;
  if (t < ROOM_FADE_SECONDS) return { ...state, step: "revealing", blackAlpha: 1 - smoothstep(t / ROOM_FADE_SECONDS) };
  return { ...state, step: "ready", blackAlpha: 0 };
}
function smoothstep(p) {
  const x = Math.max(0, Math.min(1, p));
  return x * x * (3 - 2 * x);
}
async function withRetry(attempt, opts = {}) {
  const attempts = opts.attempts ?? LOAD_ATTEMPTS;
  const delay = opts.delayMs ?? ((n) => 400 * n);
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  for (let n = 1; n <= attempts; n++) {
    if (opts.cancelled?.()) return null;
    opts.onAttempt?.(n);
    try {
      const out = await attempt(n);
      if (out !== null && out !== void 0) return out;
    } catch {
    }
    if (n < attempts) await sleep(delay(n));
  }
  return null;
}
var LineBag = class {
  constructor(lines, rng = Math.random) {
    __publicField(this, "lines", lines);
    __publicField(this, "rng", rng);
    __publicField(this, "bag", []);
    __publicField(this, "last", -1);
  }
  next() {
    if (this.lines.length === 0) return "";
    if (this.bag.length === 0) this.refill();
    const i = this.bag.pop();
    this.last = i;
    return this.lines[i];
  }
  refill() {
    const order = this.lines.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order.length > 1 && order[order.length - 1] === this.last) {
      ;
      [order[0], order[order.length - 1]] = [order[order.length - 1], order[0]];
    }
    this.bag = order;
  }
};

export {
  STALL_SECONDS,
  LOAD_ATTEMPTS,
  PRELOAD_LINES,
  PreloadTracker,
  loadingDone,
  MIN_LOADING_SECONDS,
  BAR_FILL_SECONDS,
  BAR_HOLD_SECONDS,
  BAR_FADE_SECONDS,
  BLACK_PAUSE_SECONDS,
  ROOM_FADE_SECONDS,
  preloadFinish,
  withRetry,
  LineBag
};
