import * as BABYLON from '@babylonjs/core'
import * as GUI from '@babylonjs/gui'

import { FinaleTitle } from './finale-title'
import { BAND_FRACTION, BAND_MAX_CSS, BAND_MIN_CSS } from './frame-nine-slice'

/** Gap between the frame's inner edge and the mute button (ideal px). */
const MUTE_GAP = 10

const IDEAL_HEIGHT = 756
const SERIF = 'Georgia, "Times New Roman", serif'
const CREAM = '#fff1c9'
const GOLD = '#ffd97a'
const PANEL_BG = 'rgba(28,12,6,0.5)'
const PANEL_LINE = 'rgba(255,226,160,0.6)'

/** Finale timeline, seconds. */
const TITLE_IN = 1.2
const TITLE_HOLD_END = 4.8
const TITLE_OUT_END = 6.4
const FINALE_END = 7.5
/** Title sits in the wall space above the family's heads (ideal px from centre). */
const TITLE_OFFSET_Y = -245
const SPARKLE_COUNT = 34

/** Song progress is not drawn (no meter); only the loading state drives the HUD. */
type HudState = { loading: boolean; progress: number; failed: boolean }

type Flake = {
  c: GUI.Ellipse
  x: number
  y: number
  vx: number
  vy: number
  size: number
  delay: number
  life: number
  t: number
  phase: number
  sparkle: boolean
}

/** Mute button (top-right), loading hint (bottom centre) and finale. No progress meter. */
export class MusicHud {
  private ui: GUI.AdvancedDynamicTexture
  private muteButton: GUI.Button
  private muteSlash: GUI.Rectangle
  private loadingText: GUI.TextBlock
  private title: FinaleTitle
  private flakes: Flake[] = []
  private time = 0
  private shown = false
  private loadingAlpha = 0
  private finaleT = -1
  private finaleDoneFired = false
  finaleCount = 0

  constructor(
    private scene: BABYLON.Scene,
    private onToggleMute: () => boolean,
    private onFinaleDone: () => void,
    /** The 'title' layout group node: edit mode moves / scales the finale title through it. */
    titleParent: BABYLON.TransformNode | null = null
  ) {
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI('musicUI', true, scene)
    this.ui.idealHeight = IDEAL_HEIGHT

    // ── Mute button.
    this.muteButton = new GUI.Button('muteButton')
    this.muteButton.width = '42px'
    this.muteButton.height = '42px'
    this.muteButton.cornerRadius = 21
    this.muteButton.thickness = 1
    this.muteButton.color = PANEL_LINE
    this.muteButton.background = PANEL_BG
    this.muteButton.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_RIGHT
    this.muteButton.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    this.muteButton.left = '-14px'
    this.muteButton.top = '14px'
    this.muteButton.isPointerBlocker = true
    this.muteButton.isVisible = false
    const note = new GUI.TextBlock('muteIcon', '♫')
    note.fontSize = 22
    note.color = CREAM
    note.isHitTestVisible = false
    this.muteButton.addControl(note)
    this.muteSlash = new GUI.Rectangle('muteSlash')
    this.muteSlash.width = '28px'
    this.muteSlash.height = '3px'
    this.muteSlash.thickness = 0
    this.muteSlash.background = CREAM
    this.muteSlash.rotation = -Math.PI / 4
    this.muteSlash.isHitTestVisible = false
    this.muteSlash.isVisible = false
    this.muteButton.addControl(this.muteSlash)
    this.muteButton.onPointerUpObservable.add(() => {
      const muted = this.onToggleMute()
      this.muteSlash.isVisible = muted
      this.muteButton.alpha = muted ? 0.75 : 1
    })
    this.ui.addControl(this.muteButton)

    // ── Loading hint (bottom centre).
    this.loadingText = new GUI.TextBlock('musicLoading', 'Tuning up the carol…')
    this.loadingText.fontFamily = SERIF
    this.loadingText.fontStyle = 'italic'
    this.loadingText.fontSize = 18
    this.loadingText.color = CREAM
    this.loadingText.shadowColor = 'rgba(0,0,0,0.6)'
    this.loadingText.shadowBlur = 6
    this.loadingText.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_BOTTOM
    this.loadingText.textVerticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_BOTTOM
    this.loadingText.top = '-16px'
    this.loadingText.height = '30px'
    this.loadingText.alpha = 0
    this.loadingText.isHitTestVisible = false
    this.ui.addControl(this.loadingText)

    // ── Finale title lockup (world-space, see finale-title.ts).
    this.title = new FinaleTitle(scene, titleParent)
  }

  /** Edit mode: show the finale title at full opacity so it can be placed (update() is paused). */
  setTitleEditing(on: boolean): void {
    this.title.setPinned(on)
  }

  isTitleEditing(): boolean {
    return this.title.isPinned()
  }

  /** Reveal the mute button once the lights are on. */
  show(): void {
    this.shown = true
    this.muteButton.isVisible = true
  }

  isFinalePlaying(): boolean {
    return this.finaleT >= 0
  }

  playFinale(): void {
    if (this.finaleT >= 0) return
    this.finaleT = 0
    this.finaleDoneFired = false
    this.finaleCount++
    this.title.show()
    this.spawnFlakes()
  }

  /** Keep the mute button just inside the frame band (band = 7% of the shorter side, clamped in CSS px). */
  private placeMuteButton(): void {
    const size = this.ui.getSize()
    if (size.height <= 0 || size.width <= 0) return
    const engine = this.scene.getEngine()
    const canvas = engine.getRenderingCanvas() as HTMLCanvasElement | null
    const dpr = canvas && canvas.clientWidth > 0 ? engine.getRenderWidth() / canvas.clientWidth : 1
    const short = Math.min(size.width, size.height)
    const bandDev = Math.min(Math.max(short * BAND_FRACTION, BAND_MIN_CSS * dpr), BAND_MAX_CSS * dpr)
    const inset = Math.round(bandDev / (size.height / IDEAL_HEIGHT) + MUTE_GAP) + 'px'
    if (this.muteButton.top !== inset) {
      this.muteButton.top = inset
      this.muteButton.left = '-' + inset
    }
  }

  update(dt: number, s: HudState): void {
    this.time += dt
    this.placeMuteButton()
    if (!this.shown) return

    // Loading hint: fades in only if decoding takes a moment.
    const wantLoading = s.loading && this.time > 0
    const target = wantLoading ? 0.85 : 0
    this.loadingAlpha += (target - this.loadingAlpha) * (1 - Math.exp(-4 * dt))
    this.loadingText.alpha = this.loadingAlpha
    if (s.failed) {
      this.loadingText.text = ''
    } else if (s.loading || this.loadingAlpha > 0.01) {
      const pct = Math.round((s.loading ? s.progress : 1) * 100)
      this.loadingText.text = 'Tuning up the carol… ' + pct + '%'
    }
    this.loadingText.isVisible = this.loadingAlpha > 0.01

    this.updateFinale(dt)
  }

  dispose(): void {
    this.flakes = []
    this.title.dispose()
    this.ui.dispose()
  }

  private updateFinale(dt: number): void {
    if (this.finaleT < 0) return
    this.finaleT += dt
    const t = this.finaleT
    let a = 0
    if (t < TITLE_IN) a = smooth(t / TITLE_IN)
    else if (t < TITLE_HOLD_END) a = 1
    else if (t < TITLE_OUT_END) a = 1 - smooth((t - TITLE_HOLD_END) / (TITLE_OUT_END - TITLE_HOLD_END))
    this.title.update(dt, a, t / TITLE_IN)

    if (!this.finaleDoneFired && t >= TITLE_OUT_END) {
      this.finaleDoneFired = true
      this.onFinaleDone()
    }

    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i]
      f.t += dt
      const lt = f.t - f.delay
      if (lt < 0) {
        f.c.isVisible = false
        continue
      }
      if (lt > f.life) {
        f.c.dispose()
        this.flakes.splice(i, 1)
        continue
      }
      if (f.sparkle) {
        f.vy += 30 * dt
        f.vx *= Math.exp(-1.2 * dt)
        f.vy *= Math.exp(-1.2 * dt)
      }
      f.x += (f.vx + (f.sparkle ? 0 : 14 * Math.sin(lt * 1.6 + f.phase))) * dt
      f.y += f.vy * dt
      const p = lt / f.life
      const fade = Math.min(1, lt / 0.3) * (p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1)
      const tw = f.sparkle ? 0.55 + 0.45 * Math.sin(lt * 14 + f.phase) : 0.9
      f.c.isVisible = true
      f.c.alpha = fade * tw
      f.c.left = f.x - f.size / 2 + 'px'
      f.c.top = f.y - f.size / 2 + 'px'
    }

    if (t >= FINALE_END && this.flakes.length === 0) {
      this.finaleT = -1
      this.title.hide()
    }
  }

  private spawnFlakes(): void {
    const size = this.ui.getSize()
    const scale = size.height > 0 ? size.height / IDEAL_HEIGHT : 1
    const w = size.width / scale
    const cx = w / 2
    const cy = IDEAL_HEIGHT / 2 + TITLE_OFFSET_Y
    // No screen-wide snowfall: snow only falls in the garden, behind the window glass (snow.ts).
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const ang = Math.random() * Math.PI * 2
      const speed = 90 + Math.random() * 170
      this.flakes.push(
        this.makeFlake({
          x: cx + (Math.random() - 0.5) * 380,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed * 0.6 - 30,
          size: 3 + Math.random() * 4,
          delay: 0.2 + Math.random() * 0.9,
          life: 1.6 + Math.random() * 1.4,
          sparkle: true,
          color: Math.random() < 0.7 ? GOLD : '#fff6dc',
        })
      )
    }
  }

  private makeFlake(o: {
    x: number
    y: number
    vx: number
    vy: number
    size: number
    delay: number
    life: number
    sparkle: boolean
    color: string
  }): Flake {
    const c = new GUI.Ellipse('finaleFlake')
    c.width = o.size + 'px'
    c.height = o.size + 'px'
    c.thickness = 0
    c.background = o.color
    c.shadowColor = o.sparkle ? '#ffcf6b' : 'rgba(255,255,255,0.8)'
    c.shadowBlur = o.sparkle ? 8 : 3
    c.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT
    c.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    c.isHitTestVisible = false
    c.isVisible = false
    this.ui.addControl(c)
    const { color: _color, ...rest } = o
    return { c, ...rest, t: 0, phase: Math.random() * Math.PI * 2 }
  }
}

function smooth(p: number): number {
  const x = Math.max(0, Math.min(1, p))
  return x * x * (3 - 2 * x)
}
