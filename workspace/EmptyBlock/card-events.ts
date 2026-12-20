/**
 * The tiny interface between the card scene and the music engine (src/audio/, written separately).
 *
 * Scene → music:  lightsOn(), toggleSinger(id, on), tapOrnament(id), tapDog()
 * Music → scene:  cardEvents.onBeat(beatIndex)  — spawns the singers' floating notes from the real song clock.
 *
 * Until onBeat is called, the scene runs its own 110 BPM 3/4 clock. Once the music engine calls
 * onBeat, the local clock stands down (it resumes if no external beat arrives for 2 s).
 *
 * `lightsOn` fires inside the first tap's pointerup handler, which is a user-activation event on
 * every browser (touch too), so the music engine can create/resume its AudioContext there.
 */

export type SingerId = 'manu' | 'ambre' | 'lani' | 'marlo'
export type OrnamentId = 'ornTrumpet' | 'ornHorn' | 'ornViolin' | 'ornDrum' | 'ornXylophone'

export const SINGER_IDS: readonly SingerId[] = ['manu', 'ambre', 'lani', 'marlo']
export const ORNAMENT_IDS: readonly OrnamentId[] = [
  'ornTrumpet',
  'ornHorn',
  'ornViolin',
  'ornDrum',
  'ornXylophone',
]

/** Tappable things painted into a layer (tap-props.ts): presents, tree baubles, window panes. */
export type TapPropKind = 'present' | 'bauble' | 'pane'

export type CardEventMap = {
  lightsOn: []
  toggleSinger: [id: SingerId, on: boolean]
  tapOrnament: [id: OrnamentId]
  tapDog: []
  /** `index` picks the pitch (per present / per bauble on a pentatonic scale / per pane). */
  tapProp: [kind: TapPropKind, index: number]
}

type Listener<K extends keyof CardEventMap> = (...args: CardEventMap[K]) => void
type BeatListener = (beatIndex: number, source: 'external' | 'local') => void

export class CardEvents {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private listeners = new Map<keyof CardEventMap, Set<(...args: any[]) => void>>()
  private beatListeners = new Set<BeatListener>()
  private lastExternalBeatMs = -Infinity
  private pausedAtMs: number | null = null

  /** Subscribe to a scene event. Returns an unsubscribe function. */
  on<K extends keyof CardEventMap>(event: K, cb: Listener<K>): () => void {
    let set = this.listeners.get(event)
    if (!set) {
      set = new Set()
      this.listeners.set(event, set)
    }
    const s = set
    s.add(cb as (...args: unknown[]) => void)
    return () => {
      s.delete(cb as (...args: unknown[]) => void)
    }
  }

  /** Scene side: fire an event to every subscriber (errors in one listener never block the rest). */
  emit<K extends keyof CardEventMap>(event: K, ...args: CardEventMap[K]): void {
    const set = this.listeners.get(event)
    if (!set) return
    for (const cb of [...set]) {
      try {
        cb(...args)
      } catch (err) {
        console.warn('[CardEvents] listener for "' + event + '" threw', err)
      }
    }
  }

  /** Music engine side: call on every beat of the real song (beat 0 = first downbeat). */
  onBeat(beatIndex: number): void {
    this.lastExternalBeatMs = nowMs()
    this.dispatchBeat(beatIndex, 'external')
  }

  /** True while the music engine is driving the beat. */
  hasExternalClock(): boolean {
    return (this.pausedAtMs ?? nowMs()) - this.lastExternalBeatMs < EXTERNAL_CLOCK_TIMEOUT_MS
  }

  /** Pause: wall-clock time spent paused does not count towards the external-clock timeout. */
  pauseClock(): void {
    if (this.pausedAtMs === null) this.pausedAtMs = nowMs()
  }

  resumeClock(): void {
    if (this.pausedAtMs === null) return
    this.lastExternalBeatMs += nowMs() - this.pausedAtMs
    this.pausedAtMs = null
  }

  /** Scene side: listen to beats from whichever clock is active. */
  subscribeBeat(cb: BeatListener): () => void {
    this.beatListeners.add(cb)
    return () => this.beatListeners.delete(cb)
  }

  /** Scene side: local fallback clock tick (ignored while the external clock is live). */
  localBeat(beatIndex: number): void {
    if (this.hasExternalClock()) return
    this.dispatchBeat(beatIndex, 'local')
  }

  private dispatchBeat(beatIndex: number, source: 'external' | 'local'): void {
    for (const cb of [...this.beatListeners]) cb(beatIndex, source)
  }
}

const EXTERNAL_CLOCK_TIMEOUT_MS = 2000

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

/** The one bus for this card. Import it from the music engine. */
export const cardEvents = new CardEvents()
