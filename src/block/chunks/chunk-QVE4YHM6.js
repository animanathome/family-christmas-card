// ../tmp/vc-bundle-structured-FdDpPB/src/audio/tap-samples.ts
var TAP_SAMPLE_KEYS = {
  pane: ["tapGlass1", "tapGlass2", "tapGlass3"],
  present: ["tapPresent1", "tapPresent2", "tapPresent3"]
};
var TAP_PITCH_JITTER = 0.04;
function pickAvoidingLast(options, last, rand = Math.random) {
  if (options.length === 0) return null;
  const pool = options.length > 1 && last !== null ? options.filter((o) => o !== last) : options;
  const list = pool.length > 0 ? pool : options;
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}
function jitteredRate(rand = Math.random) {
  return 1 + (rand() * 2 - 1) * TAP_PITCH_JITTER;
}

export {
  TAP_SAMPLE_KEYS,
  TAP_PITCH_JITTER,
  pickAvoidingLast,
  jitteredRate
};
