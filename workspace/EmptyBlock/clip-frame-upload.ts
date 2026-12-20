/**
 * Upload a clip's video frame to the GPU only when the video has a new one.
 *
 * Babylon's auto-updating VideoTexture re-uploads a playing video on every rendered frame
 * (at 120 Hz that is ~4 uploads per 30 fps video frame). Here the texture is uploaded when:
 * - requestVideoFrameCallback reports a newly presented frame (where the browser has it),
 * - or, without it (or if its callbacks stop arriving while the video plays), currentTime moved,
 * - and always after `seeked`, `playing` (resume), `loadeddata` / `resize` and on the first frame.
 * A pending frame is kept until the plane is drawn again, so a clip that becomes visible
 * (crossfade start) shows its current picture, never a stale or empty one.
 */

/** The parts of HTMLVideoElement the uploader uses (a fake in tests). */
export type UploadVideo = {
  readonly paused: boolean
  readonly seeking: boolean
  readonly currentTime: number
  addEventListener(type: string, fn: () => void): void
  removeEventListener(type: string, fn: () => void): void
  requestVideoFrameCallback?: (cb: (now: number, meta?: { mediaTime?: number }) => void) => number
  cancelVideoFrameCallback?: (handle: number) => void
}

/** Without a frame callback for this long while the video clearly plays, fall back to currentTime. */
const RVFC_STALL_MS = 400
const DIRTY_EVENTS = ['seeked', 'playing', 'loadeddata', 'resize'] as const

/** Running totals for the snapshot (uploads/s are measured from these). */
export const clipUploadStats = { uploads: 0, bytes: 0 }

export class ClipFrameUploader {
  /** True when the GPU copy may be older than the video's current frame. */
  private dirty = true
  private lastTime = Number.NaN
  private lastMediaTime = Number.NaN
  private rvfcHandle: number | null = null
  private useRvfc: boolean
  /** performance-time of the last frame callback (or of the last play / seek, which re-arm it). */
  private lastCallbackAt = 0
  private disposed = false
  uploads = 0

  private readonly markDirty = (): void => {
    this.dirty = true
    this.lastCallbackAt = this.now()
  }

  constructor(
    private readonly video: UploadVideo,
    /** Push the current frame; false = not possible yet (keep it pending). */
    private readonly upload: () => boolean,
    private readonly bytesPerUpload = 0,
    private readonly now: () => number = () => performance.now()
  ) {
    this.useRvfc = typeof video.requestVideoFrameCallback === 'function'
    for (const e of DIRTY_EVENTS) video.addEventListener(e, this.markDirty)
    this.lastCallbackAt = this.now()
    this.armFrameCallback()
  }

  /** 'frame-callback' or 'current-time' (no requestVideoFrameCallback, or its callbacks stalled). */
  mode(): 'frame-callback' | 'current-time' {
    return this.useRvfc ? 'frame-callback' : 'current-time'
  }

  /** Call once per rendered frame before drawing; `visible` = the plane is drawn this frame. */
  tick(visible: boolean): void {
    if (this.disposed) return
    const v = this.video
    const t = v.currentTime
    if (!this.useRvfc) {
      if (t !== this.lastTime) this.dirty = true
    } else if (!v.paused && !v.seeking && t !== this.lastTime && this.now() - this.lastCallbackAt > RVFC_STALL_MS) {
      // Frame callbacks are not arriving for this video (e.g. a browser that skips off-DOM videos).
      this.stopFrameCallback()
      this.useRvfc = false
      this.dirty = true
    }
    if (!this.dirty || !visible) return
    if (!this.upload()) return
    this.dirty = false
    this.lastTime = t
    this.uploads++
    clipUploadStats.uploads++
    clipUploadStats.bytes += this.bytesPerUpload
  }

  /** The GPU copy is gone or stale (e.g. WebGL context restored): upload on the next visible tick. */
  invalidate(): void {
    this.dirty = true
  }

  dispose(): void {
    this.disposed = true
    for (const e of DIRTY_EVENTS) this.video.removeEventListener(e, this.markDirty)
    this.stopFrameCallback()
  }

  private armFrameCallback(): void {
    if (!this.useRvfc || this.disposed) return
    this.rvfcHandle = this.video.requestVideoFrameCallback!((_now, meta) => {
      this.rvfcHandle = null
      if (this.disposed) return
      this.lastCallbackAt = this.now()
      // Same media frame presented again (compositor repeat): nothing new to upload.
      const media = meta?.mediaTime
      if (media === undefined || media !== this.lastMediaTime) {
        this.lastMediaTime = media ?? Number.NaN
        this.dirty = true
      }
      this.armFrameCallback()
    })
  }

  private stopFrameCallback(): void {
    if (this.rvfcHandle !== null) this.video.cancelVideoFrameCallback?.(this.rvfcHandle)
    this.rvfcHandle = null
  }
}
