import type * as BABYLON from '@babylonjs/core'
import * as GUI from '@babylonjs/gui'

import { LineBag, PRELOAD_LINES, type FinishState } from './preload-logic'
const FONT = 'Georgia, "Times New Roman", serif'
const WHITE = '#ffffff'
/** Bar width as a share of the card (view) width. */
const BAR_WIDTH = 0.35
/** Same line weight as the tap-hint hand (pointer-icon.ts: 2.5 / 60 of an icon 4.5% of the card high). */
const HAND_STROKE_PER_H = (2.5 / 60) * 0.045
const LINE_SECONDS = 2.6
/** Text box width as a share of the view; longer lines wrap to two, centred. */
const LINE_MAX_WIDTH = 0.86
const LINE_FADE = 0.3

export type PreloadHudState = {
  /** Real progress over every file, 0..1, never decreasing. */
  progress: number
  /** End-of-loading timeline (preloadFinish): bar fill / fade, black opacity. */
  finish: FinishState
}

/**
 * Pure black start screen with a thin white loading bar and one silly line in the centre. Its own
 * GUI layer, created after the card's other GUI so it draws over them; never hit-testable. The
 * card's meshes are hidden separately (preloader.ts camera mask) so nothing shows on frame one.
 */
export class PreloadHud {
  private ui: GUI.AdvancedDynamicTexture
  private black: GUI.Rectangle
  private line: GUI.TextBlock
  private box: GUI.Container
  private outline: GUI.Rectangle
  private fill: GUI.Rectangle
  private bag = new LineBag(PRELOAD_LINES)
  private lineT = 0
  private shown = 0
  /** Shown fill when loading ended (start of the glide to 100 %). */
  private finishFrom = -1
  private gone = false

  constructor(scene: BABYLON.Scene) {
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI('preloadUI', true, scene)

    this.black = new GUI.Rectangle('preloadBlack')
    this.black.width = 1
    this.black.height = 1
    this.black.thickness = 0
    this.black.background = '#000000'
    this.setup(this.black)

    this.line = new GUI.TextBlock('preloadLine', this.bag.next())
    this.line.fontFamily = FONT
    this.line.fontStyle = 'italic'
    this.line.color = WHITE
    this.line.alpha = 0
    this.line.textWrapping = GUI.TextWrapping.WordWrap
    this.line.textHorizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_CENTER
    // Bottom-aligned: one line sits just above the bar; a wrapped second line grows upward.
    this.line.textVerticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_BOTTOM
    this.setup(this.line)

    this.box = new GUI.Container('preloadBar')
    this.setup(this.box)
    this.outline = new GUI.Rectangle('preloadBarOutline')
    this.outline.color = WHITE
    this.outline.background = ''
    this.outline.isHitTestVisible = false
    this.box.addControl(this.outline)
    this.fill = new GUI.Rectangle('preloadBarFill')
    this.fill.thickness = 0
    this.fill.background = WHITE
    this.fill.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT
    this.fill.isHitTestVisible = false
    this.fill.isVisible = false
    this.box.addControl(this.fill)
  }

  /** Babylon layer of this GUI (preloader.ts keeps it above the card's own GUI). */
  get layer(): BABYLON.Layer | null {
    return this.ui.layer
  }

  /** The black has fully lifted. */
  isGone(): boolean {
    return this.gone
  }

  update(dt: number, s: PreloadHudState): void {
    if (this.isGone()) return
    const { width: w, height: h } = this.ui.getSize()
    if (w <= 0 || h <= 0) return
    const f = s.finish

    // Real progress, eased so a big file doesn't snap; it only ever moves forward. Once loading is
    // over the bar glides from where it was to 100 % (preloadFinish timeline).
    if (f.step === 'loading') {
      this.shown = Math.max(this.shown, this.shown + (s.progress - this.shown) * (1 - Math.exp(-8 * dt)))
      if (s.progress - this.shown < 0.002) this.shown = Math.max(this.shown, s.progress)
    } else {
      if (this.finishFrom < 0) this.finishFrom = this.shown
      this.shown = this.finishFrom + (1 - this.finishFrom) * f.fillToFull
    }

    const barAlpha = f.barAlpha
    this.black.alpha = f.blackAlpha
    if (f.step === 'ready') {
      this.gone = true
      this.black.isVisible = false
      this.box.isVisible = false
      this.line.isVisible = false
      return
    }

    // One line at a time, soft fade between them, random order without repeats. While the bar
    // finishes, the current line stays fully shown instead of swapping.
    this.lineT += dt
    if (f.step !== 'loading' && this.lineT > LINE_FADE && this.lineT <= LINE_SECONDS - LINE_FADE + dt) {
      this.lineT = Math.min(this.lineT, LINE_SECONDS - LINE_FADE)
    }
    if (this.lineT >= LINE_SECONDS) {
      this.lineT -= LINE_SECONDS
      this.line.text = this.bag.next()
    }
    const lineAlpha = Math.max(0, Math.min(1, this.lineT / LINE_FADE, (LINE_SECONDS - this.lineT) / LINE_FADE))

    const stroke = Math.max(1, HAND_STROKE_PER_H * h)
    const barW = Math.round(BAR_WIDTH * w)
    const barH = Math.max(8, Math.round(h * 0.014))
    const inset = stroke + Math.max(1, stroke * 0.75)
    const fillH = Math.max(2, barH - 2 * inset)
    const fontSize = Math.max(12, Math.round(h * 0.026))

    this.box.isVisible = barAlpha > 0.01
    this.box.alpha = barAlpha
    this.box.widthInPixels = barW
    this.box.heightInPixels = barH
    this.outline.thickness = stroke
    this.outline.cornerRadius = barH / 2
    this.fill.isVisible = this.shown > 0.001
    this.fill.leftInPixels = inset
    this.fill.heightInPixels = fillH
    this.fill.widthInPixels = Math.max(fillH, this.shown * (barW - 2 * inset))
    this.fill.cornerRadius = fillH / 2

    this.line.isVisible = this.box.isVisible
    this.line.alpha = barAlpha * lineAlpha
    this.line.fontSize = fontSize
    this.line.lineSpacing = Math.round(fontSize * 0.2)
    this.line.widthInPixels = Math.round(LINE_MAX_WIDTH * w)
    // Room for two lines; its bottom edge stays a clear gap above the bar.
    const lineBoxH = Math.round(fontSize * 3.2)
    this.line.heightInPixels = lineBoxH
    this.line.topInPixels = -(barH / 2 + h * 0.025 + lineBoxH / 2)
  }

  snapshot(): Record<string, unknown> {
    return {
      black: this.black.isVisible,
      blackAlpha: Math.round(this.black.alpha * 100) / 100,
      barAlpha: Math.round(this.box.alpha * 100) / 100,
      shownProgress: Math.round(this.shown * 100) / 100,
      gone: this.isGone(),
    }
  }

  dispose(): void {
    this.ui.dispose()
  }

  private setup(c: GUI.Control): void {
    c.isHitTestVisible = false
    c.isPointerBlocker = false
    this.ui.addControl(c)
  }
}
