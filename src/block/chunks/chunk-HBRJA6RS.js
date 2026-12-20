// ../tmp/vc-bundle-structured-FdDpPB/src/audio/song-timing.ts
var BPM = 110;
var BEAT_SECONDS = 60 / BPM;
var EIGHTH_SECONDS = BEAT_SECONDS / 2;
var BEATS_PER_BAR = 3;
var LOOP_BEATS = 24;
var LOOP_SECONDS = LOOP_BEATS * BEAT_SECONDS;
var CHORD_TONES = {
  G: [67, 71, 74],
  C: [72, 76, 79],
  A7: [69, 73, 76],
  D: [74, 78, 81],
  B7: [71, 75, 78],
  Em: [76, 79, 83],
  D7: [74, 78, 72]
};
var CHORD_ROOT_PC = {
  G: 7,
  C: 0,
  A7: 9,
  D: 2,
  B7: 11,
  Em: 4,
  D7: 2
};
function repeat(name, n) {
  return Array.from({ length: n }, () => name);
}
var CHORD_PER_BEAT = [
  ...repeat("G", 3),
  ...repeat("C", 3),
  ...repeat("A7", 3),
  ...repeat("D", 3),
  ...repeat("B7", 3),
  ...repeat("Em", 3),
  ...repeat("C", 2),
  ...repeat("D7", 1),
  ...repeat("G", 3)
];
var EPS = 1e-6;
function mod(x, m) {
  return (x % m + m) % m;
}
function beatInLoopAt(songTime) {
  const t = mod(songTime, LOOP_SECONDS);
  return Math.min(LOOP_BEATS - 1, Math.floor(t / BEAT_SECONDS + EPS)) % LOOP_BEATS;
}
function chordAtSongTime(songTime) {
  return CHORD_PER_BEAT[beatInLoopAt(songTime)];
}
function nextGridTime(now, startTime, step, minLead = 0) {
  const earliest = now + minLead;
  const k = Math.ceil((earliest - startTime) / step - EPS);
  return startTime + k * step;
}
function nextBeatTime(now, startTime, minLead = 0) {
  return nextGridTime(now, startTime, BEAT_SECONDS, minLead);
}
function nextEighthTime(now, startTime, minLead = 0) {
  return nextGridTime(now, startTime, EIGHTH_SECONDS, minLead);
}
function absoluteBeatAt(songTime) {
  return Math.floor(songTime / BEAT_SECONDS + EPS);
}
function semitonesToRate(semitones) {
  return Math.pow(2, semitones / 12);
}
function semitonesToNearestChordTone(recordedMidi, chord) {
  let best = Number.POSITIVE_INFINITY;
  for (const tone of CHORD_TONES[chord]) {
    const pc = mod(tone, 12);
    const k = Math.round((recordedMidi - pc) / 12);
    const diff = pc + 12 * k - recordedMidi;
    if (Math.abs(diff) < Math.abs(best)) best = diff;
  }
  return best;
}
function retuneRateToChord(recordedMidi, chord) {
  return semitonesToRate(semitonesToNearestChordTone(recordedMidi, chord));
}
var HOWL_RECORDED_PC = 7;
function howlShiftSemitones(chord) {
  const d = mod(CHORD_ROOT_PC[chord] - HOWL_RECORDED_PC, 12);
  return d > 6 ? d - 12 : d;
}
function howlRate(chord) {
  return semitonesToRate(howlShiftSemitones(chord));
}

export {
  BPM,
  BEAT_SECONDS,
  EIGHTH_SECONDS,
  BEATS_PER_BAR,
  LOOP_BEATS,
  LOOP_SECONDS,
  CHORD_TONES,
  CHORD_ROOT_PC,
  CHORD_PER_BEAT,
  beatInLoopAt,
  chordAtSongTime,
  nextGridTime,
  nextBeatTime,
  nextEighthTime,
  absoluteBeatAt,
  semitonesToRate,
  semitonesToNearestChordTone,
  retuneRateToChord,
  HOWL_RECORDED_PC,
  howlShiftSemitones,
  howlRate
};
