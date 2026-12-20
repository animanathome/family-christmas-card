import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/src/audio/festive-meter.ts
var METER_MIN_SINGERS = 3;
var METER_FILL_SECONDS = 8;
var METER_DRAIN_SECONDS = 30;
var METER_REARM_BELOW = 0.9;
var FestiveMeter = class {
  constructor() {
    __publicField(this, "value", 0);
    __publicField(this, "armed", true);
  }
  get() {
    return this.value;
  }
  reset() {
    this.value = 0;
    this.armed = true;
  }
  /** Advance by dt seconds. Returns true on the step the meter becomes full. */
  step(dtSeconds, singersOn) {
    if (!(dtSeconds > 0)) return false;
    if (singersOn >= METER_MIN_SINGERS) {
      this.value = Math.min(1, this.value + dtSeconds / METER_FILL_SECONDS);
    } else {
      this.value = Math.max(0, this.value - dtSeconds / METER_DRAIN_SECONDS);
    }
    if (!this.armed && this.value < METER_REARM_BELOW) this.armed = true;
    if (this.armed && this.value >= 1) {
      this.armed = false;
      return true;
    }
    return false;
  }
};

export {
  METER_MIN_SINGERS,
  METER_FILL_SECONDS,
  METER_DRAIN_SECONDS,
  METER_REARM_BELOW,
  FestiveMeter
};
