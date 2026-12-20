import {
  createStackedAlphaMaterial
} from "./chunk-FVJMYWS3.js";
import {
  LOOP_SECONDS
} from "./chunk-HBRJA6RS.js";
import {
  getContentAssetRef,
  resolveStorageUrl
} from "./chunk-RUJEQURJ.js";
import {
  ClipFrameUploader
} from "./chunk-AIVPN55H.js";
import {
  clipFallbackStep,
  idleStartTime,
  singSyncStep,
  wrapTime
} from "./chunk-K76L6IR6.js";
import {
  towardCameraZ
} from "./chunk-ZOAACUYC.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/singer-clips.ts
import * as BABYLON from "@babylonjs/core";
var BLEND_SECONDS = 0.3;
var SEEK_STALE_MS = 3e3;
var MAX_SEEK_LEAD = 1.5;
var UPLOAD_GIVE_UP_SECONDS = 10;
var RELOAD_GAP_MS = 5e3;
var CLIP_FIGURE_PX = 900;
var CLIP_FEET_FROM_BOTTOM = 45;
function fullBodyClipRect(clipW, clipH, feet, figureHeight) {
  const s = figureHeight / CLIP_FIGURE_PX;
  return {
    left: feet.x - clipW / 2 * s,
    top: feet.y - (clipH - CLIP_FEET_FROM_BOTTOM) * s,
    width: clipW * s,
    height: clipH * s
  };
}
var SINGER_CLIPS = {
  // Still 234×544 at (930, 218): hair top y 2, soles y 522, boots centre x 90.
  manu: {
    idlePinId: "clipIdleManu",
    singPinId: "clipSingManu",
    rect: fullBodyClipRect(820, 1010, { x: 930 + 90, y: 218 + 522 }, 520),
    idleOffset: 0
  },
  // Still 227×529 at (111, 232): hair top y 3, soles y 507, boots centre x 136.
  ambre: {
    idlePinId: "clipIdleAmbre",
    singPinId: "clipSingAmbre",
    rect: fullBodyClipRect(650, 980, { x: 111 + 136, y: 232 + 507 }, 504),
    idleOffset: 2.1
  },
  // Still 168×486 at (299, 275): hair top y 2, soles y 478, boots centre x 92.
  lani: {
    idlePinId: "clipIdleLani",
    singPinId: "clipSingLani",
    rect: fullBodyClipRect(660, 980, { x: 299 + 92, y: 275 + 478 }, 476),
    idleOffset: 4.3
  },
  // Still 181×340 at (528, 403): hair top y 2, soles y 337, boots centre x 91.
  marlo: {
    idlePinId: "clipIdleMarlo",
    singPinId: "clipSingMarlo",
    rect: fullBodyClipRect(600, 970, { x: 528 + 91, y: 403 + 337 }, 335),
    idleOffset: 3.2
  }
};
var SingerClips = class {
  constructor(scene, views) {
    __publicField(this, "scene", scene);
    __publicField(this, "people", []);
    __publicField(this, "loadStarted", false);
    __publicField(this, "disposed", false);
    __publicField(this, "paused", false);
    __publicField(this, "held", false);
    __publicField(this, "contextLosses", 0);
    __publicField(this, "contextRestores", 0);
    __publicField(this, "detachContext", () => void 0);
    for (const id of Object.keys(SINGER_CLIPS)) {
      const def = SINGER_CLIPS[id];
      const body = views.get(id);
      if (!def || !body) continue;
      this.people.push({
        id,
        def,
        body,
        status: "waiting",
        singStatus: "waiting",
        uploadWait: 0,
        singUploadWait: 0,
        uploadRetries: 0,
        idle: null,
        sing: null,
        blend: 0,
        resyncs: 0,
        seekLead: 0.05,
        seekStartedAt: null,
        lastSeekAt: Number.NEGATIVE_INFINITY,
        lastSongTime: null,
        lastRateChangeAt: Number.NEGATIVE_INFINITY,
        rateChanges: 0,
        brokenFor: 0,
        fallback: false,
        fallbacks: 0,
        reloads: 0,
        lastReloadAt: Number.NEGATIVE_INFINITY
      });
    }
    const engine = scene.getEngine();
    const restored = engine.onContextRestoredObservable.add(() => {
      this.contextRestores++;
      for (const p of this.people) for (const plane of [p.idle, p.sing]) plane?.uploader.invalidate();
    });
    const lost = engine.onContextLostObservable.add(() => {
      this.contextLosses++;
    });
    this.detachContext = () => {
      engine.onContextRestoredObservable.remove(restored);
      engine.onContextLostObservable.remove(lost);
    };
  }
  /**
   * Fetch every clip once. `getVideo` is the preloader's (black start screen, retries);
   * a person whose idle clip fails keeps the static layer, one whose singing clip fails keeps idling.
   */
  load(assetRefs, getVideo = (id, url) => loadVideo(url, id)) {
    if (this.loadStarted) return;
    this.loadStarted = true;
    for (const p of this.people) {
      void this.loadPerson(p, assetRefs, getVideo);
      void this.loadSing(p, assetRefs, getVideo);
    }
  }
  readyCount() {
    return this.people.filter((p) => p.status === "ready").length;
  }
  /** True once this person's clips are drawn in place of the static layer. */
  isShowing(id) {
    return this.people.some((p) => p.id === id && p.status === "ready" && !p.fallback);
  }
  /** WebGL context losses / restores seen (iOS drops the context under memory pressure). */
  contextEvents() {
    return { lost: this.contextLosses, restored: this.contextRestores };
  }
  snapshot() {
    const out = {};
    for (const p of this.people) {
      out[p.id] = {
        status: p.status,
        singStatus: p.singStatus,
        blend: Math.round(p.blend * 100) / 100,
        idleTime: p.idle ? Math.round(p.idle.video.currentTime * 100) / 100 : null,
        idlePlaying: p.idle ? !p.idle.video.paused : false,
        singTime: p.sing ? Math.round(p.sing.video.currentTime * 100) / 100 : null,
        singPlaying: p.sing ? !p.sing.video.paused : false,
        singRate: p.sing ? p.sing.video.playbackRate : null,
        rateChanges: p.rateChanges,
        resyncs: p.resyncs,
        seekLead: Math.round(p.seekLead * 1e3) / 1e3,
        uploadRetries: p.uploadRetries,
        uploads: { idle: p.idle?.uploader.uploads ?? 0, sing: p.sing?.uploader.uploads ?? 0 },
        uploadMode: p.idle?.uploader.mode() ?? null,
        fallback: p.fallback,
        fallbacks: p.fallbacks,
        reloads: p.reloads
      };
    }
    return out;
  }
  /** Card paused: freeze every clip on its frame. Resume lets update() restart and re-sync them. */
  setPaused(paused) {
    this.paused = paused;
    if (!paused) return;
    for (const p of this.people) {
      if (p.idle) pauseVideo(p.idle.video);
      if (p.sing) pauseVideo(p.sing.video);
    }
  }
  /**
   * Black preload screen: nothing is drawn, so a clip whose first frame is on the GPU ('ready')
   * stops decoding until the room shows. Clips still loading keep playing (iOS buffers on play).
   */
  setHeld(held) {
    this.held = held;
  }
  /**
   * @param songTime audible song seconds since the loops started (null = not running)
   * @param isSinging the music engine's singing state
   */
  update(dt, songTime, isSinging) {
    const step = dt / BLEND_SECONDS;
    for (const p of this.people) {
      if (p.status === "uploading") this.awaitUpload(p, dt);
      if (p.singStatus === "uploading") this.awaitSingUpload(p, dt);
      if (p.status === "failed" && p.sing) this.dropSing(p);
      if (p.status !== "ready" || !p.idle) continue;
      const sing = p.singStatus === "ready" ? p.sing : null;
      const want = !!sing && songTime !== null && isSinging(p.id);
      p.blend = want ? Math.min(1, p.blend + step) : Math.max(0, p.blend - step);
      const brightness = p.body.material.emissiveColor.r;
      const eased = p.blend * p.blend * (3 - 2 * p.blend);
      const singVisible = !!sing && p.blend > 1e-3;
      const idleVisible = p.blend < 0.999;
      if (sing) {
        sing.mesh.isVisible = singVisible;
        sing.material.setFloat("uAlpha", eased);
        sing.material.setFloat("uBrightness", brightness);
      }
      p.idle.mesh.isVisible = idleVisible;
      p.idle.material.setFloat("uBrightness", brightness);
      this.guardShownClip(p, sing && p.blend >= 0.5 ? sing : p.idle, dt);
      if (this.paused) continue;
      if (this.held) {
        pauseVideo(p.idle.video);
        if (sing) pauseVideo(sing.video);
        continue;
      }
      if (idleVisible) playVideo(p.idle.video);
      else pauseVideo(p.idle.video);
      if (!sing) continue;
      if (singVisible || want) {
        const v = sing.video;
        const now = performance.now();
        if (p.seekStartedAt !== null && now - p.seekStartedAt > SEEK_STALE_MS) p.seekStartedAt = null;
        if (songTime !== null && !v.seeking && p.seekStartedAt === null) {
          const clockAdvancing = p.lastSongTime !== null && songTime !== p.lastSongTime;
          const step2 = singSyncStep({
            current: v.currentTime,
            target: wrapTime(songTime, LOOP_SECONDS),
            period: LOOP_SECONDS,
            seekLead: p.seekLead,
            sinceLastSeek: (now - p.lastSeekAt) / 1e3,
            // A paused clip about to start always lands on the song first.
            clockAdvancing: clockAdvancing || v.paused,
            currentRate: v.playbackRate,
            sinceRateChange: (now - p.lastRateChangeAt) / 1e3
          });
          if (step2.seek !== null) {
            p.seekStartedAt = now;
            p.lastSeekAt = now;
            v.currentTime = step2.seek;
            p.resyncs++;
          }
          if (Math.abs(v.playbackRate - step2.rate) > 1e-3) {
            v.playbackRate = step2.rate;
            p.lastRateChangeAt = now;
            p.rateChanges++;
          }
        }
        playVideo(v);
      } else {
        pauseVideo(sing.video);
      }
      p.lastSongTime = songTime;
    }
  }
  /**
   * Never let a person vanish: if the clip on screen cannot draw (texture lost with the GL context,
   * video frames dropped or the video errored under iOS memory pressure), show the still instead,
   * keep trying to re-upload / reload, and swap back once the clip draws again.
   */
  guardShownClip(p, shown, dt) {
    const v = shown.video;
    const r = clipFallbackStep(p.brokenFor, clipCanDraw(this.scene, shown), dt);
    p.brokenFor = r.brokenFor;
    if (r.fallback && !p.fallback) {
      p.fallbacks++;
      console.warn('[SingerClips] "' + p.id + '" clip cannot draw; showing the still until it recovers.');
    }
    if (!r.fallback && p.fallback) shown.uploader.invalidate();
    p.fallback = r.fallback;
    if (p.fallback) {
      if (p.idle) p.idle.mesh.isVisible = false;
      if (p.sing) p.sing.mesh.isVisible = false;
      const now = performance.now();
      if (v.error && now - p.lastReloadAt > RELOAD_GAP_MS) {
        p.lastReloadAt = now;
        p.reloads++;
        v.load();
        if (!this.paused && !this.held) v.play().catch(() => void 0);
      }
    }
    p.body.mesh.isVisible = p.fallback;
  }
  dispose() {
    this.disposed = true;
    this.detachContext();
    for (const p of this.people) this.disposePerson(p);
    this.people = [];
  }
  async loadPerson(p, assetRefs, getVideo) {
    p.status = "loading";
    const idlePin = getContentAssetRef(assetRefs, p.def.idlePinId);
    if (!idlePin?.url) {
      console.warn('[SingerClips] Missing idle video pin for "' + p.id + '"; keeping the static layer.');
      p.status = "failed";
      return;
    }
    const idleVideo = await getVideo(p.def.idlePinId, idlePin.url);
    if (this.disposed || !idleVideo) {
      releaseVideo(idleVideo);
      if (!this.disposed) p.status = "failed";
      return;
    }
    idleVideo.currentTime = idleStartTime(p.def.idleOffset, idleVideo.duration);
    if (this.paused) idleVideo.pause();
    p.idle = this.createPlane(p, idleVideo, "idle", 0.3);
    p.idle.mesh.isVisible = false;
    p.uploadWait = 0;
    p.status = "uploading";
  }
  async loadSing(p, assetRefs, getVideo) {
    p.singStatus = "loading";
    const singPin = getContentAssetRef(assetRefs, p.def.singPinId);
    const singVideo = singPin?.url ? await getVideo(p.def.singPinId, singPin.url) : null;
    if (this.disposed || !singVideo || p.status === "failed") {
      releaseVideo(singVideo);
      if (!this.disposed) p.singStatus = "failed";
      return;
    }
    singVideo.pause();
    singVideo.addEventListener("seeked", () => {
      if (p.seekStartedAt === null) return;
      const took = (performance.now() - p.seekStartedAt) / 1e3;
      p.seekStartedAt = null;
      if (!this.paused) p.seekLead = Math.min(MAX_SEEK_LEAD, Math.max(0, 0.5 * p.seekLead + 0.5 * took));
    });
    p.sing = this.createPlane(p, singVideo, "sing", 0.4);
    p.sing.mesh.isVisible = false;
    p.singUploadWait = 0;
    p.singStatus = "uploading";
  }
  /**
   * Swap the static layer for the idle clip only once it has a frame on the GPU. Babylon disables a
   * video texture for good after one failed upload (seen in headless Chrome: a person vanished,
   * static layer hidden, clip never drawn), so re-enable and retry; give up after a while and keep
   * the static layer.
   */
  awaitUpload(p, dt) {
    if (!p.idle) return;
    if (this.ensureUploaded(p, p.idle)) {
      p.idle.mesh.isVisible = true;
      p.body.mesh.isVisible = false;
      p.status = "ready";
      return;
    }
    p.uploadWait += dt;
    if (p.uploadWait > UPLOAD_GIVE_UP_SECONDS) {
      console.warn('[SingerClips] "' + p.id + '" idle clip never reached the GPU; keeping the static layer.');
      this.disposePerson(p);
      p.status = "failed";
    }
  }
  /** Same rule for the singing clip; giving up only means this person idles while singing. */
  awaitSingUpload(p, dt) {
    if (!p.sing) return;
    if (this.ensureUploaded(p, p.sing)) {
      p.singStatus = "ready";
      return;
    }
    p.singUploadWait += dt;
    if (p.singUploadWait > UPLOAD_GIVE_UP_SECONDS) {
      console.warn('[SingerClips] "' + p.id + '" singing clip never reached the GPU; idling instead.');
      this.dropSing(p);
    }
  }
  dropSing(p) {
    if (p.sing) disposeClipPlane(p.sing);
    p.sing = null;
    p.singStatus = "failed";
  }
  ensureUploaded(p, plane) {
    const r = uploadClipFrame(this.scene, plane);
    if (r.retried) p.uploadRetries++;
    return r.ok;
  }
  createPlane(p, video, kind, lift) {
    return createClipPlane(this.scene, p.body, p.def.rect, kind + "-" + p.id, video, lift);
  }
  disposePerson(p) {
    for (const plane of [p.idle, p.sing]) {
      if (plane) disposeClipPlane(plane);
    }
    p.idle = null;
    p.sing = null;
    p.body.mesh.isVisible = true;
  }
};
function createClipPlane(scene, body, rect, name, video, lift) {
  const r = rect;
  const b = body.def;
  const mesh = BABYLON.MeshBuilder.CreatePlane("clip-" + name, { width: r.width, height: r.height }, scene);
  mesh.parent = body.mesh;
  mesh.position.set(
    r.left + r.width / 2 - (b.left + b.width / 2),
    b.top + b.height / 2 - (r.top + r.height / 2),
    lift * towardCameraZ(scene)
  );
  mesh.isPickable = false;
  mesh.alphaIndex = body.mesh.alphaIndex + lift;
  const texture = new BABYLON.VideoTexture(
    "clipTex-" + name,
    video,
    scene,
    false,
    false,
    BABYLON.Texture.BILINEAR_SAMPLINGMODE,
    // Uploads are driven by ClipFrameUploader (new video frames only), not every rendered frame.
    { autoUpdateTexture: false, independentVideoSource: true }
  );
  texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  const material = createStackedAlphaMaterial("clipMat-" + name, scene);
  material.setTexture("videoSampler", texture);
  material.setFloat("uHalfTexel", 0.5 / Math.max(2, video.videoHeight || 1024));
  material.setVector2(
    "uTexel",
    new BABYLON.Vector2(1 / Math.max(2, video.videoWidth || 1024), 1 / Math.max(2, video.videoHeight || 2048))
  );
  mesh.material = material;
  let lastReenableAt = Number.NEGATIVE_INFINITY;
  const uploader = new ClipFrameUploader(
    video,
    () => {
      const internal = texture.getInternalTexture();
      const now = performance.now();
      if (internal?._isDisabled && now - lastReenableAt > 1e3) {
        lastReenableAt = now;
        internal._isDisabled = false;
      }
      return pushVideoFrame(scene, texture, video);
    },
    (video.videoWidth || 0) * (video.videoHeight || 0) * 4
  );
  const observer = scene.onBeforeRenderObservable.add(() => uploader.tick(mesh.isVisible && mesh.isEnabled()));
  const detach = () => {
    scene.onBeforeRenderObservable.remove(observer);
    uploader.dispose();
  };
  return { video, texture, mesh, material, uploader, detach };
}
function pushVideoFrame(scene, texture, video) {
  const internal = texture.getInternalTexture();
  if (!internal || internal._isDisabled || video.readyState < video.HAVE_CURRENT_DATA) return false;
  scene.getEngine().updateVideoTexture(internal, video, false);
  return !internal._isDisabled;
}
function uploadClipFrame(scene, plane) {
  if (plane.texture.isReady()) return { ok: true, retried: false };
  const internal = plane.texture.getInternalTexture();
  if (!internal || plane.video.readyState < plane.video.HAVE_CURRENT_DATA) return { ok: false, retried: false };
  let retried = false;
  if (internal._isDisabled) {
    internal._isDisabled = false;
    retried = true;
  }
  scene.getEngine().updateVideoTexture(internal, plane.video, false);
  return { ok: plane.texture.isReady(), retried };
}
function clipCanDraw(scene, plane) {
  const v = plane.video;
  if (v.error || v.readyState < v.HAVE_CURRENT_DATA && !v.seeking) return false;
  return plane.texture.isReady() || uploadClipFrame(scene, plane).ok;
}
function pauseVideo(video) {
  if (!video.paused) video.pause();
}
function disposeClipPlane(plane) {
  plane.detach();
  plane.texture.dispose();
  plane.material.dispose();
  plane.mesh.dispose();
  releaseVideo(plane.video);
}
function playVideo(video) {
  if (!video.paused) return;
  video.playbackRate = 1;
  video.play().catch(() => void 0);
}
function releaseVideo(video) {
  if (!video) return;
  video.pause();
  video.removeAttribute("src");
  video.load();
}
async function loadVideo(storageUrl, label) {
  let url = storageUrl;
  try {
    url = await resolveStorageUrl(storageUrl);
  } catch (err) {
    console.warn('[SingerClips] could not resolve "' + label + '"; trying it as-is.', err);
  }
  if (typeof document === "undefined") return null;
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
  return new Promise((resolve) => {
    const finish = (ok) => {
      video.removeEventListener("loadeddata", onData);
      video.removeEventListener("error", onError);
      if (!ok) {
        console.warn('[SingerClips] failed to load "' + label + '"', video.error);
        releaseVideo(video);
      }
      resolve(ok ? video : null);
    };
    const onData = () => finish(true);
    const onError = () => finish(false);
    video.addEventListener("loadeddata", onData);
    video.addEventListener("error", onError);
    video.src = url;
    video.load();
    video.play().catch(() => void 0);
  });
}

export {
  CLIP_FIGURE_PX,
  CLIP_FEET_FROM_BOTTOM,
  fullBodyClipRect,
  SINGER_CLIPS,
  SingerClips,
  createClipPlane,
  uploadClipFrame,
  clipCanDraw,
  pauseVideo,
  disposeClipPlane,
  releaseVideo,
  loadVideo
};
