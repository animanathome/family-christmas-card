import {
  PreloadHud
} from "./chunk-WNKRFU73.js";
import {
  PreloadTracker,
  loadingDone,
  preloadFinish,
  withRetry
} from "./chunk-WCX6GGQW.js";
import {
  MOKA_PINS
} from "./chunk-CNSGOYFS.js";
import {
  SINGER_CLIPS,
  releaseVideo
} from "./chunk-TFXRTQL2.js";
import {
  getContentAssetRef,
  resolveStorageUrl
} from "./chunk-RUJEQURJ.js";
import {
  AUDIO_PIN_IDS
} from "./chunk-DNQR7FLI.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/preloader.ts
import * as BABYLON from "@babylonjs/core";
var PRELOAD_BIT = 268435456;
var CARD_UI = /* @__PURE__ */ new Set(["introUI", "musicUI", "tapHintUI", "editUI"]);
var ATTEMPT_STALL_MS = 2e4;
var CAN_PLAY_GRACE_MS = 3e3;
var DECODE_SAMPLE_RATE = 48e3;
var now = () => performance.now() / 1e3;
var Preloader = class {
  constructor(deps) {
    __publicField(this, "deps", deps);
    __publicField(this, "tracker", new PreloadTracker(now()));
    __publicField(this, "hud");
    __publicField(this, "videos", /* @__PURE__ */ new Map());
    __publicField(this, "liveVideos", /* @__PURE__ */ new Set());
    __publicField(this, "decoded", /* @__PURE__ */ new Map());
    __publicField(this, "decodeCtx", null);
    __publicField(this, "observer");
    __publicField(this, "phase", "loading");
    /** Seconds since the black screen appeared, and when loading ended (preloadFinish timeline). */
    __publicField(this, "elapsed", 0);
    __publicField(this, "loadedAt", null);
    __publicField(this, "finish", preloadFinish(0, null));
    __publicField(this, "roomShown", false);
    __publicField(this, "gaveUp", false);
    __publicField(this, "savedMask", null);
    __publicField(this, "savedClear");
    __publicField(this, "disposed", false);
    /** Preloaded muted inline video for a pin (SingerClips / MokaClips); null = go on without it. */
    __publicField(this, "video", (pinId, storageUrl) => {
      const p = this.videos.get(pinId);
      if (p) {
        this.videos.delete(pinId);
        return p;
      }
      return this.loadVideo(pinId, storageUrl);
    });
    const scene = deps.scene;
    this.savedClear = scene.clearColor.clone();
    scene.clearColor = new BABYLON.Color4(0, 0, 0, 1);
    this.hud = new PreloadHud(scene);
    this.hideCard();
    for (const pin of deps.imagePins) if (pin?.url) this.tracker.add(pin.id, "image", pin.size);
    for (const id of videoPinIds()) {
      const pin = getContentAssetRef(deps.assetRefs, id);
      if (!pin?.url) continue;
      this.tracker.add(id, "video", pin.size);
      this.videos.set(id, this.loadVideo(id, pin.url));
    }
    for (const key of Object.keys(AUDIO_PIN_IDS)) {
      const pin = getContentAssetRef(deps.assetRefs, AUDIO_PIN_IDS[key]);
      if (!pin?.url) continue;
      this.tracker.add(pin.id, "audio", pin.size);
      void this.loadAudio(key, pin.id, pin.url);
    }
    this.observer = scene.onBeforeRenderObservable.add(() => this.tick());
  }
  /** The lights-on tap may go through (the dark room with its prompt has started to fade in). */
  lightsAllowed() {
    return this.phase === "done" || this.finish.tapAllowed;
  }
  /** The screen is still pure black (no mesh drawn): until the dark room starts to show. */
  isBlack() {
    return !this.roomShown && !this.disposed;
  }
  /** Count an image load toward the bar; `retry` re-runs a failed load twice. */
  trackImage(id, load, retry = true) {
    if (!id || !this.tracker.has(id)) return load();
    this.tracker.begin(id, now());
    const run = retry ? withRetry(() => load(), { onAttempt: () => this.tracker.noteAttempt(id, now()), cancelled: () => this.disposed }) : load().catch(() => null);
    return run.then((out) => {
      this.tracker.end(id, out !== null && out !== void 0, now());
      return out;
    });
  }
  /** Wrap a pin image loader (frame / backdrop) so its loads count, without extra retries. */
  wrapImageLoader(load) {
    return (pin) => this.trackImage(pin.id, () => load(pin), false);
  }
  /**
   * Inside the lights-on tap (user gesture): bless every preloaded video for iOS (play, and pause
   * again those that were paused) so later play() calls are allowed. Videos stay muted inline.
   */
  onLightsOn() {
    for (const v of this.liveVideos) {
      const wasPaused = v.paused;
      v.play().catch(() => void 0);
      if (wasPaused) v.pause();
    }
  }
  snapshot() {
    return {
      phase: this.phase,
      step: this.phase === "done" ? "ready" : this.finish.step,
      elapsed: Math.round(this.elapsed * 100) / 100,
      loadedAt: this.loadedAt === null ? null : Math.round(this.loadedAt * 100) / 100,
      gaveUp: this.gaveUp,
      ...this.tracker.snapshot(),
      hud: this.hud.snapshot()
    };
  }
  dispose() {
    this.disposed = true;
    if (this.observer) this.deps.scene.onBeforeRenderObservable.remove(this.observer);
    this.observer = null;
    this.showCard();
    this.hud.dispose();
    this.liveVideos.clear();
    this.decoded.clear();
  }
  tick() {
    const dt = Math.min(0.1, Math.max(0, this.deps.scene.getEngine().getDeltaTime() / 1e3));
    this.flushAudio();
    if (this.phase === "done") return;
    this.elapsed += dt;
    if (this.phase === "loading") {
      const all = this.tracker.allSettled();
      if (loadingDone(all, this.tracker.idleSeconds(now()))) {
        this.gaveUp = !all;
        if (this.gaveUp) console.warn("[Preloader] Nothing loaded for 25 s; showing the card with what is there.", this.tracker.snapshot());
        this.phase = "finishing";
        this.loadedAt = this.elapsed;
      }
    }
    this.finish = preloadFinish(this.elapsed, this.loadedAt);
    if (this.finish.showRoom) {
      if (!this.roomShown) {
        this.roomShown = true;
        this.showCard();
      }
    } else {
      this.hideCard();
    }
    this.keepAboveCardUi();
    this.hud.update(dt, { progress: this.tracker.progress(), finish: this.finish });
    if (this.hud.isGone()) this.phase = "done";
  }
  /** Camera sees only the preload bit: no mesh, no card GUI. Other GUI layers get the bit. */
  hideCard() {
    const camera = this.deps.camera();
    if (camera) {
      if (this.savedMask === null) this.savedMask = camera.layerMask;
      camera.layerMask = PRELOAD_BIT;
    }
    for (const layer of this.deps.scene.layers) {
      if (!CARD_UI.has(layer.texture?.name ?? "")) layer.layerMask |= PRELOAD_BIT;
    }
    this.keepAboveCardUi();
  }
  showCard() {
    const camera = this.deps.camera();
    if (camera && this.savedMask !== null) camera.layerMask = this.savedMask;
    this.savedMask = null;
    this.deps.scene.clearColor = this.savedClear.clone();
  }
  /** Draw the black right after the card's last GUI layer (later layers such as a veil stay on top). */
  keepAboveCardUi() {
    const mine = this.hud.layer;
    const layers = this.deps.scene.layers;
    if (!mine) return;
    let last = -1;
    layers.forEach((l, i) => {
      if (CARD_UI.has(l.texture?.name ?? "")) last = i;
    });
    const idx = layers.indexOf(mine);
    if (idx >= 0 && idx < last) {
      layers.splice(idx, 1);
      layers.splice(last, 0, mine);
    }
  }
  flushAudio() {
    if (this.decoded.size === 0) return;
    const song = this.deps.song();
    if (!song) return;
    for (const [key, buffer] of this.decoded) song.addBuffer(key, buffer);
    this.decoded.clear();
  }
  loadVideo(id, storageUrl) {
    if (this.tracker.has(id)) this.tracker.begin(id, now());
    return withRetry(
      async () => {
        const url = await resolveUrl(storageUrl);
        return loadVideoAttempt(url, id, this.liveVideos, (f) => this.activity(id, f));
      },
      { onAttempt: () => this.tracker.noteAttempt(id, now()), cancelled: () => this.disposed }
    ).then((v) => {
      this.tracker.end(id, !!v, now());
      if (!v) console.warn('[Preloader] Giving up on video "' + id + '"; that person keeps the still.');
      return v;
    });
  }
  async loadAudio(key, id, storageUrl) {
    this.tracker.begin(id, now());
    const buffer = await withRetry(
      async () => {
        const url = await resolveUrl(storageUrl);
        const data = await fetchWithProgress(url, (f) => this.activity(id, f));
        return data ? this.decode(data) : null;
      },
      { onAttempt: () => this.tracker.noteAttempt(id, now()), cancelled: () => this.disposed }
    );
    this.tracker.end(id, !!buffer, now());
    if (!buffer) {
      console.warn('[Preloader] Giving up on sound "' + id + '".');
      return;
    }
    if (!this.disposed) {
      this.decoded.set(key, buffer);
      this.flushAudio();
    }
  }
  activity(id, fraction) {
    if (fraction === null) this.tracker.noteActivity(now());
    else this.tracker.notePartial(id, fraction, now());
  }
  /** Decode before the gesture without creating the real AudioContext (OfflineAudioContext). */
  decode(data) {
    if (!this.decodeCtx) {
      const w = window;
      const Ctor = w.OfflineAudioContext ?? w.webkitOfflineAudioContext;
      if (!Ctor) return Promise.resolve(null);
      this.decodeCtx = new Ctor(2, 1, DECODE_SAMPLE_RATE);
    }
    const ctx = this.decodeCtx;
    return new Promise((resolve) => {
      const maybe = ctx.decodeAudioData(data, resolve, () => resolve(null));
      if (maybe && typeof maybe.then === "function") {
        ;
        maybe.then(resolve, () => resolve(null));
      }
    });
  }
};
function videoPinIds() {
  const ids = [];
  for (const def of Object.values(SINGER_CLIPS)) if (def) ids.push(def.idlePinId, def.singPinId);
  ids.push(MOKA_PINS.idle, MOKA_PINS.bark, MOKA_PINS.howl);
  return ids;
}
async function resolveUrl(storageUrl) {
  try {
    return await resolveStorageUrl(storageUrl) || storageUrl;
  } catch {
    return storageUrl;
  }
}
async function fetchWithProgress(url, onProgress) {
  const abort = typeof AbortController === "function" ? new AbortController() : null;
  let timer = null;
  const arm = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => abort?.abort(), ATTEMPT_STALL_MS);
  };
  try {
    arm();
    const res = await fetch(url, abort ? { signal: abort.signal } : void 0);
    if (!res.ok) return null;
    const total = Number(res.headers.get("content-length")) || 0;
    const reader = res.body?.getReader();
    if (!reader) {
      const buf = await res.arrayBuffer();
      onProgress(1);
      return buf;
    }
    const chunks = [];
    let received = 0;
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        arm();
        onProgress(total > 0 ? received / total : null);
      }
    }
    const out = new Uint8Array(received);
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.byteLength;
    }
    return out.buffer;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
function loadVideoAttempt(url, label, live, onProgress) {
  if (typeof document === "undefined") return Promise.resolve(null);
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.setAttribute("muted", "");
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.crossOrigin = "anonymous";
  video.preload = "auto";
  video.loop = true;
  live.add(video);
  return new Promise((resolve) => {
    let stall = null;
    let grace = null;
    let finished = false;
    const events = ["loadeddata", "canplay", "progress", "error"];
    const finish = (ok) => {
      if (finished) return;
      finished = true;
      if (stall) clearTimeout(stall);
      if (grace) clearTimeout(grace);
      for (const e of events) video.removeEventListener(e, handler);
      if (!ok) {
        console.warn('[Preloader] video attempt failed "' + label + '"', video.error);
        live.delete(video);
        releaseVideo(video);
      }
      resolve(ok ? video : null);
    };
    const armStall = () => {
      if (stall) clearTimeout(stall);
      stall = setTimeout(() => finish(false), ATTEMPT_STALL_MS);
    };
    const handler = (ev) => {
      if (ev.type === "error") return finish(false);
      armStall();
      const d = video.duration;
      const b = video.buffered;
      onProgress(d > 0 && b.length > 0 ? b.end(b.length - 1) / d : null);
      if (video.readyState >= video.HAVE_CURRENT_DATA && !grace) {
        grace = setTimeout(() => finish(true), CAN_PLAY_GRACE_MS);
      }
      if (video.readyState >= video.HAVE_FUTURE_DATA) finish(true);
    };
    for (const e of events) video.addEventListener(e, handler);
    armStall();
    video.src = url;
    video.load();
    video.play().catch(() => void 0);
  });
}

export {
  Preloader
};
