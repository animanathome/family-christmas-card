import {
  getContentAssetRef,
  type ContentAssetRef,
} from '@/lib/interactive-store/content-asset-refs'
import { resolveStorageUrl } from '@/lib/storage/resolve-url'

import { installGestureUnlock } from '../src/audio/audio-unlock'
import { SongEngine, type ScheduledHit, type SongAudioUrls } from '../src/audio/song-engine'
import { AUDIO_PIN_IDS, type AudioKey } from './audio-pins'
import type { CardEvents, SingerId } from './card-events'
import { ORNAMENT_TO_SONG, dogTapIsHowl } from './music-rules'
import { baubleVoice } from '../src/audio/tap-voices'
import { tapPropCount } from './tap-props'

/**
 * Wires the card's event bus to the SongEngine:
 * lightsOn → unlock + start, toggleSinger → setSinger, tapOrnament → playOrnament,
 * tapDog → bark / howl, song beats → cardEvents.onBeat.
 */
export class CardMusic {
  readonly song = new SongEngine()
  private urls: Promise<SongAudioUrls>
  private unsubs: Array<() => void> = []
  private started = false
  private dogTaps = 0
  loading = false
  progress = 0
  failed = false
  lastDogSound: 'bark' | 'howl' | null = null
  /** The last tap's scheduled sound (null when the song was not running), read right after tapDog. */
  lastDogHit: ScheduledHit = null
  /** Last recorded pane / present tap sound (null = none played, e.g. not decoded yet). */
  lastTapSample: { key: string; rate: number } | null = null

  constructor(
    private events: CardEvents,
    assetRefs: ContentAssetRef[] | undefined,
    onMeterFull: () => void
  ) {
    // Resolve signed URLs up front so the first tap only has to fetch + decode.
    this.urls = resolveSongUrls(assetRefs)
    // iOS Safari: keep retrying the resume on touchend / click until the context runs.
    this.unsubs.push(installGestureUnlock(this.song))
    this.unsubs.push(
      events.on('lightsOn', () => this.begin()),
      events.on('toggleSinger', (id, on) => this.song.setSinger(id, on)),
      events.on('tapOrnament', (id) => {
        this.song.playOrnament(ORNAMENT_TO_SONG[id])
      }),
      events.on('tapDog', () => this.tapDog()),
      // Presents and baubles land on the next eighth like ornaments; a pane knock plays at once.
      // Panes and presents are recorded samples (random variant, ±4 % pitch); baubles stay procedural.
      events.on('tapProp', (kind, index) => {
        if (kind === 'bauble') {
          this.song.playVoice(baubleVoice(index, tapPropCount(kind)), true)
          return
        }
        const hit = this.song.playTapSample(kind, kind !== 'pane')
        this.lastTapSample = hit ? { key: hit.key, rate: Math.round(hit.playbackRate * 1000) / 1000 } : null
      }),
      this.song.onBeat((beatInLoop) => events.onBeat(beatInLoop)),
      this.song.onMeterFull(onMeterFull)
    )
  }

  private preloaded = false

  /** The preloader fetches and decodes every sound; lights-on then only starts the loops. */
  usePreloadedAudio(): void {
    this.preloaded = true
  }

  /** Re-resolve audio pins (only matters before the song has started). */
  setAssetRefs(assetRefs: ContentAssetRef[] | undefined): void {
    if (!this.started) this.urls = resolveSongUrls(assetRefs)
  }

  isSinging(id: SingerId): boolean {
    return this.song.isSinging(id)
  }

  /** Game paused: the song (and its clock) freezes; singers keep their on/off state. */
  pause(): void {
    this.song.pause()
    this.events.pauseClock()
  }

  resume(): void {
    this.events.resumeClock()
    this.song.resume()
  }

  dispose(): void {
    for (const u of this.unsubs) u()
    this.unsubs = []
    this.song.dispose()
  }

  /** Runs synchronously inside the lights-on tap: unlock first, then load in the background. */
  private begin(): void {
    if (this.started) return
    this.started = true
    void this.song.unlock()
    if (this.preloaded) {
      // preloader.ts already decoded what it could; the rest joins through song.addBuffer().
      this.song.startNow()
      return
    }
    this.loading = true
    this.progress = 0
    void (async () => {
      try {
        const urls = await this.urls
        await this.song.start(urls, (p) => {
          this.progress = p
        })
        this.failed = !this.song.isRunning()
      } catch (err) {
        console.warn('[CardMusic] music failed to start', err)
        this.failed = true
      } finally {
        this.loading = false
      }
    })()
  }

  private tapDog(): void {
    this.dogTaps++
    if (dogTapIsHowl(this.dogTaps, this.song.singerCount())) {
      const howl = this.song.mokaHowl()
      if (howl) {
        this.lastDogSound = 'howl'
        this.lastDogHit = howl
        return
      }
    }
    this.lastDogHit = this.song.mokaBark()
    this.lastDogSound = 'bark'
  }
}

async function resolveSongUrls(assetRefs: ContentAssetRef[] | undefined): Promise<SongAudioUrls> {
  const out: SongAudioUrls = {}
  const keys = Object.keys(AUDIO_PIN_IDS) as AudioKey[]
  await Promise.all(
    keys.map(async (key) => {
      const url = getContentAssetRef(assetRefs, AUDIO_PIN_IDS[key])?.url
      if (!url) return
      try {
        out[key] = await resolveStorageUrl(url)
      } catch (err) {
        console.warn('[CardMusic] could not resolve "' + key + '"; trying it as-is.', err)
        out[key] = url
      }
    })
  )
  return out
}
