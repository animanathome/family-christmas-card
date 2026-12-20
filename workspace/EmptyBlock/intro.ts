import * as BABYLON from '@babylonjs/core'
import * as GUI from '@babylonjs/gui'

const DARK_COLOR = '#0a0604'
const DARK_ALPHA = 0.9
const FADE_SECONDS = 0.15
const PROMPT_TEXT = 'Tap to turn on the lights and music'

/**
 * Dark room + glowing prompt. The first tap calls `onLightsOn` synchronously (which creates the
 * audio context and starts the music), then the dark fades in 150 ms. Mouse taps use pointerup;
 * touch taps use the native touchend / click, which iOS Safari accepts as an audio-unlocking gesture.
 */
export class IntroOverlay {
  private ui: GUI.AdvancedDynamicTexture
  private overlay: GUI.Rectangle
  private prompt: GUI.TextBlock
  private time = 0
  private fadeT = -1
  private done = false

  constructor(
    scene: BABYLON.Scene,
    private onLightsOn: () => void,
    /** Taps are ignored while this is true (game paused). */
    private isBlocked: () => boolean = () => false
  ) {
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI('introUI', true, scene)
    this.ui.idealHeight = 756

    this.overlay = new GUI.Rectangle('introOverlay')
    this.overlay.width = 1
    this.overlay.height = 1
    this.overlay.thickness = 0
    this.overlay.background = DARK_COLOR
    this.overlay.alpha = DARK_ALPHA
    this.overlay.isPointerBlocker = true
    this.ui.addControl(this.overlay)

    this.prompt = new GUI.TextBlock('introPrompt', PROMPT_TEXT)
    this.prompt.color = '#ffe2a0'
    this.prompt.fontSize = 44
    this.prompt.fontFamily = 'Georgia, "Times New Roman", serif'
    this.prompt.fontStyle = 'italic'
    this.prompt.shadowColor = '#ffb347'
    this.prompt.shadowBlur = 28
    this.prompt.isHitTestVisible = false
    this.ui.addControl(this.prompt)

    this.prompt.textWrapping = true
    this.prompt.width = 0.9

    // Mouse / pen: Babylon's pointerup is fine. Touch: iOS Safari only unlocks audio from touchend /
    // click, so lights (and the music) start from the native event; pointerup only arms a fallback
    // for environments that never send touchend.
    this.overlay.onPointerUpObservable.add(() => {
      if (this.isBlocked() || this.done) return
      if (this.lastPointerType === 'touch') this.touchFallback = 0
      else this.turnOn()
    })
    if (typeof window !== 'undefined') {
      this.host = window
      this.host.addEventListener('pointerdown', this.onPointerDown, { capture: true, passive: true })
      this.host.addEventListener('touchend', this.onNativeTap, { capture: true, passive: true })
      this.host.addEventListener('click', this.onNativeTap, { capture: true, passive: true })
    }
  }

  private host: Window | null = null
  private lastPointerType = ''
  /** Seconds since a touch pointerup that has no touchend yet (-1 = none). */
  private touchFallback = -1

  private onPointerDown = (ev: Event): void => {
    this.lastPointerType = (ev as PointerEvent).pointerType ?? ''
  }

  /** Native touchend / click: a real user gesture on every browser, so audio can start here. */
  private onNativeTap = (): void => {
    if (!this.done && !this.isBlocked()) this.turnOn()
  }

  isDone(): boolean {
    return this.done
  }
  /** Same path as a tap (used by tests / jump points). */
  turnOn(): void {
    if (this.done) return
    this.done = true
    this.touchFallback = -1
    this.fadeT = 0
    this.overlay.isPointerBlocker = false
    this.overlay.isHitTestVisible = false
    this.prompt.isVisible = false
    this.onLightsOn()
  }

  update(dt: number): void {
    this.time += dt
    if (!this.done) {
      // Soft breathing glow on the prompt.
      const p = 0.5 + 0.5 * Math.sin(this.time * 2.6)
      this.prompt.alpha = 0.65 + 0.35 * p
      this.prompt.shadowBlur = 18 + 22 * p
      if (this.touchFallback >= 0) {
        this.touchFallback += dt
        if (this.touchFallback > 0.4 && !this.isBlocked()) this.turnOn()
      }
      return
    }
    if (this.fadeT < 0) return
    this.fadeT += dt
    const k = Math.min(1, this.fadeT / FADE_SECONDS)
    this.overlay.alpha = DARK_ALPHA * (1 - k)
    if (k >= 1) {
      this.overlay.isVisible = false
      this.fadeT = -1
    }
  }

  dispose(): void {
    if (this.host) {
      this.host.removeEventListener('pointerdown', this.onPointerDown, { capture: true })
      this.host.removeEventListener('touchend', this.onNativeTap, { capture: true })
      this.host.removeEventListener('click', this.onNativeTap, { capture: true })
      this.host = null
    }
    this.ui.dispose()
  }
}
