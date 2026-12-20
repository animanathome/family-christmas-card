// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/music-rules.ts
var ORNAMENT_TO_SONG = {
  ornTrumpet: "trumpet",
  ornHorn: "horn",
  ornViolin: "violin",
  ornDrum: "drum",
  ornXylophone: "xylophone"
};
var HOWL_EVERY_N_TAPS = 4;
var HOWL_MIN_SINGERS = 3;
function dogTapIsHowl(tapNumber, singersOn) {
  return tapNumber > 0 && tapNumber % HOWL_EVERY_N_TAPS === 0 || singersOn >= HOWL_MIN_SINGERS;
}

export {
  ORNAMENT_TO_SONG,
  HOWL_EVERY_N_TAPS,
  HOWL_MIN_SINGERS,
  dogTapIsHowl
};
