/**
 * Pure preload rules (no Babylon / DOM): which files count, how far loading is, retries, the
 * stall rule and the silly loading lines. preloader.ts loads; preload-hud.ts draws.
 */

export type PreloadKind = 'image' | 'video' | 'audio'
export type PreloadState = 'pending' | 'loaded' | 'failed'

export type PreloadItem = {
  id: string
  kind: PreloadKind
  /** Bytes from the pin (`size`); weights the progress bar. */
  bytes: number
  state: PreloadState
  /** 0..1 of a file still downloading (audio stream / video buffer); only ever grows. */
  partial: number
  attempts: number
}

/** Give up waiting only after this long without any file making progress. */
export const STALL_SECONDS = 25
/** One try plus two retries. */
export const LOAD_ATTEMPTS = 3
/** Weight of a file with no known size. */
const DEFAULT_BYTES = 250_000
/** A file still loading never counts as more than this share of itself. */
const PARTIAL_CAP = 0.95

export const PRELOAD_LINES: readonly string[] = [
  "Ambre is wiping the chocolate off Marlo's face…",
  'Manu is trying to get the Christmas lights to work…',
  "Lani's adjusting her hair for the 100th time in 2 minutes…",
  'Marlo is kicking the ball around the house…',
  'Moka is chewing on a stocking (again)…',
  'Manu is reading the fairy light manual…',
  'Ambre is adding just one more ornament…',
  'Lani is rolling her eyes at the song choice…',
  "Marlo is asking if it's Christmas yet…",
  'Moka ate the sheet music…',
]

/**
 * Tracks every file the card needs before the black screen lifts. Progress is the loaded share of
 * all bytes (finished files whole, downloading ones by their partial), and never goes backwards.
 * `now` is seconds on any monotonic clock; every change of a file counts as activity.
 */
export class PreloadTracker {
  private items = new Map<string, PreloadItem>()
  private inflight = new Map<string, number>()
  private shown = 0
  private lastActivity: number

  constructor(now: number) {
    this.lastActivity = now
  }

  /** Idempotent: re-adding keeps the state already reached. */
  add(id: string, kind: PreloadKind, bytes: number | undefined): void {
    if (this.items.has(id)) return
    const b = typeof bytes === 'number' && bytes > 0 ? bytes : DEFAULT_BYTES
    this.items.set(id, { id, kind, bytes: b, state: 'pending', partial: 0, attempts: 0 })
  }

  has(id: string): boolean {
    return this.items.has(id)
  }

  get(id: string): PreloadItem | undefined {
    return this.items.get(id)
  }

  /** A load of `id` started (several paths may load the same image). */
  begin(id: string, now: number): void {
    this.inflight.set(id, (this.inflight.get(id) ?? 0) + 1)
    this.lastActivity = now
  }

  noteAttempt(id: string, now: number): void {
    const it = this.items.get(id)
    if (it) it.attempts++
    this.lastActivity = now
  }

  /** Download progress of a pending file (0..1). Growth counts as activity. */
  notePartial(id: string, fraction: number, now: number): void {
    const it = this.items.get(id)
    if (!it || it.state !== 'pending') return
    const p = Math.min(PARTIAL_CAP, Math.max(0, fraction))
    if (p > it.partial) {
      it.partial = p
      this.lastActivity = now
    }
  }

  /** Any sign of life from the network (bytes arriving) without a measurable fraction. */
  noteActivity(now: number): void {
    this.lastActivity = now
  }

  /** A load of `id` ended. Failure counts only once no other load of it is still running. */
  end(id: string, ok: boolean, now: number): void {
    const left = Math.max(0, (this.inflight.get(id) ?? 1) - 1)
    this.inflight.set(id, left)
    const it = this.items.get(id)
    if (!it) return
    this.lastActivity = now
    if (ok) it.state = 'loaded'
    else if (left === 0 && it.state === 'pending') it.state = 'failed'
  }

  settled(id: string): boolean {
    const it = this.items.get(id)
    return !it || it.state !== 'pending'
  }

  allSettled(): boolean {
    return [...this.items.values()].every((i) => i.state !== 'pending')
  }

  /** Seconds since any file last made progress. */
  idleSeconds(now: number): number {
    return Math.max(0, now - this.lastActivity)
  }

  /** 0..1 share of all bytes loaded; never goes backwards. */
  progress(): number {
    const items = [...this.items.values()]
    const total = items.reduce((s, i) => s + i.bytes, 0)
    const done = items.reduce((s, i) => s + i.bytes * (i.state === 'pending' ? i.partial : 1), 0)
    const p = total > 0 ? done / total : 1
    this.shown = Math.max(this.shown, Math.min(1, p))
    return this.shown
  }

  totalBytes(): number {
    return [...this.items.values()].reduce((s, i) => s + i.bytes, 0)
  }

  snapshot(): Record<string, unknown> {
    const items = [...this.items.values()]
    return {
      progress: Math.round(this.progress() * 1000) / 1000,
      files: items.length,
      loaded: items.filter((i) => i.state === 'loaded').length,
      failed: items.filter((i) => i.state === 'failed').map((i) => i.id),
      pending: items.filter((i) => i.state === 'pending').map((i) => i.id),
      retried: items.filter((i) => i.attempts > 1).map((i) => i.id + ' x' + i.attempts),
    }
  }
}

/** The black screen lifts once every file settled, or when nothing made progress for STALL_SECONDS. */
export function loadingDone(allSettled: boolean, idleSeconds: number): boolean {
  return allSettled || idleSeconds >= STALL_SECONDS
}

/** The black screen stays up at least this long in total, so one line can be read. */
export const MIN_LOADING_SECONDS = 2.5
/** End of loading: bar glides to full, holds, fades with the line, short plain black, room fades in. */
export const BAR_FILL_SECONDS = 0.3
export const BAR_HOLD_SECONDS = 0.25
export const BAR_FADE_SECONDS = 0.3
export const BLACK_PAUSE_SECONDS = 0.2
export const ROOM_FADE_SECONDS = 0.8

export type FinishStep = 'loading' | 'filling' | 'full' | 'fadingOut' | 'black' | 'revealing' | 'ready'

export type FinishState = {
  step: FinishStep
  /** 0..1 blend of the shown bar fill toward 100 % (1 = full). */
  fillToFull: number
  /** Bar + line opacity. */
  barAlpha: number
  /** Opacity of the black over the dark room. */
  blackAlpha: number
  /** The dark room (and its GUI) may render under the black. */
  showRoom: boolean
  /** The lights-on tap may go through. */
  tapAllowed: boolean
}

/**
 * End-of-loading timeline. `elapsed` = seconds since the black screen appeared; `loadedAt` = elapsed
 * when loading finished (null while still loading). The sequence starts at max(loadedAt, 2.5 s).
 */
export function preloadFinish(elapsed: number, loadedAt: number | null): FinishState {
  const state: FinishState = {
    step: 'loading',
    fillToFull: 0,
    barAlpha: 1,
    blackAlpha: 1,
    showRoom: false,
    tapAllowed: false,
  }
  if (loadedAt === null) return state
  let t = elapsed - Math.max(loadedAt, MIN_LOADING_SECONDS)
  if (t < 0) return state
  if (t < BAR_FILL_SECONDS) return { ...state, step: 'filling', fillToFull: smoothstep(t / BAR_FILL_SECONDS) }
  state.fillToFull = 1
  t -= BAR_FILL_SECONDS
  if (t < BAR_HOLD_SECONDS) return { ...state, step: 'full' }
  t -= BAR_HOLD_SECONDS
  if (t < BAR_FADE_SECONDS) return { ...state, step: 'fadingOut', barAlpha: 1 - smoothstep(t / BAR_FADE_SECONDS) }
  state.barAlpha = 0
  t -= BAR_FADE_SECONDS
  if (t < BLACK_PAUSE_SECONDS) return { ...state, step: 'black' }
  t -= BLACK_PAUSE_SECONDS
  state.showRoom = true
  state.tapAllowed = true
  if (t < ROOM_FADE_SECONDS) return { ...state, step: 'revealing', blackAlpha: 1 - smoothstep(t / ROOM_FADE_SECONDS) }
  return { ...state, step: 'ready', blackAlpha: 0 }
}

function smoothstep(p: number): number {
  const x = Math.max(0, Math.min(1, p))
  return x * x * (3 - 2 * x)
}

/**
 * Run `attempt` up to `attempts` times; a throw or a null result counts as a failure.
 * Resolves null when every try failed (the caller falls back), never rejects.
 */
export async function withRetry<T>(
  attempt: (n: number) => Promise<T | null>,
  opts: {
    attempts?: number
    delayMs?: (n: number) => number
    sleep?: (ms: number) => Promise<void>
    onAttempt?: (n: number) => void
    /** Stop early (e.g. disposed). */
    cancelled?: () => boolean
  } = {}
): Promise<T | null> {
  const attempts = opts.attempts ?? LOAD_ATTEMPTS
  const delay = opts.delayMs ?? ((n: number) => 400 * n)
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  for (let n = 1; n <= attempts; n++) {
    if (opts.cancelled?.()) return null
    opts.onAttempt?.(n)
    try {
      const out = await attempt(n)
      if (out !== null && out !== undefined) return out
    } catch {
      /* counted as a failed try */
    }
    if (n < attempts) await sleep(delay(n))
  }
  return null
}

/** Random order, no line twice in a row (also across reshuffles), every line once per round. */
export class LineBag {
  private bag: number[] = []
  private last = -1

  constructor(
    private lines: readonly string[],
    private rng: () => number = Math.random
  ) {}

  next(): string {
    if (this.lines.length === 0) return ''
    if (this.bag.length === 0) this.refill()
    const i = this.bag.pop() as number
    this.last = i
    return this.lines[i]
  }

  private refill(): void {
    const order = this.lines.map((_, i) => i)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    // pop() takes from the end: keep the previous line away from the first pick.
    if (order.length > 1 && order[order.length - 1] === this.last) {
      ;[order[0], order[order.length - 1]] = [order[order.length - 1], order[0]]
    }
    this.bag = order
  }
}
