import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/clip-frame-upload.ts
var RVFC_STALL_MS = 400;
var DIRTY_EVENTS = ["seeked", "playing", "loadeddata", "resize"];
var clipUploadStats = { uploads: 0, bytes: 0 };
var ClipFrameUploader = class {
  constructor(video, upload, bytesPerUpload = 0, now = () => performance.now()) {
    __publicField(this, "video", video);
    __publicField(this, "upload", upload);
    __publicField(this, "bytesPerUpload", bytesPerUpload);
    __publicField(this, "now", now);
    /** True when the GPU copy may be older than the video's current frame. */
    __publicField(this, "dirty", true);
    __publicField(this, "lastTime", Number.NaN);
    __publicField(this, "lastMediaTime", Number.NaN);
    __publicField(this, "rvfcHandle", null);
    __publicField(this, "useRvfc");
    /** performance-time of the last frame callback (or of the last play / seek, which re-arm it). */
    __publicField(this, "lastCallbackAt", 0);
    __publicField(this, "disposed", false);
    __publicField(this, "uploads", 0);
    __publicField(this, "markDirty", () => {
      this.dirty = true;
      this.lastCallbackAt = this.now();
    });
    this.useRvfc = typeof video.requestVideoFrameCallback === "function";
    for (const e of DIRTY_EVENTS) video.addEventListener(e, this.markDirty);
    this.lastCallbackAt = this.now();
    this.armFrameCallback();
  }
  /** 'frame-callback' or 'current-time' (no requestVideoFrameCallback, or its callbacks stalled). */
  mode() {
    return this.useRvfc ? "frame-callback" : "current-time";
  }
  /** Call once per rendered frame before drawing; `visible` = the plane is drawn this frame. */
  tick(visible) {
    if (this.disposed) return;
    const v = this.video;
    const t = v.currentTime;
    if (!this.useRvfc) {
      if (t !== this.lastTime) this.dirty = true;
    } else if (!v.paused && !v.seeking && t !== this.lastTime && this.now() - this.lastCallbackAt > RVFC_STALL_MS) {
      this.stopFrameCallback();
      this.useRvfc = false;
      this.dirty = true;
    }
    if (!this.dirty || !visible) return;
    if (!this.upload()) return;
    this.dirty = false;
    this.lastTime = t;
    this.uploads++;
    clipUploadStats.uploads++;
    clipUploadStats.bytes += this.bytesPerUpload;
  }
  /** The GPU copy is gone or stale (e.g. WebGL context restored): upload on the next visible tick. */
  invalidate() {
    this.dirty = true;
  }
  dispose() {
    this.disposed = true;
    for (const e of DIRTY_EVENTS) this.video.removeEventListener(e, this.markDirty);
    this.stopFrameCallback();
  }
  armFrameCallback() {
    if (!this.useRvfc || this.disposed) return;
    this.rvfcHandle = this.video.requestVideoFrameCallback((_now, meta) => {
      this.rvfcHandle = null;
      if (this.disposed) return;
      this.lastCallbackAt = this.now();
      const media = meta?.mediaTime;
      if (media === void 0 || media !== this.lastMediaTime) {
        this.lastMediaTime = media ?? Number.NaN;
        this.dirty = true;
      }
      this.armFrameCallback();
    });
  }
  stopFrameCallback() {
    if (this.rvfcHandle !== null) this.video.cancelVideoFrameCallback?.(this.rvfcHandle);
    this.rvfcHandle = null;
  }
};

export {
  clipUploadStats,
  ClipFrameUploader
};
