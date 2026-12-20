/**
 * Procedural one-shot voice for tapping baubles painted into the scene (no audio asset).
 * Window panes and presents use recorded samples instead (tap-samples.ts / SongEngine.playTapSample).
 * A voice builds its nodes into `out` (the SongEngine's compressor → master, so the mute button
 * applies) starting at `when`, and returns the sources it started so the engine can clean up.
 */
export type SynthVoice = (ctx: BaseAudioContext, out: AudioNode, when: number) => AudioScheduledSourceNode[]

/** G major pentatonic (the song is in G), D5 … E7, low to high. */
const PENTATONIC_PCS = [7, 9, 11, 2, 4]
const PENTATONIC_MIDI: readonly number[] = (() => {
  const out: number[] = []
  for (let m = 74; m <= 100; m++) if (PENTATONIC_PCS.includes(m % 12)) out.push(m)
  return out
})()

function midiHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12)
}

/** Baubles are numbered top first: the top of the tree rings highest. */
export function baubleMidi(index: number, count: number): number {
  const n = PENTATONIC_MIDI.length
  const t = count <= 1 ? 0 : index / (count - 1)
  return PENTATONIC_MIDI[Math.max(0, Math.min(n - 1, Math.round((1 - t) * (n - 1))))]
}

/** A decaying sine partial. */
function partial(
  ctx: BaseAudioContext,
  out: AudioNode,
  when: number,
  hz: number,
  peak: number,
  decay: number,
  attack = 0.003
): AudioScheduledSourceNode {
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = hz
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(peak, when + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay)
  osc.connect(g).connect(out)
  osc.start(when)
  osc.stop(when + attack + decay + 0.05)
  osc.onended = () => g.disconnect()
  return osc
}

/** Bright glass "ting" with a short shimmer (two beating partials), pitched on the pentatonic. */
export function baubleVoice(index: number, count: number): SynthVoice {
  return (ctx, out, when) => {
    const hz = midiHz(baubleMidi(index, count))
    return [
      partial(ctx, out, when, hz, 0.3, 1.1, 0.002),
      // Shimmer: a twin a few cents up beats against the fundamental.
      partial(ctx, out, when, hz * 1.0045, 0.14, 0.9, 0.002),
      partial(ctx, out, when, hz * 2.0, 0.08, 0.45, 0.002),
      partial(ctx, out, when, hz * 3.98, 0.04, 0.22, 0.001),
      // Echo tail.
      partial(ctx, out, when + 0.12, hz * 2.0, 0.035, 0.6, 0.01),
    ]
  }
}
