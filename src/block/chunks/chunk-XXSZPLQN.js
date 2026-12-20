import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/src/audio/song-clock.ts
var SongClock = class {
  constructor() {
    __publicField(this, "paused", false);
    __publicField(this, "held", null);
    __publicField(this, "floor", null);
  }
  isPaused() {
    return this.paused;
  }
  /** Freeze at `raw` (the audible time right now). */
  pause(raw) {
    if (this.paused) return;
    const now = this.read(raw);
    this.paused = true;
    this.held = now;
    this.floor = null;
  }
  /** Unfreeze. Call once the audio clock is actually running again. */
  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.floor = this.held;
    this.held = null;
  }
  read(raw) {
    if (this.paused) {
      if (this.held === null) this.held = raw;
      return this.held;
    }
    if (raw === null) return null;
    if (this.floor !== null) {
      if (raw >= this.floor) this.floor = null;
      else return this.floor;
    }
    return raw;
  }
  reset() {
    this.paused = false;
    this.held = null;
    this.floor = null;
  }
};

export {
  SongClock
};
