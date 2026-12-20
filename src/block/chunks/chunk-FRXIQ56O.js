import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/card-events.ts
var SINGER_IDS = ["manu", "ambre", "lani", "marlo"];
var ORNAMENT_IDS = [
  "ornTrumpet",
  "ornHorn",
  "ornViolin",
  "ornDrum",
  "ornXylophone"
];
var CardEvents = class {
  constructor() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    __publicField(this, "listeners", /* @__PURE__ */ new Map());
    __publicField(this, "beatListeners", /* @__PURE__ */ new Set());
    __publicField(this, "lastExternalBeatMs", -Infinity);
    __publicField(this, "pausedAtMs", null);
  }
  /** Subscribe to a scene event. Returns an unsubscribe function. */
  on(event, cb) {
    let set = this.listeners.get(event);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      this.listeners.set(event, set);
    }
    const s = set;
    s.add(cb);
    return () => {
      s.delete(cb);
    };
  }
  /** Scene side: fire an event to every subscriber (errors in one listener never block the rest). */
  emit(event, ...args) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const cb of [...set]) {
      try {
        cb(...args);
      } catch (err) {
        console.warn('[CardEvents] listener for "' + event + '" threw', err);
      }
    }
  }
  /** Music engine side: call on every beat of the real song (beat 0 = first downbeat). */
  onBeat(beatIndex) {
    this.lastExternalBeatMs = nowMs();
    this.dispatchBeat(beatIndex, "external");
  }
  /** True while the music engine is driving the beat. */
  hasExternalClock() {
    return (this.pausedAtMs ?? nowMs()) - this.lastExternalBeatMs < EXTERNAL_CLOCK_TIMEOUT_MS;
  }
  /** Pause: wall-clock time spent paused does not count towards the external-clock timeout. */
  pauseClock() {
    if (this.pausedAtMs === null) this.pausedAtMs = nowMs();
  }
  resumeClock() {
    if (this.pausedAtMs === null) return;
    this.lastExternalBeatMs += nowMs() - this.pausedAtMs;
    this.pausedAtMs = null;
  }
  /** Scene side: listen to beats from whichever clock is active. */
  subscribeBeat(cb) {
    this.beatListeners.add(cb);
    return () => this.beatListeners.delete(cb);
  }
  /** Scene side: local fallback clock tick (ignored while the external clock is live). */
  localBeat(beatIndex) {
    if (this.hasExternalClock()) return;
    this.dispatchBeat(beatIndex, "local");
  }
  dispatchBeat(beatIndex, source) {
    for (const cb of [...this.beatListeners]) cb(beatIndex, source);
  }
};
var EXTERNAL_CLOCK_TIMEOUT_MS = 2e3;
function nowMs() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}
var cardEvents = new CardEvents();

export {
  SINGER_IDS,
  ORNAMENT_IDS,
  CardEvents,
  cardEvents
};
