/**
 * iOS Safari audio helpers.
 *
 * 1. Safari only lets an AudioContext start from touchend / click / mouseup / keydown. Babylon's
 *    pointer handlers run on `pointerup`, which Safari does not always treat as an unlocking
 *    gesture, so the context stays 'suspended' forever (seen on iPhone 13 / 15 while Android
 *    Chrome ran fine). `installGestureUnlock` re-tries the resume on every real gesture until the
 *    context runs, and again after an interruption (phone call, tab switch).
 * 2. Web Audio is muted by the iPhone ringer switch unless the page's audio session is 'playback'
 *    (Safari 16.4+, `navigator.audioSession`). Other browsers have no such property.
 */

export type GestureUnlockTarget = {
  /** Resume the context if it exists and is not running. Must be cheap when already running. */
  resumeOnGesture(trusted?: boolean): void
}

/** Events Safari / Chrome accept as user activation for audio. Capture phase, so nothing can swallow them. */
export const UNLOCK_GESTURE_EVENTS = ['touchend', 'pointerup', 'mouseup', 'click', 'keydown'] as const

export function installGestureUnlock(target: GestureUnlockTarget, host: Window | undefined = defaultWindow()): () => void {
  if (!host) return () => {}
  const handler = (ev: Event): void => {
    // isTrusted is false for script-dispatched events (some test harnesses): Safari never unlocks audio from those.
    target.resumeOnGesture(ev.isTrusted)
    playSilentMediaElement(host)
  }
  for (const type of UNLOCK_GESTURE_EVENTS) host.addEventListener(type, handler, { capture: true, passive: true })
  return () => {
    for (const type of UNLOCK_GESTURE_EVENTS) host.removeEventListener(type, handler, { capture: true })
  }
}

const playedHosts = new WeakSet<Window>()

/** One-shot silent WAV (8 kHz, 16-bit mono, 80 samples) as a data URI. */
function silentWavUri(): string {
  const samples = 80
  const bytes = new Uint8Array(44 + samples * 2)
  const view = new DataView(bytes.buffer)
  const tag = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i)
  }
  tag(0, 'RIFF')
  view.setUint32(4, 36 + samples * 2, true)
  tag(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 8000, true)
  view.setUint32(28, 16000, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, samples * 2, true)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return 'data:audio/wav;base64,' + btoa(bin)
}

/**
 * iOS < 16.4 (no navigator.audioSession): playing an HTMLAudioElement inside a gesture moves the page
 * to the playback category, so Web Audio is no longer muted by the ringer switch. Once per page.
 */
export function playSilentMediaElement(host: Window | undefined = defaultWindow()): void {
  if (!host || playedHosts.has(host) || typeof host.Audio !== 'function') return
  try {
    const el = new host.Audio(silentWavUri())
    el.volume = 0.01
    const p = el.play()
    if (p && typeof p.then === 'function') {
      p.then(() => playedHosts.add(host), () => undefined)
    } else {
      playedHosts.add(host)
    }
  } catch {
    /* ignore */
  }
}

type AudioSessionNavigator =Navigator & { audioSession?: { type: string } }

/** Make Web Audio play with the iPhone ringer switch on silent. Returns the type now set, or null. */
export function useAudioSessionPlayback(nav: Navigator | undefined = defaultNavigator()): string | null {
  const session = (nav as AudioSessionNavigator | undefined)?.audioSession
  if (!session) return null
  try {
    session.type = 'playback'
    return session.type
  } catch {
    return null
  }
}

function defaultWindow(): Window | undefined {
  return typeof window === 'undefined' ? undefined : window
}

function defaultNavigator(): Navigator | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator
}
