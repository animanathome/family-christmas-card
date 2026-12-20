import * as BABYLON from '@babylonjs/core'

import { getContentAssetRef, type ContentAssetRef } from '@/lib/interactive-store/content-asset-refs'
import { resolveStorageUrl } from '@/lib/storage/resolve-url'

import type { SongAudioKey, SongEngine } from '../src/audio/song-engine'
import { AUDIO_PIN_IDS, type AudioKey } from './audio-pins'
import { MOKA_PINS } from './moka-clips'
import { PreloadHud } from './preload-hud'
import { PreloadTracker, loadingDone, preloadFinish, withRetry, type FinishState } from './preload-logic'
import { SINGER_CLIPS, releaseVideo } from './singer-clips'

/**
 * Start screen preload: pure black (the card camera's layer mask hides every mesh and the card's
 * own GUI from the very first frame), a thin loading bar and silly lines, while EVERY file loads:
 * images, idle + singing clips, Moka's bark / howl clips and all sounds. When all of them settled
 * (loaded, or failed after two retries), or nothing made progress for 25 s — and at least 2.5 s in —
 * the bar glides to full, holds, fades out with the line on black, and only then the dark room
 * fades in over 0.8 s and the lights-on tap is allowed (preloadFinish). Other GUI layers (e.g. a turn-your-phone
 * veil) stay visible above the black.
 */

/** Layer-mask bit only the preload screen (and non-card GUI) carries while loading. */
const PRELOAD_BIT = 0x10000000
/** The card's own GUI layers (ADT names): hidden under the black while loading. */
const CARD_UI = new Set(['introUI', 'musicUI', 'tapHintUI', 'editUI'])
/** One attempt gives up after this long without any bytes arriving. */
const ATTEMPT_STALL_MS = 20_000
/** After the first frame decodes, wait this long at most for "can play". */
const CAN_PLAY_GRACE_MS = 3000
const DECODE_SAMPLE_RATE = 48000

export type PreloaderDeps = {
  scene: BABYLON.Scene
  camera: () => BABYLON.Camera | null
  assetRefs: ContentAssetRef[] | undefined
  /** Image pins the card draws (layers, frames). */
  imagePins: Array<ContentAssetRef | undefined>
  song: () => SongEngine | null
}

const now = (): number => performance.now() / 1000

export class Preloader {
  private tracker = new PreloadTracker(now())
  private hud: PreloadHud
  private videos = new Map<string, Promise<HTMLVideoElement | null>>()
  private liveVideos = new Set<HTMLVideoElement>()
  private decoded = new Map<SongAudioKey, AudioBuffer>()
  private decodeCtx: BaseAudioContext | null = null
  private observer: BABYLON.Observer<BABYLON.Scene> | null
  private phase: 'loading' | 'finishing' | 'done' = 'loading'
  /** Seconds since the black screen appeared, and when loading ended (preloadFinish timeline). */
  private elapsed = 0
  private loadedAt: number | null = null
  private finish: FinishState = preloadFinish(0, null)
  private roomShown = false
  private gaveUp = false
  private savedMask: number | null = null
  private savedClear: BABYLON.Color4
  private disposed = false

  constructor(private deps: PreloaderDeps) {
    const scene = deps.scene
    this.savedClear = scene.clearColor.clone()
    scene.clearColor = new BABYLON.Color4(0, 0, 0, 1)
    this.hud = new PreloadHud(scene)
    this.hideCard()

    for (const pin of deps.imagePins) if (pin?.url) this.tracker.add(pin.id, 'image', pin.size)
    for (const id of videoPinIds()) {
      const pin = getContentAssetRef(deps.assetRefs, id)
      if (!pin?.url) continue
      this.tracker.add(id, 'video', pin.size)
      this.videos.set(id, this.loadVideo(id, pin.url))
    }
    for (const key of Object.keys(AUDIO_PIN_IDS) as AudioKey[]) {
      const pin = getContentAssetRef(deps.assetRefs, AUDIO_PIN_IDS[key])
      if (!pin?.url) continue
      this.tracker.add(pin.id, 'audio', pin.size)
      void this.loadAudio(key as SongAudioKey, pin.id, pin.url)
    }
    this.observer = scene.onBeforeRenderObservable.add(() => this.tick())
  }

  /** The lights-on tap may go through (the dark room with its prompt has started to fade in). */
  lightsAllowed(): boolean {
    return this.phase === 'done' || this.finish.tapAllowed
  }

  /** The screen is still pure black (no mesh drawn): until the dark room starts to show. */
  isBlack(): boolean {
    return !this.roomShown && !this.disposed
  }

  /** Preloaded muted inline video for a pin (SingerClips / MokaClips); null = go on without it. */
  readonly video = (pinId: string, storageUrl: string): Promise<HTMLVideoElement | null> => {
    const p = this.videos.get(pinId)
    if (p) {
      this.videos.delete(pinId)
      return p
    }
    return this.loadVideo(pinId, storageUrl)
  }

  /** Count an image load toward the bar; `retry` re-runs a failed load twice. */
  trackImage<T>(id: string | undefined, load: () => Promise<T | null>, retry = true): Promise<T | null> {
    if (!id || !this.tracker.has(id)) return load()
    this.tracker.begin(id, now())
    const run = retry
      ? withRetry(() => load(), { onAttempt: () => this.tracker.noteAttempt(id, now()), cancelled: () => this.disposed })
      : load().catch(() => null)
    return run.then((out) => {
      this.tracker.end(id, out !== null && out !== undefined, now())
      return out
    })
  }

  /** Wrap a pin image loader (frame / backdrop) so its loads count, without extra retries. */
  wrapImageLoader<T>(load: (pin: ContentAssetRef) => Promise<T | null>): (pin: ContentAssetRef) => Promise<T | null> {
    return (pin) => this.trackImage(pin.id, () => load(pin), false)
  }

  /**
   * Inside the lights-on tap (user gesture): bless every preloaded video for iOS (play, and pause
   * again those that were paused) so later play() calls are allowed. Videos stay muted inline.
   */
  onLightsOn(): void {
    for (const v of this.liveVideos) {
      const wasPaused = v.paused
      v.play().catch(() => undefined)
      if (wasPaused) v.pause()
    }
  }

  snapshot(): Record<string, unknown> {
    return {
      phase: this.phase,
      step: this.phase === 'done' ? 'ready' : this.finish.step,
      elapsed: Math.round(this.elapsed * 100) / 100,
      loadedAt: this.loadedAt === null ? null : Math.round(this.loadedAt * 100) / 100,
      gaveUp: this.gaveUp, ...this.tracker.snapshot(), hud: this.hud.snapshot() }
  }

  dispose(): void {
    this.disposed = true
    if (this.observer) this.deps.scene.onBeforeRenderObservable.remove(this.observer)
    this.observer = null
    this.showCard()
    this.hud.dispose()
    this.liveVideos.clear()
    this.decoded.clear()
  }

  private tick(): void {
    const dt = Math.min(0.1, Math.max(0, this.deps.scene.getEngine().getDeltaTime() / 1000))
    this.flushAudio()
    if (this.phase === 'done') return
    this.elapsed += dt
    if (this.phase === 'loading') {
      const all = this.tracker.allSettled()
      if (loadingDone(all, this.tracker.idleSeconds(now()))) {
        this.gaveUp = !all
        if (this.gaveUp) console.warn('[Preloader] Nothing loaded for 25 s; showing the card with what is there.', this.tracker.snapshot())
        this.phase = 'finishing'
        this.loadedAt = this.elapsed
      }
    }
    this.finish = preloadFinish(this.elapsed, this.loadedAt)
    // The dark room (meshes + card GUI) stays hidden until the bar and line are gone on black.
    if (this.finish.showRoom) {
      if (!this.roomShown) {
        this.roomShown = true
        this.showCard()
      }
    } else {
      this.hideCard()
    }
    this.keepAboveCardUi()
    this.hud.update(dt, { progress: this.tracker.progress(), finish: this.finish })
    if (this.hud.isGone()) this.phase = 'done'
  }

  /** Camera sees only the preload bit: no mesh, no card GUI. Other GUI layers get the bit. */
  private hideCard(): void {
    const camera = this.deps.camera()
    if (camera) {
      if (this.savedMask === null) this.savedMask = camera.layerMask
      camera.layerMask = PRELOAD_BIT
    }
    for (const layer of this.deps.scene.layers) {
      if (!CARD_UI.has(layer.texture?.name ?? '')) layer.layerMask |= PRELOAD_BIT
    }
    this.keepAboveCardUi()
  }

  private showCard(): void {
    const camera = this.deps.camera()
    if (camera && this.savedMask !== null) camera.layerMask = this.savedMask
    this.savedMask = null
    this.deps.scene.clearColor = this.savedClear.clone()
  }

  /** Draw the black right after the card's last GUI layer (later layers such as a veil stay on top). */
  private keepAboveCardUi(): void {
    const mine = this.hud.layer
    const layers = this.deps.scene.layers
    if (!mine) return
    let last = -1
    layers.forEach((l, i) => {
      if (CARD_UI.has(l.texture?.name ?? '')) last = i
    })
    const idx = layers.indexOf(mine)
    if (idx >= 0 && idx < last) {
      layers.splice(idx, 1)
      layers.splice(last, 0, mine)
    }
  }

  private flushAudio(): void {
    if (this.decoded.size === 0) return
    const song = this.deps.song()
    if (!song) return
    for (const [key, buffer] of this.decoded) song.addBuffer(key, buffer)
    this.decoded.clear()
  }

  private loadVideo(id: string, storageUrl: string): Promise<HTMLVideoElement | null> {
    if (this.tracker.has(id)) this.tracker.begin(id, now())
    return withRetry(
      async () => {
        const url = await resolveUrl(storageUrl)
        return loadVideoAttempt(url, id, this.liveVideos, (f) => this.activity(id, f))
      },
      { onAttempt: () => this.tracker.noteAttempt(id, now()), cancelled: () => this.disposed }
    ).then((v) => {
      this.tracker.end(id, !!v, now())
      if (!v) console.warn('[Preloader] Giving up on video "' + id + '"; that person keeps the still.')
      return v
    })
  }

  private async loadAudio(key: SongAudioKey, id: string, storageUrl: string): Promise<void> {
    this.tracker.begin(id, now())
    const buffer = await withRetry(
      async () => {
        const url = await resolveUrl(storageUrl)
        const data = await fetchWithProgress(url, (f) => this.activity(id, f))
        return data ? this.decode(data) : null
      },
      { onAttempt: () => this.tracker.noteAttempt(id, now()), cancelled: () => this.disposed }
    )
    this.tracker.end(id, !!buffer, now())
    if (!buffer) {
      console.warn('[Preloader] Giving up on sound "' + id + '".')
      return
    }
    if (!this.disposed) {
      this.decoded.set(key, buffer)
      this.flushAudio()
    }
  }

  private activity(id: string, fraction: number | null): void {
    if (fraction === null) this.tracker.noteActivity(now())
    else this.tracker.notePartial(id, fraction, now())
  }

  /** Decode before the gesture without creating the real AudioContext (OfflineAudioContext). */
  private decode(data: ArrayBuffer): Promise<AudioBuffer | null> {
    if (!this.decodeCtx) {
      const w = window as unknown as {
        OfflineAudioContext?: typeof OfflineAudioContext
        webkitOfflineAudioContext?: typeof OfflineAudioContext
      }
      const Ctor = w.OfflineAudioContext ?? w.webkitOfflineAudioContext
      if (!Ctor) return Promise.resolve(null)
      this.decodeCtx = new Ctor(2, 1, DECODE_SAMPLE_RATE)
    }
    const ctx = this.decodeCtx
    return new Promise<AudioBuffer | null>((resolve) => {
      // Callback form for older Safari, promise form elsewhere.
      const maybe = ctx.decodeAudioData(data, resolve, () => resolve(null))
      if (maybe && typeof (maybe as Promise<AudioBuffer>).then === 'function') {
        ;(maybe as Promise<AudioBuffer>).then(resolve, () => resolve(null))
      }
    })
  }
}

/** Every clip pin the card plays: idle + singing per person, Moka idle / bark / howl. */
function videoPinIds(): string[] {
  const ids: string[] = []
  for (const def of Object.values(SINGER_CLIPS)) if (def) ids.push(def.idlePinId, def.singPinId)
  ids.push(MOKA_PINS.idle, MOKA_PINS.bark, MOKA_PINS.howl)
  return ids
}

async function resolveUrl(storageUrl: string): Promise<string> {
  try {
    return (await resolveStorageUrl(storageUrl)) || storageUrl
  } catch {
    return storageUrl
  }
}

/** Fetch with byte progress (fraction, or null when the size is unknown); null after a stall or error. */
async function fetchWithProgress(url: string, onProgress: (fraction: number | null) => void): Promise<ArrayBuffer | null> {
  const abort = typeof AbortController === 'function' ? new AbortController() : null
  let timer: ReturnType<typeof setTimeout> | null = null
  const arm = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => abort?.abort(), ATTEMPT_STALL_MS)
  }
  try {
    arm()
    const res = await fetch(url, abort ? { signal: abort.signal } : undefined)
    if (!res.ok) return null
    const total = Number(res.headers.get('content-length')) || 0
    const reader = res.body?.getReader()
    if (!reader) {
      const buf = await res.arrayBuffer()
      onProgress(1)
      return buf
    }
    const chunks: Uint8Array[] = []
    let received = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        chunks.push(value)
        received += value.byteLength
        arm()
        onProgress(total > 0 ? received / total : null)
      }
    }
    const out = new Uint8Array(received)
    let at = 0
    for (const c of chunks) {
      out.set(c, at)
      at += c.byteLength
    }
    return out.buffer
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/**
 * One muted inline video: resolves once its first frame is decoded and it can play (or a short
 * grace after the first frame), null on error or after ATTEMPT_STALL_MS without new data.
 */
function loadVideoAttempt(
  url: string,
  label: string,
  live: Set<HTMLVideoElement>,
  onProgress: (fraction: number | null) => void
): Promise<HTMLVideoElement | null> {
  if (typeof document === 'undefined') return Promise.resolve(null)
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
  live.add(video)
  return new Promise((resolve) => {
    let stall: ReturnType<typeof setTimeout> | null = null
    let grace: ReturnType<typeof setTimeout> | null = null
    let finished = false
    const events = ['loadeddata', 'canplay', 'progress', 'error'] as const
    const finish = (ok: boolean): void => {
      if (finished) return
      finished = true
      if (stall) clearTimeout(stall)
      if (grace) clearTimeout(grace)
      for (const e of events) video.removeEventListener(e, handler)
      if (!ok) {
        console.warn('[Preloader] video attempt failed "' + label + '"', video.error)
        live.delete(video)
        releaseVideo(video)
      }
      resolve(ok ? video : null)
    }
    const armStall = (): void => {
      if (stall) clearTimeout(stall)
      stall = setTimeout(() => finish(false), ATTEMPT_STALL_MS)
    }
    const handler = (ev: Event): void => {
      if (ev.type === 'error') return finish(false)
      armStall()
      const d = video.duration
      const b = video.buffered
      onProgress(d > 0 && b.length > 0 ? b.end(b.length - 1) / d : null)
      if (video.readyState >= video.HAVE_CURRENT_DATA && !grace) {
        grace = setTimeout(() => finish(true), CAN_PLAY_GRACE_MS)
      }
      if (video.readyState >= video.HAVE_FUTURE_DATA) finish(true)
    }
    for (const e of events) video.addEventListener(e, handler)
    armStall()
    video.src = url
    video.load()
    // iOS only buffers after play(); muted inline playback is allowed without a gesture.
    video.play().catch(() => undefined)
  })
}
