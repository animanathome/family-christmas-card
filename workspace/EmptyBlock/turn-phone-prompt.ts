import * as BABYLON from '@babylonjs/core'
import type { ICanvasRenderingContext } from '@babylonjs/core'
import * as GUI from '@babylonjs/gui'

/** Taller than this (height / width) = phone portrait. iPad portrait 3:4 is 1.33, square 1. */
export const PORTRAIT_ASPECT_LIMIT = 1.5
const VEIL = 'rgba(12,8,20,0.72)'
const STROKE = '#ffffff'
const TEXT = 'Turn your phone sideways'
/** Same font as the intro prompt ("Tap to turn on the lights"). */
const FONT_FAMILY = 'Georgia, "Times New Roman", serif'
/** Icon box (240×240 units) as a fraction of the card width. */
const ICON_WIDTH_FRACTION = 0.45
const BOX = 240
/** Tap-hint hand (tap-hint.ts / pointer-icon.ts): icon height 4.5% of the card, stroke 2.5 of 60 units. */
const HAND_HEIGHT_FRACTION = 0.045
const HAND_MIN_PX = 24
const HAND_STROKE_PER_PX = 2.5 / 60
/** GUI roots hidden while the prompt shows (tap hand, edit buttons, music / mute button). */
const HIDDEN_UIS = ['tapHintUI', 'editUI', 'musicUI']
/** Intro text hidden too, so it does not sit under ours (the dark intro room stays). */
const HIDDEN_CONTROLS: Array<[ui: string, control: string]> = [['introUI', 'introPrompt']]

const UPRIGHT = { x: 34, y: 34, w: 76, h: 140 }
const SIDEWAYS = { x: 66, y: 130, w: 140, h: 76 }
const RADIUS = 14
const ARROW = ['M134 48 C168 50 190 72 192 104', 'M177 92 L192 107 L206 91']
/** Loop timing, seconds: fade in upright, turn, hold sideways, fade out. */
const CYCLE = { fadeIn: 0.4, turn: 1.2, hold: 1.0, fadeOut: 0.4 }
const CYCLE_SECONDS = CYCLE.fadeIn + CYCLE.turn + CYCLE.hold + CYCLE.fadeOut

/** True when a view of this size should ask the player to turn the phone. */
export function needsTurnPrompt(w: number, h: number): boolean {
  return w > 0 && h > 0 && h / w > PORTRAIT_ASPECT_LIMIT
}

type PhonePose = { cx: number; cy: number; angle: number; alpha: number }

/** The moving phone outline at loop time `t` (s): upright → sideways (90° clockwise), pause, repeat. */
export function phonePose(t: number): PhonePose {
  const u = ((t % CYCLE_SECONDS) + CYCLE_SECONDS) % CYCLE_SECONDS
  const a = { cx: UPRIGHT.x + UPRIGHT.w / 2, cy: UPRIGHT.y + UPRIGHT.h / 2 }
  const b = { cx: SIDEWAYS.x + SIDEWAYS.w / 2, cy: SIDEWAYS.y + SIDEWAYS.h / 2 }
  let k = 0
  let alpha = 1
  if (u < CYCLE.fadeIn) {
    alpha = u / CYCLE.fadeIn
  } else if (u < CYCLE.fadeIn + CYCLE.turn) {
    const s = (u - CYCLE.fadeIn) / CYCLE.turn
    k = s * s * (3 - 2 * s)
  } else {
    k = 1
    const out = u - (CYCLE.fadeIn + CYCLE.turn + CYCLE.hold)
    if (out > 0) alpha = 1 - out / CYCLE.fadeOut
  }
  return { cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, angle: (Math.PI / 2) * k, alpha }
}

let cachedArrow: Path2D[] | null = null
function arrowPaths(): Path2D[] {
  if (!cachedArrow) cachedArrow = ARROW.map((d) => new Path2D(d))
  return cachedArrow
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Thin white line icon, stroked as vector into the GUI canvas (like the tap-hint hand). */
class TurnPhoneIcon extends GUI.Control {
  /** Loop time; null draws the still icon (reduced motion). */
  time: number | null = null
  /** Stroke width in screen px. */
  strokePx = 2

  protected _getTypeName(): string {
    return 'TurnPhoneIcon'
  }

  public override _draw(context: ICanvasRenderingContext): void {
    const ctx = context as unknown as CanvasRenderingContext2D
    const m = this._currentMeasure
    if (m.width <= 0 || m.height <= 0) return
    const k = Math.min(m.width, m.height) / BOX
    ctx.save()
    ctx.translate(m.left + (m.width - BOX * k) / 2, m.top + (m.height - BOX * k) / 2)
    ctx.scale(k, k)
    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = STROKE
    ctx.lineWidth = this.strokePx / k
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    // Dotted upright phone (where it is now).
    ctx.setLineDash([1, 13])
    roundRect(ctx, UPRIGHT.x, UPRIGHT.y, UPRIGHT.w, UPRIGHT.h, RADIUS)
    ctx.stroke()
    ctx.setLineDash([])
    for (const p of arrowPaths()) ctx.stroke(p)
    if (this.time === null) {
      roundRect(ctx, SIDEWAYS.x, SIDEWAYS.y, SIDEWAYS.w, SIDEWAYS.h, RADIUS)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(190, 158)
      ctx.lineTo(190, 178)
      ctx.stroke()
    } else {
      // Solid phone in upright local coords; rotating 90° clockwise lands it on the sideways rect,
      // its button line (local x ±10, y −54) on M190 158 V178.
      const pose = phonePose(this.time)
      ctx.globalAlpha *= Math.max(0, Math.min(1, pose.alpha))
      ctx.translate(pose.cx, pose.cy)
      ctx.rotate(pose.angle)
      roundRect(ctx, -UPRIGHT.w / 2, -UPRIGHT.h / 2, UPRIGHT.w, UPRIGHT.h, RADIUS)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-10, -54)
      ctx.lineTo(10, -54)
      ctx.stroke()
    }
    ctx.restore()
  }
}

/**
 * "Turn your phone sideways": a dark veil over the whole card (frame included) while the view is
 * taller than PORTRAIT_ASPECT_LIMIT. Only hides other GUI and reports `isShowing()` for the tap
 * gates; song, snow and lights state carry on untouched. Create it after every other GUI layer.
 */
export class TurnPhonePrompt {
  private ui: GUI.AdvancedDynamicTexture
  private veil: GUI.Rectangle
  private icon: TurnPhoneIcon
  private label: GUI.TextBlock
  private observer: BABYLON.Observer<BABYLON.Scene> | null
  private shown = false
  private time = 0
  private shows = 0
  private hiddenControls: Array<{ control: GUI.Control; wasVisible: boolean }> = []

  constructor(private scene: BABYLON.Scene) {
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI('turnPhoneUI', true, scene)
    this.ui.isForeground = true

    this.veil = new GUI.Rectangle('turnPhoneVeil')
    this.veil.width = 1
    this.veil.height = 1
    this.veil.thickness = 0
    this.veil.background = VEIL
    this.veil.isPointerBlocker = true
    this.ui.addControl(this.veil)

    this.icon = new TurnPhoneIcon('turnPhoneIcon')
    this.icon.isHitTestVisible = false
    this.icon.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    this.ui.addControl(this.icon)

    this.label = new GUI.TextBlock('turnPhoneText', TEXT)
    this.label.color = STROKE
    this.label.fontFamily = FONT_FAMILY
    this.label.fontStyle = 'italic'
    this.label.isHitTestVisible = false
    this.label.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    this.label.textWrapping = true
    this.label.textVerticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    this.ui.addControl(this.label)

    this.ui.rootContainer.isVisible = false
    this.observer = scene.onBeforeRenderObservable.add(() => this.tick())
  }

  /** Live check (not last frame's), so a tap right after turning the phone is never swallowed. */
  isShowing(): boolean {
    const engine = this.scene.getEngine()
    return needsTurnPrompt(engine.getRenderWidth(), engine.getRenderHeight())
  }

  snapshot(): Record<string, unknown> {
    const engine = this.scene.getEngine()
    return { showing: this.shown, shows: this.shows, view: [engine.getRenderWidth(), engine.getRenderHeight()] }
  }

  dispose(): void {
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer)
    this.observer = null
    if (this.shown) this.setShown(false)
    this.ui.dispose()
  }

  private tick(): void {
    const show = this.isShowing()
    if (show !== this.shown) this.setShown(show)
    if (!show) return
    const dt = Math.min(0.1, Math.max(0, this.scene.getEngine().getDeltaTime() / 1000))
    this.time += dt
    this.layout()
  }

  private layout(): void {
    const { width: w, height: h } = this.ui.getSize()
    const box = Math.min(w * ICON_WIDTH_FRACTION, h * 0.5)
    const fontPx = Math.round(Math.max(16, Math.min(40, w * 0.06)))
    const gap = fontPx * 0.9
    const top = (h - (box + gap + fontPx * 1.4)) / 2
    this.icon.widthInPixels = box
    this.icon.heightInPixels = box
    this.icon.topInPixels = top
    this.icon.strokePx = (HAND_STROKE_PER_PX * Math.max(HAND_MIN_PX, HAND_HEIGHT_FRACTION * h))
    this.icon.time = prefersReducedMotion() ? null : this.time
    this.icon.markAsDirty()
    this.label.fontSize = fontPx
    this.label.widthInPixels = w * 0.9
    this.label.heightInPixels = fontPx * 2.8
    this.label.topInPixels = top + box + gap
  }

  private setShown(show: boolean): void {
    this.shown = show
    this.ui.rootContainer.isVisible = show
    for (const t of this.scene.textures) {
      if (t instanceof GUI.AdvancedDynamicTexture && HIDDEN_UIS.includes(t.name)) t.rootContainer.isVisible = !show
    }
    if (show) {
      this.shows++
      this.time = 0
      this.hiddenControls = []
      for (const [uiName, name] of HIDDEN_CONTROLS) {
        const ui = this.scene.textures.find((t) => t instanceof GUI.AdvancedDynamicTexture && t.name === uiName) as
          | GUI.AdvancedDynamicTexture
          | undefined
        const control = ui?.getControlByName(name)
        if (control) {
          this.hiddenControls.push({ control, wasVisible: control.isVisible })
          control.isVisible = false
        }
      }
      this.layout()
    } else {
      for (const h of this.hiddenControls) h.control.isVisible = h.wasVisible
      this.hiddenControls = []
    }
  }
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
