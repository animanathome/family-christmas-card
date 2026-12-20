// ../tmp/vc-bundle-structured-FdDpPB/src/audio/tap-voices.ts
var PENTATONIC_PCS = [7, 9, 11, 2, 4];
var PENTATONIC_MIDI = (() => {
  const out = [];
  for (let m = 74; m <= 100; m++) if (PENTATONIC_PCS.includes(m % 12)) out.push(m);
  return out;
})();
function midiHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}
function baubleMidi(index, count) {
  const n = PENTATONIC_MIDI.length;
  const t = count <= 1 ? 0 : index / (count - 1);
  return PENTATONIC_MIDI[Math.max(0, Math.min(n - 1, Math.round((1 - t) * (n - 1))))];
}
function partial(ctx, out, when, hz, peak, decay, attack = 3e-3) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = hz;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(peak, when + attack);
  g.gain.exponentialRampToValueAtTime(1e-4, when + attack + decay);
  osc.connect(g).connect(out);
  osc.start(when);
  osc.stop(when + attack + decay + 0.05);
  osc.onended = () => g.disconnect();
  return osc;
}
function baubleVoice(index, count) {
  return (ctx, out, when) => {
    const hz = midiHz(baubleMidi(index, count));
    return [
      partial(ctx, out, when, hz, 0.3, 1.1, 2e-3),
      // Shimmer: a twin a few cents up beats against the fundamental.
      partial(ctx, out, when, hz * 1.0045, 0.14, 0.9, 2e-3),
      partial(ctx, out, when, hz * 2, 0.08, 0.45, 2e-3),
      partial(ctx, out, when, hz * 3.98, 0.04, 0.22, 1e-3),
      // Echo tail.
      partial(ctx, out, when + 0.12, hz * 2, 0.035, 0.6, 0.01)
    ];
  };
}

export {
  baubleMidi,
  baubleVoice
};
