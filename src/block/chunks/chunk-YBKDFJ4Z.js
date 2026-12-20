import {
  FestiveMeter
} from "./chunk-XUO7YSLC.js";
import {
  SongClock
} from "./chunk-XXSZPLQN.js";
import {
  TAP_SAMPLE_KEYS,
  jitteredRate,
  pickAvoidingLast
} from "./chunk-QVE4YHM6.js";
import {
  useAudioSessionPlayback
} from "./chunk-ZAUO3TEB.js";
import {
  LOOP_BEATS,
  LOOP_SECONDS,
  absoluteBeatAt,
  chordAtSongTime,
  howlRate,
  nextBeatTime,
  nextEighthTime,
  retuneRateToChord
} from "./chunk-HBRJA6RS.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/src/audio/song-engine.ts
var SONG_AUDIO_KEYS = [
  "backing",
  "stemManu",
  "stemAmbre",
  "stemLani",
  "stemMarlo",
  "mokaBark1",
  "mokaBark2",
  "mokaHowl",
  "ornDrum",
  "ornHorn",
  "ornTrumpet",
  "ornViolin",
  "ornXylophone",
  ...TAP_SAMPLE_KEYS.pane,
  ...TAP_SAMPLE_KEYS.present
];
var SINGERS = ["manu", "ambre", "lani", "marlo"];
var BACKING_GAIN = 0.75;
var SINGER_GAIN = { manu: 0.8, ambre: 0.7, lani: 0.6, marlo: 0.65 };
var SINGER_KEY = {
  manu: "stemManu",
  ambre: "stemAmbre",
  lani: "stemLani",
  marlo: "stemMarlo"
};
var SINGER_RAMP_SECONDS = 0.05;
var ORNAMENT_GAIN = 0.55;
var ORNAMENT_PITCH = {
  drum: null,
  xylophone: 84.09,
  trumpet: 71.99,
  horn: 60.09,
  violin: 59.59
};
var ORNAMENT_KEY = {
  drum: "ornDrum",
  xylophone: "ornXylophone",
  trumpet: "ornTrumpet",
  horn: "ornHorn",
  violin: "ornViolin"
};
var VOICE_GAIN = 0.9;
var TAP_SAMPLE_GAIN = 0.8;
var BARK_GAIN = 0.8;
var HOWL_GAIN = 0.7;
var MASTER_GAIN = 0.9;
var MUTE_RAMP_SECONDS = 0.08;
var COMPRESSOR = { threshold: -8, ratio: 12, attack: 3e-3, release: 0.15, knee: 6 };
var START_LEAD_SECONDS = 0.15;
var SCHEDULE_LEAD_SECONDS = 0.01;
function audioContextCtor() {
  if (typeof window === "undefined") return null;
  const w = window;
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}
var SongEngine = class {
  constructor() {
    __publicField(this, "ctx", null);
    __publicField(this, "compressor", null);
    __publicField(this, "master", null);
    __publicField(this, "buffers", /* @__PURE__ */ new Map());
    __publicField(this, "loopSources", []);
    __publicField(this, "oneShots", /* @__PURE__ */ new Set());
    __publicField(this, "voiceSources", /* @__PURE__ */ new Set());
    __publicField(this, "stemGains", /* @__PURE__ */ new Map());
    __publicField(this, "backingGain", null);
    __publicField(this, "singing", /* @__PURE__ */ new Set());
    __publicField(this, "lastTapSample", /* @__PURE__ */ new Map());
    __publicField(this, "startTime", 0);
    __publicField(this, "running", false);
    __publicField(this, "starting", null);
    __publicField(this, "muted", false);
    __publicField(this, "disposed", false);
    __publicField(this, "paused", false);
    __publicField(this, "clock", new SongClock());
    __publicField(this, "gestureResumes", 0);
    __publicField(this, "trustedGestures", 0);
    __publicField(this, "untrustedGestures", 0);
    __publicField(this, "lastResume", null);
    __publicField(this, "audioSession", null);
    __publicField(this, "beatCallbacks", /* @__PURE__ */ new Set());
    __publicField(this, "meterFullCallbacks", /* @__PURE__ */ new Set());
    __publicField(this, "meter", new FestiveMeter());
    __publicField(this, "lastBeat", Number.NEGATIVE_INFINITY);
    __publicField(this, "lastTickAudible", null);
    __publicField(this, "rafId", null);
    __publicField(this, "intervalId", null);
  }
  // ---------------------------------------------------------------- lifecycle
  /** Create / resume the AudioContext. Call synchronously inside a user gesture. */
  unlock() {
    if (this.disposed) return Promise.resolve();
    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve();
    this.playSilentBlip(ctx);
    if (ctx.state !== "running" && !this.paused) return ctx.resume().catch(() => void 0);
    return Promise.resolve();
  }
  /**
   * Called on every real gesture (touchend / click / …, see audio-unlock.ts). Safari may refuse the
   * first resume (made from pointerup) and iOS can interrupt a running context later, so keep trying
   * until it runs. Does nothing before the context exists, while paused, or when already running.
   */
  resumeOnGesture(trusted = true) {
    if (this.disposed || this.paused) return;
    if (trusted) this.trustedGestures++;
    else this.untrustedGestures++;
    const ctx = this.ctx ?? this.ensureContext();
    if (!ctx || ctx.state === "running" || ctx.state === "closed") return;
    this.gestureResumes++;
    this.playSilentBlip(ctx);
    ctx.resume().then(
      () => {
        this.lastResume = "ok:" + ctx.state;
      },
      (err) => {
        this.lastResume = "rejected:" + String(err);
      }
    );
  }
  /** iOS: a silent one-sample buffer played inside the gesture fully unlocks output. */
  playSilentBlip(ctx) {
    try {
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
    }
  }
  /**
   * Freeze everything: suspend the AudioContext (backing, stems, ornaments, Moka all stop where
   * they are), hold getAudibleSongTime(), and stop the beat/meter ticker.
   */
  pause() {
    if (this.paused || this.disposed) return;
    this.clock.pause(this.rawAudibleSongTime());
    this.paused = true;
    this.stopTicker();
    const ctx = this.ctx;
    if (ctx && ctx.state === "running") ctx.suspend().catch(() => void 0);
  }
  /** Resume from the same loop position; the song clock unfreezes once audio is running again. */
  resume() {
    if (!this.paused || this.disposed) return;
    this.paused = false;
    const ctx = this.ctx;
    const resumed = ctx && ctx.state !== "running" ? ctx.resume() : Promise.resolve();
    resumed.catch(() => void 0).then(() => {
      if (this.paused || this.disposed) return;
      this.clock.resume();
      if (this.running) this.startTicker();
    });
  }
  isPaused() {
    return this.paused;
  }
  /** AudioContext state and raw clock, for the inspect snapshot (does the clock stop when suspended?). */
  contextSnapshot() {
    const ctx = this.ctx;
    return ctx ? {
      state: ctx.state,
      time: Math.round(ctx.currentTime * 1e3) / 1e3,
      gestureResumes: this.gestureResumes,
      trustedGestures: this.trustedGestures,
      untrustedGestures: this.untrustedGestures,
      lastResume: this.lastResume,
      session: this.audioSession
    } : null;
  }
  /**
   * Fetch + decode every URL (onProgress 0..1), then start all loops together ~150 ms ahead.
   * Missing or failing sounds are skipped with a warning; the clock still runs.
   */
  start(urls, onProgress) {
    if (this.running) return Promise.resolve();
    if (this.starting) return this.starting;
    this.starting = this.doStart(urls, onProgress).finally(() => {
      this.starting = null;
    });
    return this.starting;
  }
  async doStart(urls, onProgress) {
    const ctx = this.ensureContext();
    if (!ctx) throw new Error("[SongEngine] Web Audio is not available");
    if (ctx.state === "suspended" && !this.paused) await ctx.resume().catch(() => void 0);
    const keys = SONG_AUDIO_KEYS.filter((k) => !!urls[k] && !this.buffers.has(k));
    for (const k of SONG_AUDIO_KEYS) {
      if (!urls[k] && !this.buffers.has(k)) console.warn(`[SongEngine] no URL for "${k}"`);
    }
    let done = 0;
    const total = keys.length;
    onProgress?.(total === 0 ? 1 : 0);
    await Promise.all(
      keys.map(async (key) => {
        try {
          const buffer = await this.loadBuffer(ctx, urls[key]);
          if (!this.disposed) this.buffers.set(key, buffer);
        } catch (err) {
          console.warn(`[SongEngine] failed to load "${key}"`, err);
        } finally {
          done++;
          onProgress?.(done / total);
        }
      })
    );
    if (this.disposed) return;
    this.startLoops(ctx.currentTime + START_LEAD_SECONDS);
  }
  /**
   * Preloader path: start the loops now with whatever is decoded (the backing, normally). Sounds
   * that arrive later through addBuffer() join in step with the song.
   */
  startNow() {
    if (this.running || this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.startLoops(ctx.currentTime + START_LEAD_SECONDS);
  }
  /** Hand over a buffer decoded elsewhere (preloader). A late loop joins at the song's position. */
  addBuffer(key, buffer) {
    if (this.disposed || this.buffers.has(key)) return;
    this.buffers.set(key, buffer);
    if (this.running) this.joinLateLoop(key, buffer);
  }
  hasBuffer(key) {
    return this.buffers.has(key);
  }
  joinLateLoop(key, buffer) {
    const ctx = this.ctx;
    if (!ctx) return;
    const singer = SINGERS.find((id) => SINGER_KEY[id] === key);
    const gain = key === "backing" ? this.backingGain : singer ? this.stemGains.get(singer) : void 0;
    if (!gain) return;
    const loopEnd = Math.min(LOOP_SECONDS, buffer.duration);
    const when = Math.max(this.startTime, ctx.currentTime + START_LEAD_SECONDS);
    const offset = ((when - this.startTime) % LOOP_SECONDS + LOOP_SECONDS) % LOOP_SECONDS;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = loopEnd;
    src.connect(gain);
    src.start(when, Math.min(offset, Math.max(0, loopEnd - 1e-3)));
    this.loopSources.push(src);
  }
  /** Stop all sound and the beat clock. start() can be called again. */
  stop() {
    this.stopTicker();
    for (const src of this.loopSources) this.safeStop(src);
    for (const src of this.oneShots) this.safeStop(src);
    for (const src of this.voiceSources) this.safeStop(src);
    this.voiceSources.clear();
    this.loopSources = [];
    this.oneShots.clear();
    for (const g of this.stemGains.values()) g.disconnect();
    this.stemGains.clear();
    this.backingGain?.disconnect();
    this.backingGain = null;
    this.singing.clear();
    this.running = false;
    this.lastBeat = Number.NEGATIVE_INFINITY;
    this.lastTickAudible = null;
    this.clock.reset();
    if (this.paused) this.clock.pause(null);
  }
  dispose() {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    this.beatCallbacks.clear();
    this.meterFullCallbacks.clear();
    this.buffers.clear();
    this.master?.disconnect();
    this.compressor?.disconnect();
    this.master = null;
    this.compressor = null;
    const ctx = this.ctx;
    this.ctx = null;
    ctx?.close().catch(() => void 0);
  }
  isRunning() {
    return this.running;
  }
  /** How many sounds decoded successfully (of SONG_AUDIO_KEYS). */
  loadedCount() {
    return this.buffers.size;
  }
  // ---------------------------------------------------------------- singers
  /** Fade a singer's stem in/out over ~50 ms, starting on the next beat. */
  setSinger(id, on) {
    if (on) this.singing.add(id);
    else this.singing.delete(id);
    const ctx = this.ctx;
    const gain = this.stemGains.get(id);
    if (!ctx || !gain || !this.running) return;
    const now = ctx.currentTime;
    const when = Math.max(this.startTime, nextBeatTime(now, this.startTime, SCHEDULE_LEAD_SECONDS));
    const param = gain.gain;
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.setValueAtTime(current, when);
    param.linearRampToValueAtTime(on ? SINGER_GAIN[id] : 0, when + SINGER_RAMP_SECONDS);
  }
  isSinging(id) {
    return this.singing.has(id);
  }
  singerCount() {
    return this.singing.size;
  }
  // ---------------------------------------------------------------- one-shots
  /** Play an ornament on the next eighth, retuned to the chord it lands on. */
  playOrnament(id) {
    const pitch = ORNAMENT_PITCH[id];
    return this.scheduleOneShot(
      ORNAMENT_KEY[id],
      ORNAMENT_GAIN,
      (chord) => pitch === null ? 1 : retuneRateToChord(pitch, chord)
    );
  }
  /** Moka barks (random of two) on the next eighth. */
  mokaBark() {
    const key = Math.random() < 0.5 ? "mokaBark1" : "mokaBark2";
    const fallback = key === "mokaBark1" ? "mokaBark2" : "mokaBark1";
    return this.scheduleOneShot(this.buffers.has(key) ? key : fallback, BARK_GAIN, () => 1);
  }
  /** Moka howls on the next eighth, retuned from G to the root of the chord. */
  mokaHowl() {
    return this.scheduleOneShot("mokaHowl", HOWL_GAIN, (chord) => howlRate(chord));
  }
  /**
   * Play a procedural voice (tap-voices.ts) through the same compressor → master path as the
   * ornaments, so mute applies. `quantize` lands it on the next eighth like an ornament once the
   * song runs; otherwise (or before the song has loaded) it plays right away. Needs the unlocked
   * AudioContext (after lights-on); silent while paused.
   */
  playVoice(voice, quantize) {
    const ctx = this.ctx;
    const out = this.compressor;
    if (!ctx || !out || this.paused || this.disposed) return null;
    const now = ctx.currentTime;
    const when = quantize && this.running ? Math.max(this.startTime, nextEighthTime(now, this.startTime, SCHEDULE_LEAD_SECONDS)) : now + SCHEDULE_LEAD_SECONDS;
    const gain = ctx.createGain();
    gain.gain.value = VOICE_GAIN;
    gain.connect(out);
    const srcs = voice(ctx, gain, when);
    let live = srcs.length;
    for (const src of srcs) {
      this.voiceSources.add(src);
      src.addEventListener("ended", () => {
        this.voiceSources.delete(src);
        if (--live <= 0) gain.disconnect();
      });
    }
    if (live === 0) gain.disconnect();
    return { when };
  }
  /**
   * Play a recorded tap sound (window pane / present): a random loaded variant, never the same one
   * twice in a row, with ±4 % pitch. Same compressor → master path as the ornaments (mute applies).
   * Each buffer is usable as soon as it is decoded (start() fetches them with the song), so taps do
   * not wait for the song loops. `quantize` lands it on the next eighth once the song runs.
   */
  playTapSample(kind, quantize) {
    const ctx = this.ctx;
    const out = this.compressor;
    if (!ctx || !out || this.paused || this.disposed) return null;
    const loaded = TAP_SAMPLE_KEYS[kind].filter((k) => this.buffers.has(k));
    const key = pickAvoidingLast(loaded, this.lastTapSample.get(kind) ?? null);
    const buffer = key ? this.buffers.get(key) : void 0;
    if (!key || !buffer) return null;
    this.lastTapSample.set(kind, key);
    const now = ctx.currentTime;
    const when = quantize && this.running ? Math.max(this.startTime, nextEighthTime(now, this.startTime, SCHEDULE_LEAD_SECONDS)) : now + SCHEDULE_LEAD_SECONDS;
    const playbackRate = jitteredRate();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const gain = ctx.createGain();
    gain.gain.value = TAP_SAMPLE_GAIN;
    src.connect(gain).connect(out);
    src.onended = () => {
      this.oneShots.delete(src);
      gain.disconnect();
    };
    this.oneShots.add(src);
    src.start(when);
    return { when, key, playbackRate };
  }
  scheduleOneShot(key, gainValue, rateFor) {
    const ctx = this.ctx;
    const out = this.compressor;
    const buffer = this.buffers.get(key);
    if (!ctx || !out || !buffer || !this.running || this.paused) return null;
    const when = Math.max(this.startTime, nextEighthTime(ctx.currentTime, this.startTime, SCHEDULE_LEAD_SECONDS));
    const chord = chordAtSongTime(when - this.startTime);
    const playbackRate = rateFor(chord);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    src.connect(gain).connect(out);
    src.onended = () => {
      this.oneShots.delete(src);
      gain.disconnect();
    };
    this.oneShots.add(src);
    src.start(when);
    return {
      when,
      songTime: when - this.startTime,
      duration: buffer.duration / playbackRate,
      chord,
      playbackRate
    };
  }
  // ---------------------------------------------------------------- mute
  setMuted(muted) {
    this.muted = muted;
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const p = this.master.gain;
    const now = ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(muted ? 0 : MASTER_GAIN, now + MUTE_RAMP_SECONDS);
  }
  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }
  isMuted() {
    return this.muted;
  }
  // ---------------------------------------------------------------- clock / beat / meter
  /**
   * Seconds since the loops started, as currently heard (output latency removed).
   * Held still while paused, so anything driven from it (lip-sync, clips) freezes too.
   */
  getAudibleSongTime() {
    return this.clock.read(this.rawAudibleSongTime());
  }
  rawAudibleSongTime() {
    const ctx = this.ctx;
    if (!ctx || !this.running) return null;
    const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    return ctx.currentTime - latency - this.startTime;
  }
  /** Chord currently heard, or null before start. */
  getCurrentChord() {
    const t = this.getAudibleSongTime();
    return t === null || t < 0 ? null : chordAtSongTime(t);
  }
  /** Subscribe to beats as heard. Returns an unsubscribe function. */
  onBeat(cb) {
    this.beatCallbacks.add(cb);
    return () => this.beatCallbacks.delete(cb);
  }
  getMeter() {
    return this.meter.get();
  }
  onMeterFull(cb) {
    this.meterFullCallbacks.add(cb);
    return () => this.meterFullCallbacks.delete(cb);
  }
  resetMeter() {
    this.meter.reset();
  }
  // ---------------------------------------------------------------- internals
  ensureContext() {
    if (this.ctx) return this.ctx;
    const Ctor = audioContextCtor();
    if (!Ctor) return null;
    this.audioSession = useAudioSessionPlayback();
    const ctx = new Ctor({ latencyHint: "interactive" });
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = COMPRESSOR.threshold;
    compressor.ratio.value = COMPRESSOR.ratio;
    compressor.attack.value = COMPRESSOR.attack;
    compressor.release.value = COMPRESSOR.release;
    compressor.knee.value = COMPRESSOR.knee;
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : MASTER_GAIN;
    compressor.connect(master).connect(ctx.destination);
    this.ctx = ctx;
    this.compressor = compressor;
    this.master = master;
    return ctx;
  }
  async loadBuffer(ctx, url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.arrayBuffer();
    return new Promise((resolve, reject) => {
      const maybe = ctx.decodeAudioData(data, resolve, reject);
      if (maybe && typeof maybe.then === "function") {
        ;
        maybe.then(resolve, reject);
      }
    });
  }
  startLoops(when) {
    const ctx = this.ctx;
    const out = this.compressor;
    if (!ctx || !out) return;
    this.startTime = when;
    this.running = true;
    const startLoop = (key, gain) => {
      const buffer = this.buffers.get(key);
      if (!buffer) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = Math.min(LOOP_SECONDS, buffer.duration);
      src.connect(gain);
      src.start(when);
      this.loopSources.push(src);
    };
    const backingGain = ctx.createGain();
    backingGain.gain.value = BACKING_GAIN;
    backingGain.connect(out);
    this.backingGain = backingGain;
    startLoop("backing", backingGain);
    for (const id of SINGERS) {
      const g = ctx.createGain();
      g.gain.value = this.singing.has(id) ? SINGER_GAIN[id] : 0;
      g.connect(out);
      this.stemGains.set(id, g);
      startLoop(SINGER_KEY[id], g);
    }
    this.lastBeat = Number.NEGATIVE_INFINITY;
    this.lastTickAudible = null;
    if (!this.paused) this.startTicker();
  }
  startTicker() {
    this.stopTicker();
    if (typeof requestAnimationFrame === "function") {
      const loop = () => {
        this.tick();
        if (this.running) this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
    this.intervalId = setInterval(() => this.tick(), 50);
  }
  stopTicker() {
    if (this.rafId !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.intervalId = null;
  }
  tick() {
    const audible = this.getAudibleSongTime();
    if (audible === null) return;
    if (this.lastTickAudible !== null && audible > this.lastTickAudible) {
      const dt = Math.min(0.5, audible - this.lastTickAudible);
      if (this.meter.step(dt, this.singing.size)) {
        for (const cb of [...this.meterFullCallbacks]) this.safeCall(cb);
      }
    }
    this.lastTickAudible = audible;
    if (audible < 0) return;
    const beat = absoluteBeatAt(audible);
    if (beat > this.lastBeat) {
      this.lastBeat = beat;
      const inLoop = (beat % LOOP_BEATS + LOOP_BEATS) % LOOP_BEATS;
      for (const cb of [...this.beatCallbacks]) this.safeCall(() => cb(inLoop, beat));
    }
  }
  safeCall(fn) {
    try {
      fn();
    } catch (err) {
      console.warn("[SongEngine] callback failed", err);
    }
  }
  safeStop(src) {
    try {
      src.stop();
    } catch {
    }
    src.disconnect();
  }
};

export {
  SONG_AUDIO_KEYS,
  SINGERS,
  SongEngine
};
