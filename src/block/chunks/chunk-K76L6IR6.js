// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/clip-sync.ts
function wrapTime(t, period) {
  return (t % period + period) % period;
}
function loopDrift(current, target, period) {
  const d = wrapTime(current - target, period);
  return d > period / 2 ? d - period : d;
}
function idleStartTime(offset, duration) {
  return Number.isFinite(duration) && duration > 0 ? wrapTime(offset, duration) : 0;
}
var SING_SEEK_DRIFT = 0.35;
var SING_MIN_SEEK_GAP = 1.5;
var SING_RATE_ENTER = 0.08;
var SING_RATE_EXIT = 0.02;
var SING_RATE_HOLD = 1;
var SING_RATE_NUDGE = 0.1;
function singSyncStep(o) {
  if (!o.clockAdvancing) return { seek: null, rate: 1 };
  const drift = loopDrift(o.current, o.target, o.period);
  if (Math.abs(drift) > SING_SEEK_DRIFT && o.sinceLastSeek >= SING_MIN_SEEK_GAP) {
    return { seek: wrapTime(o.target + o.seekLead, o.period), rate: 1 };
  }
  const nudging = Math.abs(o.currentRate - 1) > 1e-3;
  if (nudging) {
    const fixingAhead = o.currentRate < 1;
    const done = Math.abs(drift) <= SING_RATE_EXIT || (fixingAhead ? drift < 0 : drift > 0);
    return { seek: null, rate: done ? 1 : o.currentRate };
  }
  if (Math.abs(drift) <= SING_RATE_ENTER || o.sinceRateChange < SING_RATE_HOLD) return { seek: null, rate: 1 };
  return { seek: null, rate: drift > 0 ? 1 - SING_RATE_NUDGE : 1 + SING_RATE_NUDGE };
}
var CLIP_FALLBACK_AFTER = 1;
function clipFallbackStep(brokenFor, healthy, dt) {
  const next = healthy ? 0 : brokenFor + dt;
  return { brokenFor: next, fallback: next > CLIP_FALLBACK_AFTER };
}
function needsResync(current, target, period, tolerance) {
  return Math.abs(loopDrift(current, target, period)) > tolerance;
}

export {
  wrapTime,
  loopDrift,
  idleStartTime,
  SING_SEEK_DRIFT,
  SING_MIN_SEEK_GAP,
  SING_RATE_ENTER,
  SING_RATE_EXIT,
  SING_RATE_HOLD,
  SING_RATE_NUDGE,
  singSyncStep,
  CLIP_FALLBACK_AFTER,
  clipFallbackStep,
  needsResync
};
