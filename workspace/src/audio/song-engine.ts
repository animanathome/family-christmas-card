/**
 * Music engine for the Christmas card: one AudioContext, everything scheduled on the audio clock.
 *
 * Usage (from the Block):
 *   const song = new SongEngine()
 *   // inside a pointer/touch handler:
 *   song.unlock()
 *   await song.start(urlsByKey, (p) => showProgress(p))
 *   song.onBeat((beat) => bob(beat))
 *   song.setSinger('manu', true)
 *   song.playOrnament('trumpet')
 */
import { useAudioSessionPlayback } from './audio-unlock'
import { FestiveMeter } from './festive-meter'
import { SongClock } from './song-clock'
import {
  TAP_SAMPLE_KEYS,
  jitteredRate,
  pickAvoidingLast,
  type TapSampleKey,
  type TapSampleKind,
} from './tap-samples'
import type { SynthVoice } from './tap-voices'
import {
  BEAT_SECONDS,
  LOOP_BEATS,
  LOOP_SECONDS,
  absoluteBeatAt,
  chordAtSongTime,
  howlRate,
  nextBeatTime,
  nextEighthTime,
  retuneRateToChord,
  type ChordName,
} from './song-timing'

export type SingerId = 'manu' | 'ambre' | 'lani' | 'marlo'
export type OrnamentId = 'drum' | 'xylophone' | 'trumpet' | 'horn' | 'violin'

export type SongAudioKey =
  | 'backing'
  | 'stemManu'
  | 'stemAmbre'
  | 'stemLani'
  | 'stemMarlo'
  | 'mokaBark1'
  | 'mokaBark2'
  | 'mokaHowl'
  | 'ornDrum'
  | 'ornHorn'
  | 'ornTrumpet'
  | 'ornViolin'
  | 'ornXylophone'
  | TapSampleKey

export type SongAudioUrls = Partial<Record<SongAudioKey, string>>

export const SONG_AUDIO_KEYS: readonly SongAudioKey[] = [
  'backing',
  'stemManu',
  'stemAmbre',
  'stemLani',
  'stemMarlo',
  'mokaBark1',
  'mokaBark2',
  'mokaHowl',
  'ornDrum',
  'ornHorn',
  'ornTrumpet',
  'ornViolin',
  'ornXylophone',
  ...TAP_SAMPLE_KEYS.pane,
  ...TAP_SAMPLE_KEYS.present,
]

export const SINGERS: readonly SingerId[] = ['manu', 'ambre', 'lani', 'marlo']

const BACKING_GAIN = 0.75
const SINGER_GAIN: Record<SingerId, number> = { manu: 0.8, ambre: 0.7, lani: 0.6, marlo: 0.65 }
const SINGER_KEY: Record<SingerId, SongAudioKey> = {
  manu: 'stemManu',
  ambre: 'stemAmbre',
  lani: 'stemLani',
  marlo: 'stemMarlo',
}
const SINGER_RAMP_SECONDS = 0.05

const ORNAMENT_GAIN = 0.55
/** Recorded pitch (MIDI) per ornament; null = no retune. */
const ORNAMENT_PITCH: Record<OrnamentId, number | null> = {
  drum: null,
  xylophone: 84.09,
  trumpet: 71.99,
  horn: 60.09,
  violin: 59.59,
}
const ORNAMENT_KEY: Record<OrnamentId, SongAudioKey> = {
  drum: 'ornDrum',
  xylophone: 'ornXylophone',
  trumpet: 'ornTrumpet',
  horn: 'ornHorn',
  violin: 'ornViolin',
}

/** Procedural tap voices (baubles). */
const VOICE_GAIN = 0.9
/** Recorded tap sounds (window panes, presents). */
const TAP_SAMPLE_GAIN = 0.8

const BARK_GAIN = 0.8
const HOWL_GAIN = 0.7

const MASTER_GAIN = 0.9
const MUTE_RAMP_SECONDS = 0.08
const COMPRESSOR = { threshold: -8, ratio: 12, attack: 0.003, release: 0.15, knee: 6 }

/** Loops start this far ahead of "now" once decoding is done. */
const START_LEAD_SECONDS = 0.15
/** Minimum scheduling lead for one-shots / gain changes. */
const SCHEDULE_LEAD_SECONDS = 0.01

export type BeatCallback = (beatInLoop: number, absoluteBeat: number) => void
/**
 * `when` is AudioContext time; `songTime` is the same instant on the getAudibleSongTime() clock;
 * `duration` is how long the sound is heard (buffer length / playbackRate), seconds.
 */
export type ScheduledHit = {
  when: number
  songTime: number
  duration: number
  chord: ChordName
  playbackRate: number
} | null

type AudioContextCtor = typeof AudioContext

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

export class SongEngine {
  private ctx: AudioContext | null = null
  private compressor: DynamicsCompressorNode | null = null
  private master: GainNode | null = null
  private buffers = new Map<SongAudioKey, AudioBuffer>()
  private loopSources: AudioBufferSourceNode[] = []
  private oneShots = new Set<AudioBufferSourceNode>()
  private voiceSources = new Set<AudioScheduledSourceNode>()
  private stemGains = new Map<SingerId, GainNode>()
  private backingGain: GainNode | null = null
  private singing = new Set<SingerId>()
  private lastTapSample = new Map<TapSampleKind, TapSampleKey>()

  private startTime = 0
  private running = false
  private starting: Promise<void> | null = null
  private muted = false
  private disposed = false
  private paused = false
  private clock = new SongClock()
  private gestureResumes = 0
  private trustedGestures = 0
  private untrustedGestures = 0
  private lastResume: string | null = null
  private audioSession: string | null = null

  private beatCallbacks = new Set<BeatCallback>()
  private meterFullCallbacks = new Set<() => void>()
  private meter = new FestiveMeter()
  private lastBeat = Number.NEGATIVE_INFINITY
  private lastTickAudible: number | null = null
  private rafId: number | null = null
  private intervalId: ReturnType<typeof setInterval> | null = null

  // ---------------------------------------------------------------- lifecycle

  /** Create / resume the AudioContext. Call synchronously inside a user gesture. */
  unlock(): Promise<void> {
    if (this.disposed) return Promise.resolve()
    const ctx = this.ensureContext()
    if (!ctx) return Promise.resolve()
    this.playSilentBlip(ctx)
    if (ctx.state !== 'running' && !this.paused) return ctx.resume().catch(() => undefined)
    return Promise.resolve()
  }

  /**
   * Called on every real gesture (touchend / click / …, see audio-unlock.ts). Safari may refuse the
   * first resume (made from pointerup) and iOS can interrupt a running context later, so keep trying
   * until it runs. Does nothing before the context exists, while paused, or when already running.
   */
  resumeOnGesture(trusted = true): void {
    if (this.disposed || this.paused) return
    if (trusted) this.trustedGestures++
    else this.untrustedGestures++
    // The first real gesture also creates the context, so it is made inside a touch even if the
    // lights-on event (Babylon pointerup) fires outside one.
    const ctx = this.ctx ?? this.ensureContext()
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return
    this.gestureResumes++
    this.playSilentBlip(ctx)
    ctx.resume().then(
      () => {
        this.lastResume = 'ok:' + ctx.state
      },
      (err: unknown) => {
        this.lastResume = 'rejected:' + String(err)
      },
    )
  }

  /** iOS: a silent one-sample buffer played inside the gesture fully unlocks output. */
  private playSilentBlip(ctx: AudioContext): void {
    try {
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate)
      const src = ctx.createBufferSource()
      src.buffer = silent
      src.connect(ctx.destination)
      src.start(0)
    } catch {
      /* ignore */
    }
  }

  /**
   * Freeze everything: suspend the AudioContext (backing, stems, ornaments, Moka all stop where
   * they are), hold getAudibleSongTime(), and stop the beat/meter ticker.
   */
  pause(): void {
    if (this.paused || this.disposed) return
    this.clock.pause(this.rawAudibleSongTime())
    this.paused = true
    this.stopTicker()
    const ctx = this.ctx
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => undefined)
  }

  /** Resume from the same loop position; the song clock unfreezes once audio is running again. */
  resume(): void {
    if (!this.paused || this.disposed) return
    this.paused = false
    const ctx = this.ctx
    const resumed = ctx && ctx.state !== 'running' ? ctx.resume() : Promise.resolve()
    resumed
      .catch(() => undefined)
      .then(() => {
        if (this.paused || this.disposed) return
        this.clock.resume()
        if (this.running) this.startTicker()
      })
  }

  isPaused(): boolean {
    return this.paused
  }

  /** AudioContext state and raw clock, for the inspect snapshot (does the clock stop when suspended?). */
  contextSnapshot(): Record<string, unknown> | null {
    const ctx = this.ctx
    return ctx
      ? {
          state: ctx.state,
          time: Math.round(ctx.currentTime * 1000) / 1000,
          gestureResumes: this.gestureResumes,
          trustedGestures: this.trustedGestures,
          untrustedGestures: this.untrustedGestures,
          lastResume: this.lastResume,
          session: this.audioSession,
        }
      : null
  }

  /**
   * Fetch + decode every URL (onProgress 0..1), then start all loops together ~150 ms ahead.
   * Missing or failing sounds are skipped with a warning; the clock still runs.
   */
  start(urls: SongAudioUrls, onProgress?: (progress: number) => void): Promise<void> {
    if (this.running) return Promise.resolve()
    if (this.starting) return this.starting
    this.starting = this.doStart(urls, onProgress).finally(() => {
      this.starting = null
    })
    return this.starting
  }

  private async doStart(urls: SongAudioUrls, onProgress?: (progress: number) => void): Promise<void> {
    const ctx = this.ensureContext()
    if (!ctx) throw new Error('[SongEngine] Web Audio is not available')
    if (ctx.state === 'suspended' && !this.paused) await ctx.resume().catch(() => undefined)

    const keys = SONG_AUDIO_KEYS.filter((k) => !!urls[k] && !this.buffers.has(k))
    for (const k of SONG_AUDIO_KEYS) {
      if (!urls[k] && !this.buffers.has(k)) console.warn(`[SongEngine] no URL for "${k}"`)
    }
    let done = 0
    const total = keys.length
    onProgress?.(total === 0 ? 1 : 0)
    await Promise.all(
      keys.map(async (key) => {
        try {
          const buffer = await this.loadBuffer(ctx, urls[key] as string)
          if (!this.disposed) this.buffers.set(key, buffer)
        } catch (err) {
          console.warn(`[SongEngine] failed to load "${key}"`, err)
        } finally {
          done++
          onProgress?.(done / total)
        }
      }),
    )
    if (this.disposed) return
    this.startLoops(ctx.currentTime + START_LEAD_SECONDS)
  }

  /**
   * Preloader path: start the loops now with whatever is decoded (the backing, normally). Sounds
   * that arrive later through addBuffer() join in step with the song.
   */
  startNow(): void {
    if (this.running || this.disposed) return
    const ctx = this.ensureContext()
    if (!ctx) return
    this.startLoops(ctx.currentTime + START_LEAD_SECONDS)
  }

  /** Hand over a buffer decoded elsewhere (preloader). A late loop joins at the song's position. */
  addBuffer(key: SongAudioKey, buffer: AudioBuffer): void {
    if (this.disposed || this.buffers.has(key)) return
    this.buffers.set(key, buffer)
    if (this.running) this.joinLateLoop(key, buffer)
  }

  hasBuffer(key: SongAudioKey): boolean {
    return this.buffers.has(key)
  }

  private joinLateLoop(key: SongAudioKey, buffer: AudioBuffer): void {
    const ctx = this.ctx
    if (!ctx) return
    const singer = SINGERS.find((id) => SINGER_KEY[id] === key)
    const gain = key === 'backing' ? this.backingGain : singer ? this.stemGains.get(singer) : undefined
    if (!gain) return
    const loopEnd = Math.min(LOOP_SECONDS, buffer.duration)
    const when = Math.max(this.startTime, ctx.currentTime + START_LEAD_SECONDS)
    const offset = (((when - this.startTime) % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    src.loopStart = 0
    src.loopEnd = loopEnd
    src.connect(gain)
    src.start(when, Math.min(offset, Math.max(0, loopEnd - 0.001)))
    this.loopSources.push(src)
  }

  /** Stop all sound and the beat clock. start() can be called again. */
  stop(): void {
    this.stopTicker()
    for (const src of this.loopSources) this.safeStop(src)
    for (const src of this.oneShots) this.safeStop(src)
    for (const src of this.voiceSources) this.safeStop(src)
    this.voiceSources.clear()
    this.loopSources = []
    this.oneShots.clear()
    for (const g of this.stemGains.values()) g.disconnect()
    this.stemGains.clear()
    this.backingGain?.disconnect()
    this.backingGain = null
    this.singing.clear()
    this.running = false
    this.lastBeat = Number.NEGATIVE_INFINITY
    this.lastTickAudible = null
    this.clock.reset()
    if (this.paused) this.clock.pause(null)
  }

  dispose(): void {
    if (this.disposed) return
    this.stop()
    this.disposed = true
    this.beatCallbacks.clear()
    this.meterFullCallbacks.clear()
    this.buffers.clear()
    this.master?.disconnect()
    this.compressor?.disconnect()
    this.master = null
    this.compressor = null
    const ctx = this.ctx
    this.ctx = null
    ctx?.close().catch(() => undefined)
  }

  isRunning(): boolean {
    return this.running
  }

  /** How many sounds decoded successfully (of SONG_AUDIO_KEYS). */
  loadedCount(): number {
    return this.buffers.size
  }

  // ---------------------------------------------------------------- singers

  /** Fade a singer's stem in/out over ~50 ms, starting on the next beat. */
  setSinger(id: SingerId, on: boolean): void {
    if (on) this.singing.add(id)
    else this.singing.delete(id)
    const ctx = this.ctx
    const gain = this.stemGains.get(id)
    if (!ctx || !gain || !this.running) return
    const now = ctx.currentTime
    const when = Math.max(this.startTime, nextBeatTime(now, this.startTime, SCHEDULE_LEAD_SECONDS))
    const param = gain.gain
    const current = param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(current, now)
    param.setValueAtTime(current, when)
    param.linearRampToValueAtTime(on ? SINGER_GAIN[id] : 0, when + SINGER_RAMP_SECONDS)
  }

  isSinging(id: SingerId): boolean {
    return this.singing.has(id)
  }

  singerCount(): number {
    return this.singing.size
  }

  // ---------------------------------------------------------------- one-shots

  /** Play an ornament on the next eighth, retuned to the chord it lands on. */
  playOrnament(id: OrnamentId): ScheduledHit {
    const pitch = ORNAMENT_PITCH[id]
    return this.scheduleOneShot(ORNAMENT_KEY[id], ORNAMENT_GAIN, (chord) =>
      pitch === null ? 1 : retuneRateToChord(pitch, chord),
    )
  }

  /** Moka barks (random of two) on the next eighth. */
  mokaBark(): ScheduledHit {
    const key: SongAudioKey = Math.random() < 0.5 ? 'mokaBark1' : 'mokaBark2'
    const fallback: SongAudioKey = key === 'mokaBark1' ? 'mokaBark2' : 'mokaBark1'
    return this.scheduleOneShot(this.buffers.has(key) ? key : fallback, BARK_GAIN, () => 1)
  }

  /** Moka howls on the next eighth, retuned from G to the root of the chord. */
  mokaHowl(): ScheduledHit {
    return this.scheduleOneShot('mokaHowl', HOWL_GAIN, (chord) => howlRate(chord))
  }

  /**
   * Play a procedural voice (tap-voices.ts) through the same compressor → master path as the
   * ornaments, so mute applies. `quantize` lands it on the next eighth like an ornament once the
   * song runs; otherwise (or before the song has loaded) it plays right away. Needs the unlocked
   * AudioContext (after lights-on); silent while paused.
   */
  playVoice(voice: SynthVoice, quantize: boolean): { when: number } | null {
    const ctx = this.ctx
    const out = this.compressor
    if (!ctx || !out || this.paused || this.disposed) return null
    const now = ctx.currentTime
    const when =
      quantize && this.running
        ? Math.max(this.startTime, nextEighthTime(now, this.startTime, SCHEDULE_LEAD_SECONDS))
        : now + SCHEDULE_LEAD_SECONDS
    const gain = ctx.createGain()
    gain.gain.value = VOICE_GAIN
    gain.connect(out)
    const srcs = voice(ctx, gain, when)
    let live = srcs.length
    for (const src of srcs) {
      this.voiceSources.add(src)
      src.addEventListener('ended', () => {
        this.voiceSources.delete(src)
        if (--live <= 0) gain.disconnect()
      })
    }
    if (live === 0) gain.disconnect()
    return { when }
  }

  /**
   * Play a recorded tap sound (window pane / present): a random loaded variant, never the same one
   * twice in a row, with ±4 % pitch. Same compressor → master path as the ornaments (mute applies).
   * Each buffer is usable as soon as it is decoded (start() fetches them with the song), so taps do
   * not wait for the song loops. `quantize` lands it on the next eighth once the song runs.
   */
  playTapSample(kind: TapSampleKind, quantize: boolean): { when: number; key: TapSampleKey; playbackRate: number } | null {
    const ctx = this.ctx
    const out = this.compressor
    if (!ctx || !out || this.paused || this.disposed) return null
    const loaded = TAP_SAMPLE_KEYS[kind].filter((k) => this.buffers.has(k))
    const key = pickAvoidingLast(loaded, this.lastTapSample.get(kind) ?? null)
    const buffer = key ? this.buffers.get(key) : undefined
    if (!key || !buffer) return null
    this.lastTapSample.set(kind, key)
    const now = ctx.currentTime
    const when =
      quantize && this.running
        ? Math.max(this.startTime, nextEighthTime(now, this.startTime, SCHEDULE_LEAD_SECONDS))
        : now + SCHEDULE_LEAD_SECONDS
    const playbackRate = jitteredRate()
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.playbackRate.value = playbackRate
    const gain = ctx.createGain()
    gain.gain.value = TAP_SAMPLE_GAIN
    src.connect(gain).connect(out)
    src.onended = () => {
      this.oneShots.delete(src)
      gain.disconnect()
    }
    this.oneShots.add(src)
    src.start(when)
    return { when, key, playbackRate }
  }

  private scheduleOneShot(
    key: SongAudioKey,
    gainValue: number,
    rateFor: (chord: ChordName) => number,
  ): ScheduledHit {
    const ctx = this.ctx
    const out = this.compressor
    const buffer = this.buffers.get(key)
    if (!ctx || !out || !buffer || !this.running || this.paused) return null
    const when = Math.max(this.startTime, nextEighthTime(ctx.currentTime, this.startTime, SCHEDULE_LEAD_SECONDS))
    const chord = chordAtSongTime(when - this.startTime)
    const playbackRate = rateFor(chord)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.playbackRate.value = playbackRate
    const gain = ctx.createGain()
    gain.gain.value = gainValue
    src.connect(gain).connect(out)
    src.onended = () => {
      this.oneShots.delete(src)
      gain.disconnect()
    }
    this.oneShots.add(src)
    src.start(when)
    return {
      when,
      songTime: when - this.startTime,
      duration: buffer.duration / playbackRate,
      chord,
      playbackRate,
    }
  }

  // ---------------------------------------------------------------- mute

  setMuted(muted: boolean): void {
    this.muted = muted
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const p = this.master.gain
    const now = ctx.currentTime
    p.cancelScheduledValues(now)
    p.setValueAtTime(p.value, now)
    p.linearRampToValueAtTime(muted ? 0 : MASTER_GAIN, now + MUTE_RAMP_SECONDS)
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted)
    return this.muted
  }

  isMuted(): boolean {
    return this.muted
  }

  // ---------------------------------------------------------------- clock / beat / meter

  /**
   * Seconds since the loops started, as currently heard (output latency removed).
   * Held still while paused, so anything driven from it (lip-sync, clips) freezes too.
   */
  getAudibleSongTime(): number | null {
    return this.clock.read(this.rawAudibleSongTime())
  }

  private rawAudibleSongTime(): number | null {
    const ctx = this.ctx
    if (!ctx || !this.running) return null
    const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0)
    return ctx.currentTime - latency - this.startTime
  }

  /** Chord currently heard, or null before start. */
  getCurrentChord(): ChordName | null {
    const t = this.getAudibleSongTime()
    return t === null || t < 0 ? null : chordAtSongTime(t)
  }

  /** Subscribe to beats as heard. Returns an unsubscribe function. */
  onBeat(cb: BeatCallback): () => void {
    this.beatCallbacks.add(cb)
    return () => this.beatCallbacks.delete(cb)
  }

  getMeter(): number {
    return this.meter.get()
  }

  onMeterFull(cb: () => void): () => void {
    this.meterFullCallbacks.add(cb)
    return () => this.meterFullCallbacks.delete(cb)
  }

  resetMeter(): void {
    this.meter.reset()
  }

  // ---------------------------------------------------------------- internals

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctor = audioContextCtor()
    if (!Ctor) return null
    this.audioSession = useAudioSessionPlayback()
    const ctx = new Ctor({ latencyHint: 'interactive' })
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = COMPRESSOR.threshold
    compressor.ratio.value = COMPRESSOR.ratio
    compressor.attack.value = COMPRESSOR.attack
    compressor.release.value = COMPRESSOR.release
    compressor.knee.value = COMPRESSOR.knee
    const master = ctx.createGain()
    master.gain.value = this.muted ? 0 : MASTER_GAIN
    compressor.connect(master).connect(ctx.destination)
    this.ctx = ctx
    this.compressor = compressor
    this.master = master
    return ctx
  }

  private async loadBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer> {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.arrayBuffer()
    // Callback form for older Safari, promise form elsewhere.
    return new Promise<AudioBuffer>((resolve, reject) => {
      const maybe = ctx.decodeAudioData(data, resolve, reject)
      if (maybe && typeof (maybe as Promise<AudioBuffer>).then === 'function') {
        ;(maybe as Promise<AudioBuffer>).then(resolve, reject)
      }
    })
  }

  private startLoops(when: number): void {
    const ctx = this.ctx
    const out = this.compressor
    if (!ctx || !out) return
    this.startTime = when
    this.running = true

    const startLoop = (key: SongAudioKey, gain: GainNode): void => {
      const buffer = this.buffers.get(key)
      if (!buffer) return
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.loop = true
      src.loopStart = 0
      src.loopEnd = Math.min(LOOP_SECONDS, buffer.duration)
      src.connect(gain)
      src.start(when)
      this.loopSources.push(src)
    }

    const backingGain = ctx.createGain()
    backingGain.gain.value = BACKING_GAIN
    backingGain.connect(out)
    this.backingGain = backingGain
    startLoop('backing', backingGain)

    for (const id of SINGERS) {
      const g = ctx.createGain()
      // Singers chosen before start join from the first beat.
      g.gain.value = this.singing.has(id) ? SINGER_GAIN[id] : 0
      g.connect(out)
      this.stemGains.set(id, g)
      startLoop(SINGER_KEY[id], g)
    }

    this.lastBeat = Number.NEGATIVE_INFINITY
    this.lastTickAudible = null
    if (!this.paused) this.startTicker()
  }

  private startTicker(): void {
    this.stopTicker()
    if (typeof requestAnimationFrame === 'function') {
      const loop = (): void => {
        this.tick()
        if (this.running) this.rafId = requestAnimationFrame(loop)
      }
      this.rafId = requestAnimationFrame(loop)
    }
    // Backup ticker so the meter / beats keep going when rAF is throttled.
    this.intervalId = setInterval(() => this.tick(), 50)
  }

  private stopTicker(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.rafId)
    this.rafId = null
    if (this.intervalId !== null) clearInterval(this.intervalId)
    this.intervalId = null
  }

  private tick(): void {
    const audible = this.getAudibleSongTime()
    if (audible === null) return

    // Meter, in audible-clock seconds.
    if (this.lastTickAudible !== null && audible > this.lastTickAudible) {
      const dt = Math.min(0.5, audible - this.lastTickAudible)
      if (this.meter.step(dt, this.singing.size)) {
        for (const cb of [...this.meterFullCallbacks]) this.safeCall(cb)
      }
    }
    this.lastTickAudible = audible

    // Beats: only the latest crossed beat fires (no bursts after a stall).
    if (audible < 0) return
    const beat = absoluteBeatAt(audible)
    if (beat > this.lastBeat) {
      this.lastBeat = beat
      const inLoop = ((beat % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS
      for (const cb of [...this.beatCallbacks]) this.safeCall(() => cb(inLoop, beat))
    }
  }

  private safeCall(fn: () => void): void {
    try {
      fn()
    } catch (err) {
      console.warn('[SongEngine] callback failed', err)
    }
  }

  private safeStop(src: AudioScheduledSourceNode): void {
    try {
      src.stop()
    } catch {
      /* already stopped */
    }
    src.disconnect()
  }
}

export { BEAT_SECONDS, LOOP_SECONDS, LOOP_BEATS }
