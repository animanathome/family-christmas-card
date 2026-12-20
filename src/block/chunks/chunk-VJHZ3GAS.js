// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/moka-clip-timing.ts
var CLIP_SOUND_AT = 0.3;
var ONE_SHOT_TAIL = 0.4;
var SILENT_BARK_SECONDS = 0.6;
function oneShotClipTime(sinceSound, rate) {
  return Math.max(0, CLIP_SOUND_AT + sinceSound * rate);
}
function oneShotDone(sinceSound, soundDuration) {
  return sinceSound >= soundDuration + ONE_SHOT_TAIL;
}

export {
  CLIP_SOUND_AT,
  ONE_SHOT_TAIL,
  SILENT_BARK_SECONDS,
  oneShotClipTime,
  oneShotDone
};
