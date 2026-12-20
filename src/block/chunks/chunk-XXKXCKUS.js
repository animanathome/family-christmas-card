import {
  SongEngine
} from "./chunk-YBKDFJ4Z.js";
import {
  baubleVoice
} from "./chunk-UXBW4QKW.js";
import {
  tapPropCount
} from "./chunk-4LOMEUXI.js";
import {
  installGestureUnlock
} from "./chunk-ZAUO3TEB.js";
import {
  ORNAMENT_TO_SONG,
  dogTapIsHowl
} from "./chunk-CAAK23KI.js";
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

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/music-bridge.ts
var CardMusic = class {
  constructor(events, assetRefs, onMeterFull) {
    __publicField(this, "events", events);
    __publicField(this, "song", new SongEngine());
    __publicField(this, "urls");
    __publicField(this, "unsubs", []);
    __publicField(this, "started", false);
    __publicField(this, "dogTaps", 0);
    __publicField(this, "loading", false);
    __publicField(this, "progress", 0);
    __publicField(this, "failed", false);
    __publicField(this, "lastDogSound", null);
    /** The last tap's scheduled sound (null when the song was not running), read right after tapDog. */
    __publicField(this, "lastDogHit", null);
    /** Last recorded pane / present tap sound (null = none played, e.g. not decoded yet). */
    __publicField(this, "lastTapSample", null);
    __publicField(this, "preloaded", false);
    this.urls = resolveSongUrls(assetRefs);
    this.unsubs.push(installGestureUnlock(this.song));
    this.unsubs.push(
      events.on("lightsOn", () => this.begin()),
      events.on("toggleSinger", (id, on) => this.song.setSinger(id, on)),
      events.on("tapOrnament", (id) => {
        this.song.playOrnament(ORNAMENT_TO_SONG[id]);
      }),
      events.on("tapDog", () => this.tapDog()),
      // Presents and baubles land on the next eighth like ornaments; a pane knock plays at once.
      // Panes and presents are recorded samples (random variant, ±4 % pitch); baubles stay procedural.
      events.on("tapProp", (kind, index) => {
        if (kind === "bauble") {
          this.song.playVoice(baubleVoice(index, tapPropCount(kind)), true);
          return;
        }
        const hit = this.song.playTapSample(kind, kind !== "pane");
        this.lastTapSample = hit ? { key: hit.key, rate: Math.round(hit.playbackRate * 1e3) / 1e3 } : null;
      }),
      this.song.onBeat((beatInLoop) => events.onBeat(beatInLoop)),
      this.song.onMeterFull(onMeterFull)
    );
  }
  /** The preloader fetches and decodes every sound; lights-on then only starts the loops. */
  usePreloadedAudio() {
    this.preloaded = true;
  }
  /** Re-resolve audio pins (only matters before the song has started). */
  setAssetRefs(assetRefs) {
    if (!this.started) this.urls = resolveSongUrls(assetRefs);
  }
  isSinging(id) {
    return this.song.isSinging(id);
  }
  /** Game paused: the song (and its clock) freezes; singers keep their on/off state. */
  pause() {
    this.song.pause();
    this.events.pauseClock();
  }
  resume() {
    this.events.resumeClock();
    this.song.resume();
  }
  dispose() {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.song.dispose();
  }
  /** Runs synchronously inside the lights-on tap: unlock first, then load in the background. */
  begin() {
    if (this.started) return;
    this.started = true;
    void this.song.unlock();
    if (this.preloaded) {
      this.song.startNow();
      return;
    }
    this.loading = true;
    this.progress = 0;
    void (async () => {
      try {
        const urls = await this.urls;
        await this.song.start(urls, (p) => {
          this.progress = p;
        });
        this.failed = !this.song.isRunning();
      } catch (err) {
        console.warn("[CardMusic] music failed to start", err);
        this.failed = true;
      } finally {
        this.loading = false;
      }
    })();
  }
  tapDog() {
    this.dogTaps++;
    if (dogTapIsHowl(this.dogTaps, this.song.singerCount())) {
      const howl = this.song.mokaHowl();
      if (howl) {
        this.lastDogSound = "howl";
        this.lastDogHit = howl;
        return;
      }
    }
    this.lastDogHit = this.song.mokaBark();
    this.lastDogSound = "bark";
  }
};
async function resolveSongUrls(assetRefs) {
  const out = {};
  const keys = Object.keys(AUDIO_PIN_IDS);
  await Promise.all(
    keys.map(async (key) => {
      const url = getContentAssetRef(assetRefs, AUDIO_PIN_IDS[key])?.url;
      if (!url) return;
      try {
        out[key] = await resolveStorageUrl(url);
      } catch (err) {
        console.warn('[CardMusic] could not resolve "' + key + '"; trying it as-is.', err);
        out[key] = url;
      }
    })
  );
  return out;
}

export {
  CardMusic
};
