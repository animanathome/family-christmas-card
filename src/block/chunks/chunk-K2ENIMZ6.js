import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/beat-clock.ts
var LOCAL_BPM = 110;
var BEATS_PER_BAR = 3;
var LocalBeatClock = class {
  constructor(events) {
    __publicField(this, "events", events);
    __publicField(this, "elapsed", 0);
    __publicField(this, "beatIndex", -1);
    __publicField(this, "running", false);
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.elapsed = 0;
    this.beatIndex = -1;
  }
  update(dt) {
    if (!this.running) return;
    this.elapsed += dt;
    const period = 60 / LOCAL_BPM;
    const due = Math.floor(this.elapsed / period);
    while (this.beatIndex < due) {
      this.beatIndex++;
      this.events.localBeat(this.beatIndex);
    }
  }
};

export {
  LOCAL_BPM,
  BEATS_PER_BAR,
  LocalBeatClock
};
