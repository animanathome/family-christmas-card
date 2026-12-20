import * as BABYLON from '@babylonjs/core'

import {
  getContentAssetRef,
  type ContentAssetRef,
} from '@/lib/interactive-store/content-asset-refs'

import type { ScheduledHit } from '../src/audio/song-engine'
import { CLIP_SOUND_AT, SILENT_BARK_SECONDS, oneShotClipTime, oneShotDone } from './moka-clip-timing'
import type { LayerView } from './scene-layout'
import { clipFallbackStep } from './clip-sync'
import {
  clipCanDraw,
  createClipPlane,
  disposeClipPlane,
  loadVideo,
  pauseVideo,
  releaseVideo,
  uploadClipFrame,
  type ClipPlane,
  type ClipRect,
  type VideoSource,
} from './singer-clips'

/**
 * Shared rect of all three Moka clips (scene px); the contact shadow is baked in. Fixed on screen,
 * independent of clip pixels: v2 clips were 446×604 per half, v3 are 816×1104 with the same
 * framing (aspect 0.739 either way), so the rect stays as is.
 */
const MOKA_RECT: ClipRect = { left: 1100.1, top: 475.1, width: 223.2, height: 302 }
/** content.json assetRefs role ids (video pins). */
export const MOKA_PINS = { idle: 'clipIdleMoka', bark: 'clipBarkMoka', howl: 'clipHowlMoka' } as const
/** Idle ↔ one-shot crossfade. */
const BLEND_SECONDS = 0.3
/** Re-seek a one-shot only past this drift from the sound (2 frames at 30 fps). */
const RESYNC_TOLERANCE = 1 / 15
/** Later seeks within one shot: only past this drift (s), and no sooner than this after the last. */
const RESEEK_DRIFT = 0.25
const RESEEK_GAP_MS = 1000
const UPLOAD_GIVE_UP_SECONDS = 10

export type MokaShotKind = 'bark' | 'howl'

type Shot = {
  kind: MokaShotKind
  plane: ClipPlane
  /** Sound / clip playback rate (howl is retuned to the chord). */
  rate: number
  /** Heard length of the sound, s. */
  duration: number
  /** Sound start on the audible song clock; null = no sound (song not running), dt-driven. */
  soundSongTime: number | null
  /** Seconds since the sound started (negative during the lead). */
  sinceSound: number
  ending: boolean
  lead: number
  /** Measured: clip time when the sound started, and worst drift while it played. */
  clipAtSound: number | null
  maxDrift: number
}

/**
 * Moka's stacked-alpha clips: an idle loop, plus bark / howl one-shots started on a tap so clip
 * time CLIP_SOUND_AT lands on the scheduled sound. Planes are children of Moka's layer mesh; her
 * still layer hides only once every clip has a frame on the GPU (same rule as SingerClips).
 */
export class MokaClips {
  private status: 'waiting' | 'loading' | 'uploading' | 'ready' | 'failed' = 'waiting'
  private idle: ClipPlane | null = null
  private bark: ClipPlane | null = null
  private howl: ClipPlane | null = null
  private shot: Shot | null = null
  /** 0 = idle, 1 = one-shot (linear; eased when drawn). */
  private blend = 0
  private uploadWait = 0
  /** Bark / howl clips load in the second preload group and are used only once 'ready'. */
  private shotStatus: Record<MokaShotKind, 'waiting' | 'loading' | 'uploading' | 'ready' | 'failed'> = {
    bark: 'waiting',
    howl: 'waiting',
  }
  private shotUploadWait: Record<MokaShotKind, number> = { bark: 0, howl: 0 }
  private uploadRetries = 0
  private resyncs = 0
  private shots = 0
  private seekLead = 0.05
  private seekStartedAt: number | null = null
  /** performance.now() of this shot's last seek (null = not seeked yet; the first seek lands it on the sound). */
  private shotSeekAt: number | null = null
  private lastShot: Record<string, unknown> | null = null
  private paused = false
  private held = false
  private disposed = false
  /** Seconds the shown clip could not draw; `fallback` = the still stands in (clip-sync.ts). */
  private brokenFor = 0
  private fallback = false
  private fallbacks = 0
  private lastReloadAt = Number.NEGATIVE_INFINITY

  constructor(
    private scene: BABYLON.Scene,
    private body: LayerView | undefined
  ) {}

  /** Idle clip first (it replaces the still); bark / howl come later from the same `getVideo`. */
  load(assetRefs: ContentAssetRef[] | undefined, getVideo: VideoSource = (id, url) => loadVideo(url, id)): void {
    if (this.status !== 'waiting') return
    void this.loadIdle(assetRefs, getVideo)
    void this.loadShot('bark', assetRefs, getVideo)
    void this.loadShot('howl', assetRefs, getVideo)
  }

  isShowing(): boolean {
    return this.status === 'ready' && !this.fallback
  }


  /**
   * A tap scheduled `hit` (null = no sound). `songTime` is the audible song time now.
   * Restarts cleanly over a running one-shot (one video at a time).
   */
  play(kind: MokaShotKind, hit: ScheduledHit, songTime: number | null): void {
    if (this.status !== 'ready' || this.shotStatus[kind] !== 'ready') return
    const plane = kind === 'howl' ? this.howl : this.bark
    if (!plane) return
    if (this.shot && this.shot.plane !== plane) this.stopShot(this.shot)
    const synced = !!hit && songTime !== null
    const sinceSound = synced ? songTime - hit.songTime : -CLIP_SOUND_AT
    this.shot = {
      kind,
      plane,
      rate: hit?.playbackRate ?? 1,
      duration: hit ? hit.duration : SILENT_BARK_SECONDS,
      soundSongTime: synced ? hit.songTime : null,
      sinceSound,
      ending: false,
      lead: -sinceSound,
      clipAtSound: null,
      maxDrift: 0,
    }
    this.shots++
    // The new shot seeks on its next update; drop a pending seek measurement of the old one.
    this.seekStartedAt = null
    this.shotSeekAt = null
    pauseVideo(plane.video)
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    if (!paused) return
    if (this.idle) pauseVideo(this.idle.video)
    if (this.shot) pauseVideo(this.shot.plane.video)
  }

  /** Black preload screen: once her idle clip is on the GPU it stops decoding until the room shows. */
  setHeld(held: boolean): void {
    this.held = held
  }

  snapshot(): Record<string, unknown> {
    const s = this.shot
    return {
      status: this.status,
      shotStatus: { ...this.shotStatus },
      blend: Math.round(this.blend * 100) / 100,
      idleTime: this.idle ? round(this.idle.video.currentTime) : null,
      shot: s
        ? {
            kind: s.kind,
            rate: round(s.rate),
            sinceSound: round(s.sinceSound),
            clipTime: round(s.plane.video.currentTime),
            playing: !s.plane.video.paused,
            ending: s.ending,
          }
        : null,
      lastShot: this.lastShot,
      shots: this.shots,
      resyncs: this.resyncs,
      seekLead: round(this.seekLead),
      uploadRetries: this.uploadRetries,
      fallback: this.fallback,
      fallbacks: this.fallbacks,
      uploads: {
        idle: this.idle?.uploader.uploads ?? 0,
        bark: this.bark?.uploader.uploads ?? 0,
        howl: this.howl?.uploader.uploads ?? 0,
      },
    }
  }

  update(dt: number, songTime: number | null): void {
    if (this.status === 'uploading') this.awaitUpload(dt)
    for (const kind of ['bark', 'howl'] as const) {
      if (this.status === 'failed' && this.shotPlane(kind)) this.dropShot(kind)
      else if (this.shotStatus[kind] === 'uploading') this.awaitShotUpload(kind, dt)
    }
    if (this.status !== 'ready' || !this.idle) return
    const shot = this.shot
    if (shot) {
      if (shot.soundSongTime !== null && songTime !== null) shot.sinceSound = songTime - shot.soundSongTime
      else shot.sinceSound += dt
      if (!shot.ending && oneShotDone(shot.sinceSound, shot.duration)) shot.ending = true
    }
    // A lead longer than CLIP_SOUND_AT waits on idle until the clip's own start.
    const started = !!shot && CLIP_SOUND_AT + shot.sinceSound * shot.rate >= 0
    const want = started && !shot!.ending
    const step = dt / BLEND_SECONDS
    this.blend = want ? Math.min(1, this.blend + step) : Math.max(0, this.blend - step)
    if (shot && shot.ending && this.blend <= 0) {
      this.stopShot(shot)
      this.shot = null
    }

    const brightness = this.body?.material.emissiveColor.r ?? 1
    const eased = this.blend * this.blend * (3 - 2 * this.blend)
    const idleVisible = this.blend < 0.999
    this.idle.mesh.isVisible = idleVisible
    this.idle.material.setFloat('uBrightness', brightness)
    const live = this.shot
    if (live) {
      live.plane.mesh.isVisible = this.blend > 0.001
      live.plane.material.setFloat('uAlpha', eased)
      live.plane.material.setFloat('uBrightness', brightness)
    }
    this.guardShownClip(live && this.blend >= 0.5 ? live.plane : this.idle, dt)

    if (this.paused) return
    if (this.held) {
      pauseVideo(this.idle.video)
      return
    }
    if (idleVisible) playVideo(this.idle.video, 1)
    else pauseVideo(this.idle.video)
    if (live && started) this.syncShot(live)
  }

  /** Same rule as SingerClips: a clip that cannot draw shows Moka's still until it recovers. */
  private guardShownClip(shown: ClipPlane, dt: number): void {
    const r = clipFallbackStep(this.brokenFor, clipCanDraw(this.scene, shown), dt)
    this.brokenFor = r.brokenFor
    if (r.fallback && !this.fallback) this.fallbacks++
    if (!r.fallback && this.fallback) shown.uploader.invalidate()
    this.fallback = r.fallback
    if (this.fallback) {
      for (const plane of [this.idle, this.bark, this.howl]) if (plane) plane.mesh.isVisible = false
      const now = performance.now()
      if (shown.video.error && now - this.lastReloadAt > 5000) {
        this.lastReloadAt = now
        shown.video.load()
      }
    }
    if (this.body) this.body.mesh.isVisible = this.fallback
  }

  dispose(): void {
    this.disposed = true
    for (const plane of [this.idle, this.bark, this.howl]) if (plane) disposeClipPlane(plane)
    this.idle = this.bark = this.howl = null
    this.shot = null
    if (this.body) this.body.mesh.isVisible = true
  }

  /** Keep the one-shot video on the sound: clip time CLIP_SOUND_AT at sinceSound 0, at the sound's rate. */
  private syncShot(s: Shot): void {
    const v = s.plane.video
    const target = oneShotClipTime(s.sinceSound, s.rate)
    if (v.playbackRate !== s.rate) v.playbackRate = s.rate
    if (!v.seeking) {
      const drift = v.currentTime - target
      const now = performance.now()
      // After the first landing seek, iOS seeks are slow and stall decoding: only re-seek a clearly
      // lost clip, at most once per RESEEK_GAP_MS (tight re-seeking froze the singers on iPhone).
      const mayReseek =
        this.shotSeekAt === null
          ? Math.abs(drift) > RESYNC_TOLERANCE
          : Math.abs(drift) > RESEEK_DRIFT && now - this.shotSeekAt > RESEEK_GAP_MS
      if (mayReseek) {
        // Land where the sound will be when the seek completes.
        this.shotSeekAt = now
        this.seekStartedAt = now
        v.currentTime = Math.min(target + this.seekLead * s.rate, Math.max(0, v.duration - 0.05) || target)
        this.resyncs++
      } else if (!v.paused) {
        if (s.clipAtSound === null && s.sinceSound >= 0) s.clipAtSound = v.currentTime - s.sinceSound * s.rate
        if (s.sinceSound >= 0 && s.sinceSound <= s.duration) s.maxDrift = Math.max(s.maxDrift, Math.abs(drift))
      }
    }
    playVideo(v, s.rate)
  }

  private stopShot(s: Shot): void {
    pauseVideo(s.plane.video)
    s.plane.mesh.isVisible = false
    this.lastShot = {
      kind: s.kind,
      rate: round(s.rate),
      lead: round(s.lead),
      soundSeconds: round(s.duration),
      clipAtSound: s.clipAtSound === null ? null : round(s.clipAtSound),
      maxDrift: round(s.maxDrift),
      synced: s.soundSongTime !== null,
    }
  }

  private async loadIdle(assetRefs: ContentAssetRef[] | undefined, getVideo: VideoSource): Promise<void> {
    this.status = 'loading'
    const pin = getContentAssetRef(assetRefs, MOKA_PINS.idle)
    if (!this.body || !pin?.url) {
      console.warn('[MokaClips] Missing idle video pin or layer; keeping the still.')
      this.status = 'failed'
      return
    }
    const idleVideo = await getVideo(MOKA_PINS.idle, pin.url)
    if (this.disposed || !idleVideo) {
      releaseVideo(idleVideo)
      if (!this.disposed) this.status = 'failed'
      return
    }
    if (this.paused) idleVideo.pause()
    this.idle = createClipPlane(this.scene, this.body, MOKA_RECT, 'idle-moka', idleVideo, 0.3)
    this.idle.mesh.isVisible = false
    this.uploadWait = 0
    this.status = 'uploading'
  }

  private async loadShot(kind: MokaShotKind, assetRefs: ContentAssetRef[] | undefined, getVideo: VideoSource): Promise<void> {
    this.shotStatus[kind] = 'loading'
    const pinId = MOKA_PINS[kind]
    const pin = getContentAssetRef(assetRefs, pinId)
    const v = this.body && pin?.url ? await getVideo(pinId, pin.url) : null
    if (this.disposed || !v || !this.body || this.status === 'failed') {
      releaseVideo(v)
      if (!this.disposed) this.shotStatus[kind] = 'failed'
      return
    }
    v.loop = false
    v.pause()
    v.currentTime = 0
    v.addEventListener('seeked', () => {
      if (this.seekStartedAt === null) return
      const took = (performance.now() - this.seekStartedAt) / 1000
      this.seekStartedAt = null
      if (!this.paused) this.seekLead = Math.min(0.5, Math.max(0, 0.5 * this.seekLead + 0.5 * took))
    })
    const plane = createClipPlane(this.scene, this.body, MOKA_RECT, kind + '-moka', v, 0.4)
    plane.mesh.isVisible = false
    if (kind === 'bark') this.bark = plane
    else this.howl = plane
    this.shotUploadWait[kind] = 0
    this.shotStatus[kind] = 'uploading'
  }

  private shotPlane(kind: MokaShotKind): ClipPlane | null {
    return kind === 'bark' ? this.bark : this.howl
  }

  /** Hide the still only once the idle clip has a frame on the GPU; give up after a while. */
  private awaitUpload(dt: number): void {
    if (!this.idle || !this.body) return
    const r = uploadClipFrame(this.scene, this.idle)
    if (r.retried) this.uploadRetries++
    if (r.ok) {
      this.idle.mesh.isVisible = true
      this.body.mesh.isVisible = false
      this.status = 'ready'
      return
    }
    this.uploadWait += dt
    if (this.uploadWait > UPLOAD_GIVE_UP_SECONDS) {
      console.warn('[MokaClips] idle clip never reached the GPU; keeping the still.')
      disposeClipPlane(this.idle)
      this.idle = null
      this.status = 'failed'
    }
  }

  private awaitShotUpload(kind: MokaShotKind, dt: number): void {
    const plane = this.shotPlane(kind)
    if (!plane) return
    const r = uploadClipFrame(this.scene, plane)
    if (r.retried) this.uploadRetries++
    if (r.ok) {
      this.shotStatus[kind] = 'ready'
      return
    }
    this.shotUploadWait[kind] += dt
    if (this.shotUploadWait[kind] > UPLOAD_GIVE_UP_SECONDS) {
      console.warn('[MokaClips] ' + kind + ' clip never reached the GPU; Moka stays on idle for it.')
      this.dropShot(kind)
    }
  }

  private dropShot(kind: MokaShotKind): void {
    const plane = this.shotPlane(kind)
    if (plane) disposeClipPlane(plane)
    if (kind === 'bark') this.bark = null
    else this.howl = null
    this.shotStatus[kind] = 'failed'
  }
}

function playVideo(video: HTMLVideoElement, rate: number): void {
  if (video.playbackRate !== rate) video.playbackRate = rate
  if (!video.paused) return
  video.play().catch(() => undefined)
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000
}
