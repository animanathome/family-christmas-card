import type { ICanvasRenderingContext } from '@babylonjs/core'
import * as GUI from '@babylonjs/gui'

/**
 * Line-only pointer icon (thin white stroke, no fill) with a soft blurred dark halo hugging the line,
 * stroked from SVG path data straight into the GUI canvas every frame, so it stays crisp at any
 * size / device pixel ratio.
 */
const VIEW_BOX = { x: 4, y: 2, w: 56, h: 60 }
const STROKE = '#ffffff'
/** In viewBox units (scales with the icon): ~3.4 px at 7.5% of a 1080 px card. */
const STROKE_WIDTH = 2.5
/** Line never thinner than this, in screen px. */
const MIN_STROKE_PX = 2
/** Halo: a blurred dark copy of the line, extending HALO_SPREAD_PX past each side before the blur. */
const HALO_COLOR = 'rgba(0,0,0,0.45)'
const HALO_SPREAD_PX = 1.5
const HALO_BLUR_PX = 5
/** Device-px shift used to draw only the halo's shadow (the shape itself lands off canvas). */
const HALO_SHIFT = 10000
const PATHS = [
  'M21 38 V12 a4.5 4.5 0 0 1 9 0 V29 a4.5 4.5 0 0 1 9 0 v2 a4 4 0 0 1 8 0 v2 a3.5 3.5 0 0 1 7 0 v8 c0 10 -7 17 -16 17 h-4 c-5 0 -8.5 -2 -12 -6 l-8 -10 a3.5 3.5 0 0 1 5.2 -4.6 l4.8 4.6 Z',
  'M30 29 v5 M39 31 v4 M47 33 v3',
]
/** Fingertip hotspot in viewBox units. */
const TIP = { x: 25.5, y: 8 }

/** Width / height of the icon box. */
export const POINTER_ASPECT = VIEW_BOX.w / VIEW_BOX.h
/** Fingertip as a fraction of the icon box (0..1 from top-left). */
export const POINTER_TIP_U = (TIP.x - VIEW_BOX.x) / VIEW_BOX.w
export const POINTER_TIP_V = (TIP.y - VIEW_BOX.y) / VIEW_BOX.h

let cachedPaths: Path2D[] | null = null
function paths(): Path2D[] {
  if (!cachedPaths) cachedPaths = PATHS.map((d) => new Path2D(d))
  return cachedPaths
}

export class PointerIcon extends GUI.Control {
  constructor(name: string) {
    super(name)
    this.transformCenterX = POINTER_TIP_U
    this.transformCenterY = POINTER_TIP_V
    // Not drawn by the base control: pads the GUI invalidation rect so the halo never leaves trails.
    this.shadowColor = 'transparent'
    this.shadowBlur = HALO_BLUR_PX + HALO_SPREAD_PX * 2
  }

  protected _getTypeName(): string {
    return 'PointerIcon'
  }

  public override _draw(context: ICanvasRenderingContext): void {
    const ctx = context as unknown as CanvasRenderingContext2D
    const m = this._currentMeasure
    if (m.width <= 0 || m.height <= 0) return
    const k = m.height / VIEW_BOX.h
    const lineWidth = Math.max(STROKE_WIDTH, MIN_STROKE_PX / k)
    ctx.save()
    ctx.translate(m.left, m.top)
    ctx.scale(k, k)
    ctx.translate(-VIEW_BOX.x, -VIEW_BOX.y)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    // Halo: stroke a wider copy off canvas and keep only its blurred shadow, shifted back on top of
    // the line (shadow offsets ignore the transform), so it is soft with no hard outline.
    const base = ctx.getTransform()
    ctx.setTransform(new DOMMatrix().translateSelf(-HALO_SHIFT, 0).multiplySelf(base))
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = lineWidth + (HALO_SPREAD_PX * 2) / k
    ctx.shadowColor = HALO_COLOR
    ctx.shadowBlur = HALO_BLUR_PX
    ctx.shadowOffsetX = HALO_SHIFT
    ctx.shadowOffsetY = 0
    for (const p of paths()) ctx.stroke(p)
    ctx.setTransform(base)

    ctx.shadowBlur = 0
    ctx.shadowOffsetX = 0
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = STROKE
    ctx.lineWidth = lineWidth
    for (const p of paths()) ctx.stroke(p)
    ctx.restore()
  }
}
