import * as BABYLON from '@babylonjs/core'

import { createFinaleTitleMaterial, TWINKLE_COUNT } from './finale-title-material'
import { SCENE_H, SCENE_OVERSCALE, SCENE_W, sceneToWorld, towardCameraZ } from './scene-layout'
import { layoutScript, type Bounds } from './title-script-glyphs'

/**
 * Finale title lockup: "Merry Christmas" in gold-foil script over "from the family" in spaced
 * small caps, on a soft feathered dark plaque so it reads over the tree and the light wall.
 * Drawn once to a canvas and shown on a world-space plane, so it scales and frames with the
 * scene. A shine sweeps the script every few seconds (frozen while paused, off with reduced
 * motion). In edit mode it is a layout element ('title', card-layout.ts) shown at full opacity.
 * The shine and twinkles are composited by `finale-title-material.ts` from uniforms: the lockup,
 * its stroke mask and a star atlas are uploaded once (no per-frame canvas redraw / upload).
 */
export type TitleVariant = 'starlight' | 'holly'

/** Switch the lockup design here. */
export const TITLE_VARIANT: TitleVariant = 'starlight'

/** Lockup placement in scene px: centred over the tree, top of the ink at TOP_Y. */
const CENTER_X = 752
const TOP_Y = 80
/** Canvas px per scene px (texture sharpness). */
const PX_PER_SCENE = 2.0
/** Canvas px around the ink: room for the plaque's feathered edge. */
const MARGIN = 100
/** Script units → canvas px. */
const SCRIPT_SCALE = 1.22
/** Dark backing plaque: ink box grown by PLAQUE_PAD, edges feathered over ~PLAQUE_BLUR (canvas px). */
const PLAQUE_COLOR = 'rgba(20,24,11,0.52)'
const PLAQUE_PAD = 34
const PLAQUE_BLUR = 64
const PLAQUE_RADIUS = 70

const SHINE_FIRST = 1.0
const SHINE_PERIOD = 3.4
const SHINE_DURATION = 1.15
const SHINE_BAND = 150
/** Star atlas cell (canvas px): one twinkle per cell, drawn at full size with its glow. */
const STAR_CELL = 96
const TWINKLE_GLOW = 'rgba(255,200,90,0.9)'
const TWINKLE_GLOW_BLUR = 10
const TWINKLE_FILL = '#fff4cf'

type Style = {
  slant: number
  nibWidth: number
  nibAngle: number
  penWidth: number
  gold: [number, string][]
  outline: string
  outlineRadius: number
  shadow: string
  shadowBlur: number
  subFill: string | 'gold'
  subOutline: string
  ornament: 'star' | 'holly'
  twinkles: boolean
}

const STYLES: Record<TitleVariant, Style> = {
  starlight: {
    slant: 0.26,
    nibWidth: 34,
    nibAngle: 35,
    // Hairlines are never thinner than the pen: 5.4 canvas px = 2.7 scene px.
    penWidth: 5.4,
    gold: [
      [0, '#fff6cf'],
      [0.3, '#f8dc8a'],
      [0.58, '#e2ad45'],
      [0.8, '#a86d1b'],
      [1, '#d29a3a'],
    ],
    outline: '#1c0d03',
    outlineRadius: 4.4,
    shadow: 'rgba(8,3,1,0.95)',
    shadowBlur: 7,
    subFill: '#fff1d2',
    subOutline: 'rgba(18,8,2,0.96)',
    ornament: 'star',
    twinkles: true,
  },
  holly: {
    slant: 0.3,
    nibWidth: 36,
    nibAngle: 40,
    penWidth: 5.2,
    gold: [
      [0, '#fff0b8'],
      [0.28, '#f3cc6a'],
      [0.55, '#d0952e'],
      [0.8, '#8e5612'],
      [1, '#c58a2c'],
    ],
    outline: '#1c0d03',
    outlineRadius: 4.4,
    shadow: 'rgba(8,3,1,0.95)',
    shadowBlur: 7,
    subFill: 'gold',
    subOutline: 'rgba(18,8,2,0.96)',
    ornament: 'holly',
    twinkles: true,
  },
}

const SCRIPT_TEXT = 'Merry Christmas'
const SUB_TEXT = 'from the family'
const SUB_FONT_FAMILY = 'Georgia, "Times New Roman", "Noto Serif", "DejaVu Serif", serif'
const SUB_CAP = 82
const SUB_WEIGHT = 'bold'
const SUB_SMALL = 0.78
const SUB_TRACK = 0.17
/** Subline outline stroke (centred, so half of it sits outside the letters): ~2 scene px. */
const SUB_OUTLINE_W = 8
/** Twinkle stars in script units (placed in the empty space above lowercase letters). */
const TWINKLES: { x: number; y: number; r: number; phase: number }[] = [
  { x: 250, y: -190, r: 15, phase: 0 },
  { x: 372, y: -150, r: 9, phase: 1.7 },
  { x: 720, y: -200, r: 12, phase: 3.1 },
  { x: 960, y: -185, r: 16, phase: 4.4 },
  { x: 1075, y: -130, r: 9, phase: 2.3 },
  { x: -60, y: 70, r: 10, phase: 5.2 },
]

type Layout = {
  w: number
  h: number
  strokes: number[][]
  /** Script units → canvas. */
  ox: number
  oy: number
  ink: Bounds
  subBaseline: number
  subBottom: number
}

function computeLayout(style: Style): Layout {
  const { strokes, bounds } = layoutScript(SCRIPT_TEXT, style.slant)
  const s = SCRIPT_SCALE
  const inkW = (bounds.maxX - bounds.minX) * s
  const pad = MARGIN + style.nibWidth
  const w = Math.ceil(inkW + pad * 2)
  const ox = pad - bounds.minX * s
  const oy = MARGIN - bounds.minY * s
  const scriptBottom = oy + bounds.maxY * s
  const subBaseline = Math.round(scriptBottom + SUB_CAP * 0.95)
  const subBottom = subBaseline + SUB_CAP * 0.3
  const h = Math.ceil(subBottom + MARGIN)
  const ink: Bounds = {
    minX: ox + bounds.minX * s,
    maxX: ox + bounds.maxX * s,
    minY: oy + bounds.minY * s,
    maxY: scriptBottom,
  }
  return { w, h, strokes, ox, oy, ink, subBaseline, subBottom }
}

/** Plane centre in scene px (y down): the ink top sits at TOP_Y. */
function planeCentre(L: Layout): { x: number; y: number } {
  return { x: CENTER_X, y: TOP_Y - L.ink.minY / PX_PER_SCENE + L.h / PX_PER_SCENE / 2 }
}

/**
 * Default rect of the whole lockup (script + subline) in scene px: the edit-mode outline
 * and pick box of the 'title' layout element.
 */
export function titleSceneRect(variant: TitleVariant = TITLE_VARIANT): {
  left: number
  top: number
  width: number
  height: number
} {
  const L = computeLayout(STYLES[variant])
  const c = planeCentre(L)
  const left = c.x - L.w / PX_PER_SCENE / 2
  const top = c.y - L.h / PX_PER_SCENE / 2
  const pad = STYLES[variant].nibWidth / 2
  return {
    left: left + (L.ink.minX - pad) / PX_PER_SCENE,
    top: top + (L.ink.minY - pad) / PX_PER_SCENE,
    width: (L.ink.maxX - L.ink.minX + pad * 2) / PX_PER_SCENE,
    height: (L.subBottom - L.ink.minY + pad * 2) / PX_PER_SCENE,
  }
}

/** Feathered rounded dark plaque behind the lockup (shadow-blur trick, no ctx.filter needed). */
function drawPlaque(ctx: CanvasRenderingContext2D, L: Layout): void {
  const x = L.ink.minX - PLAQUE_PAD
  const y = L.ink.minY - PLAQUE_PAD
  const w = L.ink.maxX - L.ink.minX + PLAQUE_PAD * 2
  const h = L.subBottom - L.ink.minY + PLAQUE_PAD * 2
  const far = L.w * 2 + 100
  ctx.save()
  ctx.shadowColor = PLAQUE_COLOR
  ctx.shadowBlur = PLAQUE_BLUR
  ctx.shadowOffsetX = far
  ctx.fillStyle = '#000'
  const r = Math.min(PLAQUE_RADIUS, w / 2, h / 2)
  const l = x - far
  ctx.beginPath()
  ctx.moveTo(l + r, y)
  ctx.arcTo(l + w, y, l + w, y + h, r)
  ctx.arcTo(l + w, y + h, l, y + h, r)
  ctx.arcTo(l, y + h, l, y, r)
  ctx.arcTo(l, y, l + w, y, r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function makeCanvas(w: number, h: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, ctx: c.getContext('2d') as CanvasRenderingContext2D }
}

/** One-time upload of a finished canvas (mipmapped, clamped, straight alpha). */
function uploadCanvas(name: string, src: HTMLCanvasElement, scene: BABYLON.Scene): BABYLON.DynamicTexture {
  const tex = new BABYLON.DynamicTexture(name, { width: src.width, height: src.height }, scene, true)
  tex.hasAlpha = true
  tex.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE
  tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, src.width, src.height)
  ctx.drawImage(src, 0, 0)
  tex.update(true, false)
  return tex
}

function scriptPath(L: Layout): Path2D {
  const p = new Path2D()
  const s = SCRIPT_SCALE
  for (const st of L.strokes) {
    p.moveTo(L.ox + st[0] * s, L.oy + st[1] * s)
    for (let i = 2; i + 5 < st.length; i += 6) {
      p.bezierCurveTo(
        L.ox + st[i] * s,
        L.oy + st[i + 1] * s,
        L.ox + st[i + 2] * s,
        L.oy + st[i + 3] * s,
        L.ox + st[i + 4] * s,
        L.oy + st[i + 5] * s
      )
    }
  }
  return p
}

/** Broad-nib pen: sweep the centre-line along the nib, giving thick downstrokes and hairlines. */
function strokeNib(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  nibWidth: number,
  angleDeg: number,
  penWidth: number,
  color: string,
  dx = 0,
  dy = 0
): void {
  const a = (angleDeg * Math.PI) / 180
  const steps = Math.max(1, Math.ceil(nibWidth / 0.7))
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = penWidth
  ctx.strokeStyle = color
  for (let i = 0; i <= steps; i++) {
    const t = i / steps - 0.5
    ctx.setTransform(1, 0, 0, 1, dx + Math.cos(a) * nibWidth * t, dy - Math.sin(a) * nibWidth * t)
    ctx.stroke(path)
  }
  ctx.restore()
}

function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const { c, ctx } = makeCanvas(src.width, src.height)
  ctx.drawImage(src, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, c.width, c.height)
  return c
}

/** Grow a silhouette by `r` px (ring of copies). */
function dilated(src: HTMLCanvasElement, r: number): HTMLCanvasElement {
  const { c, ctx } = makeCanvas(src.width, src.height)
  const n = 16
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    ctx.drawImage(src, Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.drawImage(src, 0, 0)
  return c
}

/** Soft drop shadow of a silhouette, drawn with the far-offset shadow trick (works without ctx.filter). */
function drawShadow(ctx: CanvasRenderingContext2D, sil: HTMLCanvasElement, color: string, blur: number, dy: number): void {
  const far = sil.width * 2 + 100
  ctx.save()
  ctx.shadowColor = color
  ctx.shadowBlur = blur
  ctx.shadowOffsetX = far
  ctx.shadowOffsetY = dy
  ctx.drawImage(sil, -far, 0)
  ctx.restore()
}

function goldGradient(ctx: CanvasRenderingContext2D, y0: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  for (const [o, c] of stops) g.addColorStop(o, c)
  return g
}

function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const k = r * 0.18
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x + k, y - k, x + r, y)
  ctx.quadraticCurveTo(x + k, y + k, x, y + r)
  ctx.quadraticCurveTo(x - k, y + k, x - r, y)
  ctx.quadraticCurveTo(x - k, y - k, x, y - r)
  ctx.closePath()
}

function hollyLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  const hw = len * 0.3
  const n = 4
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const tm = (i - 0.5) / n
    ctx.quadraticCurveTo(len * tm, -Math.sin(Math.PI * tm) * hw * 0.55, len * t, -Math.sin(Math.PI * t) * hw - (i < n ? hw * 0.25 : 0))
  }
  for (let i = n - 1; i >= 0; i--) {
    const t = i / n
    const tm = (i + 0.5) / n
    ctx.quadraticCurveTo(len * tm, Math.sin(Math.PI * tm) * hw * 0.55, len * t, Math.sin(Math.PI * t) * hw + (i > 0 ? hw * 0.25 : 0))
  }
  ctx.closePath()
  const g = ctx.createLinearGradient(0, -hw, 0, hw)
  g.addColorStop(0, '#3f9a4c')
  g.addColorStop(1, '#1d5a2a')
  ctx.fillStyle = g
  ctx.fill()
  ctx.lineWidth = 1.6
  ctx.strokeStyle = '#0f2e15'
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(2, 0)
  ctx.lineTo(len * 0.9, 0)
  ctx.lineWidth = 1.4
  ctx.strokeStyle = 'rgba(190,230,170,0.7)'
  ctx.stroke()
  ctx.restore()
}

function berry(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = '#d3242b'
  ctx.fill()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = '#5a0c0e'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,220,210,0.85)'
  ctx.fill()
}

/** Spaced small caps, char by char. Returns the drawn width when `draw` is false. */
function smallCaps(ctx: CanvasRenderingContext2D, text: string, x: number, baseline: number, draw: 'measure' | 'outline' | 'fill'): number {
  let pen = x
  let first = true
  for (const ch of text) {
    if (ch === ' ') {
      pen += SUB_CAP * 0.42
      first = true
      continue
    }
    const size = first ? SUB_CAP : SUB_CAP * SUB_SMALL
    first = false
    ctx.font = `${SUB_WEIGHT} ${Math.round(size)}px ${SUB_FONT_FAMILY}`
    const up = ch.toUpperCase()
    if (draw === 'outline') ctx.strokeText(up, pen, baseline)
    else if (draw === 'fill') ctx.fillText(up, pen, baseline)
    pen += ctx.measureText(up).width + SUB_CAP * SUB_TRACK
  }
  return pen - x - SUB_CAP * SUB_TRACK
}

function drawSubline(ctx: CanvasRenderingContext2D, L: Layout, style: Style): void {
  const width = smallCaps(ctx, SUB_TEXT, 0, 0, 'measure')
  const x0 = (L.w - width) / 2
  const y = L.subBaseline
  const capTop = y - SUB_CAP * 0.7
  const midY = y - SUB_CAP * 0.33
  const fill = style.subFill === 'gold' ? goldGradient(ctx, capTop, y + 2, style.gold) : style.subFill

  // Shadow + outline.
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineWidth = SUB_OUTLINE_W
  ctx.strokeStyle = style.subOutline
  ctx.shadowColor = 'rgba(8,3,1,0.9)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3
  smallCaps(ctx, SUB_TEXT, x0, y, 'outline')
  ctx.restore()
  ctx.save()
  ctx.fillStyle = fill
  smallCaps(ctx, SUB_TEXT, x0, y, 'fill')
  ctx.restore()

  const gap = SUB_CAP * 0.45
  const lineFill = goldGradient(ctx, midY - 3, midY + 3, [
    [0, '#fbe3a0'],
    [1, '#c48a2a'],
  ])
  for (const side of [-1, 1]) {
    const inner = side < 0 ? x0 - gap : x0 + width + gap
    if (style.ornament === 'star') {
      const len = SUB_CAP * 2.1
      const outer = inner + side * len
      // Tapered flourish: thick near the words, hairline at the tip, a slight upward curl.
      ctx.save()
      ctx.shadowColor = 'rgba(15,5,1,0.6)'
      ctx.shadowBlur = 6
      ctx.shadowOffsetY = 2
      ctx.beginPath()
      ctx.moveTo(inner, midY - 2.4)
      ctx.quadraticCurveTo((inner + outer) / 2, midY - 1.6, outer, midY - 7)
      ctx.quadraticCurveTo((inner + outer) / 2, midY + 1.8, inner, midY + 2.4)
      ctx.closePath()
      ctx.fillStyle = lineFill
      ctx.fill()
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(60,28,4,0.8)'
      ctx.stroke()
      // Diamond next to the words, little star at the tip.
      ctx.beginPath()
      ctx.moveTo(inner + side * 2, midY - 6)
      ctx.lineTo(inner + side * 9, midY)
      ctx.lineTo(inner + side * 2, midY + 6)
      ctx.lineTo(inner - side * 5, midY)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      starPath(ctx, outer + side * 10, midY - 9, 12)
      ctx.fillStyle = '#ffe9a8'
      ctx.fill()
      ctx.strokeStyle = 'rgba(70,32,4,0.9)'
      ctx.stroke()
      ctx.restore()
    } else {
      // Holly sprig: two leaves fanning out from the words, three berries at the stem.
      ctx.save()
      ctx.shadowColor = 'rgba(15,5,1,0.6)'
      ctx.shadowBlur = 6
      ctx.shadowOffsetY = 2
      const bx = inner + side * 4
      const leaf = SUB_CAP * 0.95
      const base = side < 0 ? Math.PI : 0
      hollyLeaf(ctx, bx, midY, leaf, base - side * 0.32)
      hollyLeaf(ctx, bx, midY, leaf, base + side * 0.42)
      // A short gold flourish beyond the leaves.
      const start = bx + side * leaf * 1.05
      const outer = start + side * SUB_CAP * 1.3
      ctx.beginPath()
      ctx.moveTo(start, midY - 1.8)
      ctx.quadraticCurveTo((start + outer) / 2, midY - 1, outer, midY - 4)
      ctx.quadraticCurveTo((start + outer) / 2, midY + 1.4, start, midY + 1.8)
      ctx.closePath()
      ctx.fillStyle = lineFill
      ctx.fill()
      ctx.restore()
      const r = SUB_CAP * 0.1
      berry(ctx, bx - side * 1, midY - r * 0.9, r)
      berry(ctx, bx + side * r * 1.4, midY + r * 0.6, r)
      berry(ctx, bx - side * r * 0.4, midY + r * 1.5, r * 0.9)
    }
  }
}

export class FinaleTitle {
  private readonly style: Style
  private readonly layout: Layout
  private readonly path: Path2D
  private readonly mesh: BABYLON.Mesh
  private readonly scene: BABYLON.Scene
  private readonly material: BABYLON.ShaderMaterial
  /** Lockup, stroke mask (shine clip) and star atlas: each uploaded once in build(). */
  private textures: BABYLON.DynamicTexture[] = []
  private ready = false
  private visible = false
  private disposed = false
  private t = 0
  private readonly reducedMotion: boolean
  private readonly shineP0 = new BABYLON.Vector2(0, 0)
  private readonly shineD = new BABYLON.Vector2(0, 0)
  private readonly twinkleUniform: number[] = new Array(TWINKLE_COUNT * 4).fill(0)
  /** Edit mode: always shown at full opacity, no intro scale, so it can be placed. */
  private pinned = false
  /** Mesh scale with no intro: 1 under the layout group node (it carries the overscale). */
  private readonly baseScale: number

  /**
   * `parent` is the 'title' layout group node (card-layout.ts), which moves / scales the lockup
   * in edit mode. Without one the plane sits straight in world space at its default place.
   */
  constructor(scene: BABYLON.Scene, parent: BABYLON.TransformNode | null = null, variant: TitleVariant = TITLE_VARIANT) {
    this.style = STYLES[variant]
    this.layout = computeLayout(this.style)
    this.path = scriptPath(this.layout)
    this.reducedMotion =
      typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    this.scene = scene
    const L = this.layout
    const mat = createFinaleTitleMaterial('finaleTitleMat', scene)
    mat.setVector2('uCanvas', new BABYLON.Vector2(L.w, L.h))
    mat.setFloat('uCell', STAR_CELL)
    this.material = mat

    const pw = L.w / PX_PER_SCENE
    const ph = L.h / PX_PER_SCENE
    this.mesh = BABYLON.MeshBuilder.CreatePlane('finaleTitle', { width: pw, height: ph }, scene)
    this.mesh.material = mat
    this.mesh.isPickable = false
    this.mesh.alphaIndex = 1000
    // Ink top at TOP_Y; plane centre in scene px (y down), then world (centre origin, y up).
    const c = planeCentre(L)
    if (parent) {
      // Group node local space = scene px around the centre (the card root carries the overscale).
      this.mesh.parent = parent
      const w = sceneToWorld(c.x, c.y)
      this.mesh.position.set(w.x, w.y, towardCameraZ(scene) * 40)
      this.baseScale = 1
    } else {
      this.mesh.position.set(
        (c.x - SCENE_W / 2) * SCENE_OVERSCALE,
        (SCENE_H / 2 - c.y) * SCENE_OVERSCALE,
        towardCameraZ(scene) * 40
      )
      this.baseScale = SCENE_OVERSCALE
    }
    this.mesh.scaling.setAll(this.baseScale)
    this.mesh.isVisible = false

    // The subline uses a system serif; wait for it before the first draw.
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined
    const loaded = fonts
      ? fonts.load(`${SUB_WEIGHT} ${SUB_CAP}px ${SUB_FONT_FAMILY}`).catch(() => [])
      : Promise.resolve([])
    void loaded.then(() => this.build())
  }

  show(): void {
    this.visible = true
    this.t = 0
    this.setAlpha(0)
  }

  hide(): void {
    this.visible = false
    if (this.pinned) return
    this.mesh.isVisible = false
    this.setAlpha(0)
  }

  /**
   * Edit mode on/off. Runs while the Block is paused (update() does not), so it draws the
   * lockup itself when the finale never played.
   */
  setPinned(on: boolean): void {
    if (on === this.pinned) return
    this.pinned = on
    if (on) {
      this.setAlpha(1)
      this.mesh.scaling.setAll(this.baseScale)
      this.mesh.isVisible = this.ready
      if (this.ready) this.applyFrame(-1)
    } else if (!this.visible) {
      this.mesh.isVisible = false
      this.setAlpha(0)
    }
    // While the finale plays, the next update() restores its fade.
  }

  isPinned(): boolean {
    return this.pinned
  }

  /** `alpha` is the finale fade; `dt` stops while the Block is paused, so the shine freezes too. */
  update(dt: number, alpha: number, intro: number): void {
    if (!this.visible) return
    this.t += dt
    if (this.pinned) {
      alpha = 1
      intro = 1
    }
    this.mesh.isVisible = this.ready && alpha > 0.001
    this.setAlpha(alpha)
    const s = this.reducedMotion ? 1 : 0.96 + 0.04 * Math.min(1, Math.max(0, intro))
    this.mesh.scaling.setAll(this.baseScale * s)
    if (!this.ready) return
    this.applyFrame(this.reducedMotion ? -1 : this.shineProgress(this.t))
  }

  dispose(): void {
    this.disposed = true
    this.mesh.dispose()
    this.material.dispose()
    for (const tex of this.textures) tex.dispose()
    this.textures = []
  }

  private setAlpha(alpha: number): void {
    this.material.alpha = alpha
    this.material.setFloat('uAlpha', alpha)
  }

  /** 0…1 while a sweep crosses, else -1. */
  private shineProgress(t: number): number {
    if (t < SHINE_FIRST) return -1
    const p = ((t - SHINE_FIRST) % SHINE_PERIOD) / SHINE_DURATION
    return p <= 1 ? p : -1
  }

  private build(): void {
    if (this.disposed) return
    const L = this.layout
    const st = this.style
    const m = makeCanvas(L.w, L.h)
    strokeNib(m.ctx, this.path, st.nibWidth, st.nibAngle, st.penWidth, '#fff')

    const outline = tinted(dilated(m.c, st.outlineRadius), st.outline)
    const gold = makeCanvas(L.w, L.h)
    gold.ctx.drawImage(m.c, 0, 0)
    gold.ctx.globalCompositeOperation = 'source-in'
    gold.ctx.fillStyle = goldGradient(gold.ctx, L.ink.minY + 20, L.oy + 4, st.gold)
    gold.ctx.fillRect(0, 0, L.w, L.h)
    // Foil sheen: a pale core line along each stroke, slightly up-left.
    gold.ctx.globalCompositeOperation = 'source-atop'
    strokeNib(gold.ctx, this.path, st.nibWidth * 0.28, st.nibAngle, 1.4, 'rgba(255,252,232,0.55)', -1.2, -1.6)

    const b = makeCanvas(L.w, L.h)
    drawPlaque(b.ctx, L)
    // Tight dark drop shadow, plus a slightly softer one under it for depth.
    drawShadow(b.ctx, outline, 'rgba(8,3,1,0.6)', st.shadowBlur * 2.4, 6)
    drawShadow(b.ctx, outline, st.shadow, st.shadowBlur, 4)
    b.ctx.drawImage(outline, 0, 0)
    b.ctx.drawImage(gold.c, 0, 0)
    drawSubline(b.ctx, L, st)

    // Star atlas: twinkle i at full size (k = 1) with its glow, centred in cell i.
    const stars = makeCanvas(STAR_CELL * TWINKLE_COUNT, STAR_CELL)
    stars.ctx.shadowColor = TWINKLE_GLOW
    stars.ctx.shadowBlur = TWINKLE_GLOW_BLUR
    stars.ctx.fillStyle = TWINKLE_FILL
    TWINKLES.slice(0, TWINKLE_COUNT).forEach((tw, i) => {
      starPath(stars.ctx, STAR_CELL * (i + 0.5), STAR_CELL / 2, tw.r * 1.4)
      stars.ctx.fill()
    })

    const base = uploadCanvas('finaleTitleTex', b.c, this.scene)
    const mask = uploadCanvas('finaleTitleMaskTex', m.c, this.scene)
    const starTex = uploadCanvas('finaleTitleStarTex', stars.c, this.scene)
    this.textures = [base, mask, starTex]
    this.material.setTexture('baseSampler', base)
    this.material.setTexture('maskSampler', mask)
    this.material.setTexture('starSampler', starTex)
    this.ready = true
    this.applyFrame(-1)
    if (this.pinned) this.mesh.isVisible = true
  }

  /** Shine sweep (`shine` 0…1, or -1 for none) and twinkle sizes for time `t`: uniforms only. */
  private applyFrame(shine: number): void {
    const L = this.layout
    const mat = this.material
    if (shine >= 0) {
      const span = L.ink.maxX - L.ink.minX + SHINE_BAND * 2
      const x = L.ink.minX - SHINE_BAND + span * smooth(shine)
      // Gradient from (x - band/2, ink bottom) to (x + band/2, ink top), as the canvas version drew it.
      const dx = SHINE_BAND
      const dy = L.ink.minY - L.ink.maxY
      const d2 = dx * dx + dy * dy
      mat.setVector2('uShineP0', this.shineP0.set(x - SHINE_BAND / 2, L.ink.maxY))
      mat.setVector2('uShineD', this.shineD.set(dx / d2, dy / d2))
      mat.setFloat('uShineOn', 1)
    } else {
      mat.setFloat('uShineOn', 0)
    }

    const u = this.twinkleUniform
    const s = SCRIPT_SCALE
    for (let i = 0; i < TWINKLE_COUNT; i++) {
      const tw = TWINKLES[i]
      const k = this.reducedMotion ? 0.8 : 0.5 + 0.5 * Math.sin(this.t * 2.4 + tw.phase) ** 2
      u[i * 4] = L.ox + (tw.x - this.style.slant * tw.y) * s
      u[i * 4 + 1] = L.oy + tw.y * s
      u[i * 4 + 2] = 0.6 + 0.4 * k
      u[i * 4 + 3] = this.style.twinkles ? 0.35 + 0.65 * k : 0
    }
    mat.setArray4('uTw', u)
  }
}

function smooth(p: number): number {
  const x = Math.max(0, Math.min(1, p))
  return x * x * (3 - 2 * x)
}
