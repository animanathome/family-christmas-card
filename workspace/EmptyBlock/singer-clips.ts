import * as BABYLON from '@babylonjs/core'

import {
  getContentAssetRef,
  type ContentAssetRef,
} from '@/lib/interactive-store/content-asset-refs'
import { resolveStorageUrl } from '@/lib/storage/resolve-url'

import { LOOP_SECONDS } from '../src/audio/song-timing'
import type { SingerId } from './card-events'
import { ClipFrameUploader } from './clip-frame-upload'
import { clipFallbackStep, idleStartTime, singSyncStep, wrapTime } from './clip-sync'
import { towardCameraZ, type LayerView } from './scene-layout'
import { createStackedAlphaMaterial } from './stacked-alpha-material'

/** Idle ↔ singing crossfade. */
const BLEND_SECONDS = 0.3
/** A pending seek older than this (ms) is treated as finished. */
const SEEK_STALE_MS = 3000
/** Upper bound for the measured seek time; iOS seeks in these clips can take well over 0.5 s. */
const MAX_SEEK_LEAD = 1.5
/** Running time a person may wait for its clips' first GPU frame before keeping the static layer. */
const UPLOAD_GIVE_UP_SECONDS = 10
/** At most one reload of an errored clip per this many ms. */
const RELOAD_GAP_MS = 5000
export type ClipRect = { left: number; top: number; width: number; height: number }
/** Hands out a muted inline video for a pin (preloader.ts, or loadVideo); null = give up. */
export type VideoSource = (pinId: string, storageUrl: string) => Promise<HTMLVideoElement | null>


export type SingerClipDef = {
  /** content.json assetRefs role ids (video pins). */
  idlePinId: string
  singPinId: string
  /** Shared rect of both clips, scene px. */
  rect: ClipRect
  /** Idle start offset (s) so the family does not breathe in sync. */
  idleOffset: number
}

/**
 * Full-body clip anchors (same for every person): the figure is CLIP_FIGURE_PX tall head to soles,
 * feet centre at x = W/2, CLIP_FEET_FROM_BOTTOM px above the bottom of the colour half.
 */
export const CLIP_FIGURE_PX = 900
export const CLIP_FEET_FROM_BOTTOM = 45

/**
 * Rect (scene px) that puts a clip's feet anchor on `feet` and scales its figure to `figureHeight`.
 * `clipW` / `clipH` are the colour-half size of the video.
 */
export function fullBodyClipRect(
  clipW: number,
  clipH: number,
  feet: { x: number; y: number },
  figureHeight: number
): ClipRect {
  const s = figureHeight / CLIP_FIGURE_PX
  return {
    left: feet.x - (clipW / 2) * s,
    top: feet.y - (clipH - CLIP_FEET_FROM_BOTTOM) * s,
    width: clipW * s,
    height: clipH * s,
  }
}

/**
 * Per-person full-body clips, drawn whole (no masks, cuts or fades); the still hides while they show.
 * Feet point and head-to-soles height are measured on each person's still (scene px = layer left/top
 * from scene-layout `LAYERS` + the still's own px), so the clip stands exactly where the still did.
 */
export const SINGER_CLIPS: Partial<Record<SingerId, SingerClipDef>> = {
  // Still 234×544 at (930, 218): hair top y 2, soles y 522, boots centre x 90.
  manu: {
    idlePinId: 'clipIdleManu',
    singPinId: 'clipSingManu',
    rect: fullBodyClipRect(820, 1010, { x: 930 + 90, y: 218 + 522 }, 520),
    idleOffset: 0,
  },
  // Still 227×529 at (111, 232): hair top y 3, soles y 507, boots centre x 136.
  ambre: {
    idlePinId: 'clipIdleAmbre',
    singPinId: 'clipSingAmbre',
    rect: fullBodyClipRect(650, 980, { x: 111 + 136, y: 232 + 507 }, 504),
    idleOffset: 2.1,
  },
  // Still 168×486 at (299, 275): hair top y 2, soles y 478, boots centre x 92.
  lani: {
    idlePinId: 'clipIdleLani',
    singPinId: 'clipSingLani',
    rect: fullBodyClipRect(660, 980, { x: 299 + 92, y: 275 + 478 }, 476),
    idleOffset: 4.3,
  },
  // Still 181×340 at (528, 403): hair top y 2, soles y 337, boots centre x 91.
  marlo: {
    idlePinId: 'clipIdleMarlo',
    singPinId: 'clipSingMarlo',
    rect: fullBodyClipRect(600, 970,{ x: 528 + 91, y: 403 + 337 }, 335),
    idleOffset: 3.2,
  },
}

export type ClipPlane = {
  video: HTMLVideoElement
  texture: BABYLON.VideoTexture
  mesh: BABYLON.Mesh
  material: BABYLON.ShaderMaterial
  /** Uploads the video frame only when it changed (clip-frame-upload.ts). */
  uploader: ClipFrameUploader
  /** Removes the per-frame upload observer. */
  detach: () => void
}

type Person = {
  id: SingerId
  def: SingerClipDef
  body: LayerView
  /**
   * Idle clip: 'uploading' = decoded, waiting for the first frame to reach the GPU (static layer
   * still shows). 'ready' swaps the still for the idle clip.
   */
  status: 'waiting' | 'loading' | 'uploading' | 'ready' | 'failed'
  /** Singing clip, loaded separately (second preload group); used only once 'ready'. */
  singStatus: 'waiting' | 'loading' | 'uploading' | 'ready' | 'failed'
  /** Seconds spent in 'uploading', and how often a disabled video upload was re-enabled. */
  uploadWait: number
  singUploadWait: number
  uploadRetries: number
  idle: ClipPlane | null
  sing: ClipPlane | null
  /** 0 = idle, 1 = singing (linear; eased when drawn). */
  blend: number
  resyncs: number
  /** Seconds a seek on the singing clip takes here (EMA); seeks land this far ahead of the song. */
  seekLead: number
  seekStartedAt: number | null
  /** performance.now() of the last seek (rate-limits seeks), and last frame's song time. */
  lastSeekAt: number
  lastSongTime: number | null
  /** performance.now() of the last playbackRate change, and how many there were (iOS hitches on each). */
  lastRateChangeAt: number
  rateChanges: number
  /** Seconds the shown clip could not draw; `fallback` = the still stands in (clip-sync.ts). */
  brokenFor: number
  fallback: boolean
  fallbacks: number
  /** Reloads of a clip whose video errored (iOS media purge), and when the last one ran. */
  reloads: number
  lastReloadAt: number
}

/**
 * Full idle / singing clips per person (stacked-alpha MP4 on unlit planes), parented to that
 * person's layer mesh so parallax, bob and tap pop carry them. Singing clips follow the song clock.
 */
export class SingerClips {
  private people: Person[] = []
  private loadStarted = false
  private disposed = false
  private paused = false
  private held = false

  constructor(
    private scene: BABYLON.Scene,
    views: Map<string, LayerView>
  ) {
    for (const id of Object.keys(SINGER_CLIPS) as SingerId[]) {
      const def = SINGER_CLIPS[id]
      const body = views.get(id)
      if (!def || !body) continue
      this.people.push({
        id,
        def,
        body,
        status: 'waiting',
        singStatus: 'waiting',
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
        lastReloadAt: Number.NEGATIVE_INFINITY,
      })
    }
    // A lost / restored WebGL context empties every clip texture: re-upload, stills cover the gap.
    const engine = scene.getEngine()
    const restored = engine.onContextRestoredObservable.add(() => {
      this.contextRestores++
      for (const p of this.people) for (const plane of [p.idle, p.sing]) plane?.uploader.invalidate()
    })
    const lost = engine.onContextLostObservable.add(() => {
      this.contextLosses++
    })
    this.detachContext = () => {
      engine.onContextRestoredObservable.remove(restored)
      engine.onContextLostObservable.remove(lost)
    }
  }

  private contextLosses = 0
  private contextRestores = 0
  private detachContext: () => void = () => undefined

  /**
   * Fetch every clip once. `getVideo` is the preloader's (black start screen, retries);
   * a person whose idle clip fails keeps the static layer, one whose singing clip fails keeps idling.
   */
  load(assetRefs: ContentAssetRef[] | undefined, getVideo: VideoSource = (id, url) => loadVideo(url, id)): void {
    if (this.loadStarted) return
    this.loadStarted = true
    for (const p of this.people) {
      void this.loadPerson(p, assetRefs, getVideo)
      void this.loadSing(p, assetRefs, getVideo)
    }
  }

  readyCount(): number {
    return this.people.filter((p) => p.status === 'ready').length
  }

  /** True once this person's clips are drawn in place of the static layer. */
  isShowing(id: string): boolean {
    return this.people.some((p) => p.id === id && p.status === 'ready' && !p.fallback)
  }

  /** WebGL context losses / restores seen (iOS drops the context under memory pressure). */
  contextEvents(): { lost: number; restored: number } {
    return { lost: this.contextLosses, restored: this.contextRestores }
  }

  snapshot(): Record<string, unknown> {
    const out: Record<string, unknown> = {}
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
        seekLead: Math.round(p.seekLead * 1000) / 1000,
        uploadRetries: p.uploadRetries,
        uploads: { idle: p.idle?.uploader.uploads ?? 0, sing: p.sing?.uploader.uploads ?? 0 },
        uploadMode: p.idle?.uploader.mode() ?? null,
        fallback: p.fallback,
        fallbacks: p.fallbacks,
        reloads: p.reloads,
      }
    }
    return out
  }

  /** Card paused: freeze every clip on its frame. Resume lets update() restart and re-sync them. */
  setPaused(paused: boolean): void {
    this.paused = paused
    if (!paused) return
    for (const p of this.people) {
      if (p.idle) pauseVideo(p.idle.video)
      if (p.sing) pauseVideo(p.sing.video)
    }
  }

  /**
   * Black preload screen: nothing is drawn, so a clip whose first frame is on the GPU ('ready')
   * stops decoding until the room shows. Clips still loading keep playing (iOS buffers on play).
   */
  setHeld(held: boolean): void {
    this.held = held
  }

  /**
   * @param songTime audible song seconds since the loops started (null = not running)
   * @param isSinging the music engine's singing state
   */
  update(dt: number, songTime: number | null, isSinging: (id: SingerId) => boolean): void {
    const step = dt / BLEND_SECONDS
    for (const p of this.people) {
      if (p.status === 'uploading') this.awaitUpload(p, dt)
      if (p.singStatus === 'uploading') this.awaitSingUpload(p, dt)
      // No idle clip ever: the still stays, and a singing clip has nothing to blend from.
      if (p.status === 'failed' && p.sing) this.dropSing(p)
      if (p.status !== 'ready' || !p.idle) continue
      // A singing clip still loading: keep idling; it joins in sync with the song once ready.
      const sing = p.singStatus === 'ready' ? p.sing : null
      const want = !!sing && songTime !== null && isSinging(p.id)
      p.blend = want ? Math.min(1, p.blend + step) : Math.max(0, p.blend - step)
      const brightness = p.body.material.emissiveColor.r
      const eased = p.blend * p.blend * (3 - 2 * p.blend)

      // Sing on top with ramping alpha; idle stays solid underneath until the fade completes.
      const singVisible = !!sing && p.blend > 0.001
      const idleVisible = p.blend < 0.999
      if (sing) {
        sing.mesh.isVisible = singVisible
        sing.material.setFloat('uAlpha', eased)
        sing.material.setFloat('uBrightness', brightness)
      }
      p.idle.mesh.isVisible = idleVisible
      p.idle.material.setFloat('uBrightness', brightness)
      this.guardShownClip(p, sing && p.blend >= 0.5 ? sing : p.idle, dt)

      if (this.paused) continue
      if (this.held) {
        pauseVideo(p.idle.video)
        if (sing) pauseVideo(sing.video)
        continue
      }
      if (idleVisible) playVideo(p.idle.video)
      else pauseVideo(p.idle.video)
      if (!sing) continue

      if (singVisible || want) {
        const v = sing.video
        const now = performance.now()
        // A seek whose `seeked` never came (interrupted) must not block syncing for good.
        if (p.seekStartedAt !== null && now - p.seekStartedAt > SEEK_STALE_MS) p.seekStartedAt = null
        if (songTime !== null && !v.seeking && p.seekStartedAt === null) {
          // Audio clock not moving (context suspended, e.g. iOS before an accepted tap): never chase it.
          const clockAdvancing = p.lastSongTime !== null && songTime !== p.lastSongTime
          const step = singSyncStep({
            current: v.currentTime,
            target: wrapTime(songTime, LOOP_SECONDS),
            period: LOOP_SECONDS,
            seekLead: p.seekLead,
            sinceLastSeek: (now - p.lastSeekAt) / 1000,
            // A paused clip about to start always lands on the song first.
            clockAdvancing: clockAdvancing || v.paused,
            currentRate: v.playbackRate,
            sinceRateChange: (now - p.lastRateChangeAt) / 1000,
          })
          if (step.seek !== null) {
            // Land where the song will be when the seek completes.
            p.seekStartedAt = now
            p.lastSeekAt = now
            v.currentTime = step.seek
            p.resyncs++
          }
          if (Math.abs(v.playbackRate - step.rate) > 0.001) {
            v.playbackRate = step.rate
            p.lastRateChangeAt = now
            p.rateChanges++
          }
        }
        playVideo(v)
      } else {
        pauseVideo(sing.video)
      }
      p.lastSongTime = songTime
    }
  }

  /**
   * Never let a person vanish: if the clip on screen cannot draw (texture lost with the GL context,
   * video frames dropped or the video errored under iOS memory pressure), show the still instead,
   * keep trying to re-upload / reload, and swap back once the clip draws again.
   */
  private guardShownClip(p: Person, shown: ClipPlane, dt: number): void {
    const v = shown.video
    const r = clipFallbackStep(p.brokenFor, clipCanDraw(this.scene, shown), dt)
    p.brokenFor = r.brokenFor
    if (r.fallback && !p.fallback) {
      p.fallbacks++
      console.warn('[SingerClips] "' + p.id + '" clip cannot draw; showing the still until it recovers.')
    }
    if (!r.fallback && p.fallback) shown.uploader.invalidate()
    p.fallback = r.fallback
    if (p.fallback) {
      if (p.idle) p.idle.mesh.isVisible = false
      if (p.sing) p.sing.mesh.isVisible = false
      const now = performance.now()
      if (v.error && now - p.lastReloadAt > RELOAD_GAP_MS) {
        p.lastReloadAt = now
        p.reloads++
        v.load()
        if (!this.paused && !this.held) v.play().catch(() => undefined)
      }
    }
    p.body.mesh.isVisible = p.fallback
  }

  dispose(): void {
    this.disposed = true
    this.detachContext()
    for (const p of this.people) this.disposePerson(p)
    this.people = []
  }

  private async loadPerson(p: Person, assetRefs: ContentAssetRef[] | undefined, getVideo: VideoSource): Promise<void> {
    p.status = 'loading'
    const idlePin = getContentAssetRef(assetRefs, p.def.idlePinId)
    if (!idlePin?.url) {
      console.warn('[SingerClips] Missing idle video pin for "' + p.id + '"; keeping the static layer.')
      p.status = 'failed'
      return
    }
    const idleVideo = await getVideo(p.def.idlePinId, idlePin.url)
    if (this.disposed || !idleVideo) {
      releaseVideo(idleVideo)
      if (!this.disposed) p.status = 'failed'
      return
    }
    // Idle loops differ per person (Manu 4.5 s, Marlo 8.83 s, …): the video loops natively at its
    // own duration and the start offset wraps by that same duration.
    idleVideo.currentTime = idleStartTime(p.def.idleOffset, idleVideo.duration)
    if (this.paused) idleVideo.pause()
    p.idle = this.createPlane(p, idleVideo, 'idle', 0.3)
    p.idle.mesh.isVisible = false
    // The static layer stays until the idle clip has a frame on the GPU (see awaitUpload).
    p.uploadWait = 0
    p.status = 'uploading'
  }

  private async loadSing(p: Person, assetRefs: ContentAssetRef[] | undefined, getVideo: VideoSource): Promise<void> {
    p.singStatus = 'loading'
    const singPin = getContentAssetRef(assetRefs, p.def.singPinId)
    const singVideo = singPin?.url ? await getVideo(p.def.singPinId, singPin.url) : null
    if (this.disposed || !singVideo || p.status === 'failed') {
      releaseVideo(singVideo)
      if (!this.disposed) p.singStatus = 'failed'
      return
    }
    singVideo.pause()
    singVideo.addEventListener('seeked', () => {
      if (p.seekStartedAt === null) return
      const took = (performance.now() - p.seekStartedAt) / 1000
      p.seekStartedAt = null
      if (!this.paused) p.seekLead = Math.min(MAX_SEEK_LEAD, Math.max(0, 0.5 * p.seekLead + 0.5 * took))
    })
    p.sing = this.createPlane(p, singVideo, 'sing', 0.4)
    p.sing.mesh.isVisible = false
    p.singUploadWait = 0
    p.singStatus = 'uploading'
  }

  /**
   * Swap the static layer for the idle clip only once it has a frame on the GPU. Babylon disables a
   * video texture for good after one failed upload (seen in headless Chrome: a person vanished,
   * static layer hidden, clip never drawn), so re-enable and retry; give up after a while and keep
   * the static layer.
   */
  private awaitUpload(p: Person, dt: number): void {
    if (!p.idle) return
    if (this.ensureUploaded(p, p.idle)) {
      p.idle.mesh.isVisible = true
      // The clip is the whole person: hide the still so nothing shows through.
      p.body.mesh.isVisible = false
      p.status = 'ready'
      return
    }
    p.uploadWait += dt
    if (p.uploadWait > UPLOAD_GIVE_UP_SECONDS) {
      console.warn('[SingerClips] "' + p.id + '" idle clip never reached the GPU; keeping the static layer.')
      this.disposePerson(p)
      p.status = 'failed'
    }
  }

  /** Same rule for the singing clip; giving up only means this person idles while singing. */
  private awaitSingUpload(p: Person, dt: number): void {
    if (!p.sing) return
    if (this.ensureUploaded(p, p.sing)) {
      p.singStatus = 'ready'
      return
    }
    p.singUploadWait += dt
    if (p.singUploadWait > UPLOAD_GIVE_UP_SECONDS) {
      console.warn('[SingerClips] "' + p.id + '" singing clip never reached the GPU; idling instead.')
      this.dropSing(p)
    }
  }

  private dropSing(p: Person): void {
    if (p.sing) disposeClipPlane(p.sing)
    p.sing = null
    p.singStatus = 'failed'
  }

  private ensureUploaded(p: Person, plane: ClipPlane): boolean {
    const r = uploadClipFrame(this.scene, plane)
    if (r.retried) p.uploadRetries++
    return r.ok
  }

  private createPlane(p: Person, video: HTMLVideoElement, kind: 'idle' | 'sing', lift: number): ClipPlane {
    return createClipPlane(this.scene, p.body, p.def.rect, kind + '-' + p.id, video, lift)
  }

  private disposePerson(p: Person): void {
    for (const plane of [p.idle, p.sing]) {
      if (plane) disposeClipPlane(plane)
    }
    p.idle = null
    p.sing = null
    p.body.mesh.isVisible = true
  }
}

/**
 * Unlit stacked-alpha plane showing `video` at `rect` (scene px), parented to `body`'s layer mesh
 * so parallax / layout moves carry it. `lift` puts it that far in front of the layer.
 */
export function createClipPlane(
  scene: BABYLON.Scene,
  body: LayerView,
  rect: ClipRect,
  name: string,
  video: HTMLVideoElement,
  lift: number
): ClipPlane {
  const r = rect
  const b = body.def
  const mesh = BABYLON.MeshBuilder.CreatePlane('clip-' + name, { width: r.width, height: r.height }, scene)
  // Local to the body plane, whose origin is its rect centre (y up).
  mesh.parent = body.mesh
  mesh.position.set(
    r.left + r.width / 2 - (b.left + b.width / 2),
    b.top + b.height / 2 - (r.top + r.height / 2),
    lift * towardCameraZ(scene)
  )
  mesh.isPickable = false
  mesh.alphaIndex = body.mesh.alphaIndex + lift
  const texture = new BABYLON.VideoTexture(
    'clipTex-' + name,
    video,
    scene,
    false,
    false,
    BABYLON.Texture.BILINEAR_SAMPLINGMODE,
    // Uploads are driven by ClipFrameUploader (new video frames only), not every rendered frame.
    { autoUpdateTexture: false, independentVideoSource: true }
  )
  texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE
  texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE
  const material = createStackedAlphaMaterial('clipMat-' + name, scene)
  material.setTexture('videoSampler', texture)
  material.setFloat('uHalfTexel', 0.5 / Math.max(2, video.videoHeight || 1024))
  material.setVector2(
    'uTexel',
    new BABYLON.Vector2(1 / Math.max(2, video.videoWidth || 1024), 1 / Math.max(2, video.videoHeight || 2048))
  )
  mesh.material = material
  let lastReenableAt = Number.NEGATIVE_INFINITY
  const uploader = new ClipFrameUploader(
    video,
    () => {
      // One failed texImage2D disables a Babylon video texture for good (frozen picture): retry ≤ 1/s.
      const internal = texture.getInternalTexture() as (BABYLON.InternalTexture & { _isDisabled?: boolean }) | null
      const now = performance.now()
      if (internal?._isDisabled && now - lastReenableAt > 1000) {
        lastReenableAt = now
        internal._isDisabled = false
      }
      return pushVideoFrame(scene, texture, video)
    },
    (video.videoWidth || 0) * (video.videoHeight || 0) * 4
  )
  // Before the draw: the plane's visibility for this frame is already set by update().
  const observer = scene.onBeforeRenderObservable.add(() => uploader.tick(mesh.isVisible && mesh.isEnabled()))
  const detach = (): void => {
    scene.onBeforeRenderObservable.remove(observer)
    uploader.dispose()
  }
  return { video, texture, mesh, material, uploader, detach }
}

/** Copy the video's current frame into the texture; false = no texture / no frame yet. */
function pushVideoFrame(scene: BABYLON.Scene, texture: BABYLON.VideoTexture, video: HTMLVideoElement): boolean {
  const internal = texture.getInternalTexture() as (BABYLON.InternalTexture & { _isDisabled?: boolean }) | null
  if (!internal || internal._isDisabled || video.readyState < video.HAVE_CURRENT_DATA) return false
  scene.getEngine().updateVideoTexture(internal, video, false)
  return !internal._isDisabled
}

/**
 * Push the clip's current frame to the GPU (VideoTexture.updateTexture skips paused videos).
 * Babylon disables a video texture for good after one failed upload; `retried` = re-enabled it.
 */
export function uploadClipFrame(scene: BABYLON.Scene, plane: ClipPlane): { ok: boolean; retried: boolean } {
  if (plane.texture.isReady()) return { ok: true, retried: false }
  const internal = plane.texture.getInternalTexture() as (BABYLON.InternalTexture & { _isDisabled?: boolean }) | null
  if (!internal || plane.video.readyState < plane.video.HAVE_CURRENT_DATA) return { ok: false, retried: false }
  let retried = false
  if (internal._isDisabled) {
    internal._isDisabled = false
    retried = true
  }
  scene.getEngine().updateVideoTexture(internal, plane.video, false)
  return { ok: plane.texture.isReady(), retried }
}

/**
 * True when the plane can draw a picture: video not errored, a decoded frame (mid-seek the texture
 * keeps the last one), and the texture on the GPU (re-uploaded here after a lost GL context).
 */
export function clipCanDraw(scene: BABYLON.Scene, plane: ClipPlane): boolean {
  const v = plane.video
  if (v.error || (v.readyState < v.HAVE_CURRENT_DATA && !v.seeking)) return false
  return plane.texture.isReady() || uploadClipFrame(scene, plane).ok
}

/** Pause only a playing clip (pause() on a paused video still costs a call per frame). */
export function pauseVideo(video: HTMLVideoElement): void {
  if (!video.paused) video.pause()
}

export function disposeClipPlane(plane: ClipPlane): void {
  plane.detach()
  plane.texture.dispose()
  plane.material.dispose()
  plane.mesh.dispose()
  releaseVideo(plane.video)
}

function playVideo(video: HTMLVideoElement): void {
  if (!video.paused) return
  video.playbackRate = 1
  video.play().catch(() => undefined)
}

export function releaseVideo(video: HTMLVideoElement | null): void {
  if (!video) return
  video.pause()
  video.removeAttribute('src')
  video.load()
}

/** Muted inline video, resolved from a storage-key pin; null if it cannot decode. */
export async function loadVideo(storageUrl: string, label: string): Promise<HTMLVideoElement | null> {
  let url = storageUrl
  try {
    url = await resolveStorageUrl(storageUrl)
  } catch (err) {
    console.warn('[SingerClips] could not resolve "' + label + '"; trying it as-is.', err)
  }
  if (typeof document === 'undefined') return null
  const video = document.createElement('video')
  video.muted = true
  video.defaultMuted = true
  video.setAttribute('muted', '')
  video.playsInline = true
  video.setAttribute('playsinline', '')
  video.setAttribute('webkit-playsinline', '')
  video.crossOrigin = 'anonymous'
  video.preload = 'auto'
  video.loop = true
  return new Promise((resolve) => {
    const finish = (ok: boolean): void => {
      video.removeEventListener('loadeddata', onData)
      video.removeEventListener('error', onError)
      if (!ok) {
        console.warn('[SingerClips] failed to load "' + label + '"', video.error)
        releaseVideo(video)
      }
      resolve(ok ? video : null)
    }
    const onData = (): void => finish(true)
    const onError = (): void => finish(false)
    video.addEventListener('loadeddata', onData)
    video.addEventListener('error', onError)
    video.src = url
    video.load()
    // iOS only buffers after play(); muted inline playback is allowed without a gesture.
    video.play().catch(() => undefined)
  })
}
