import type { LayerDef } from './scene-layout'

/** Alpha mask at layer resolution: 1 = solid enough to tap. */
export type AlphaMask = { width: number; height: number; solid: Uint8Array }

export type HitTarget = {
  def: LayerDef
  /** Current parallax shift of this layer in its group's local (unflipped) space, scene px. */
  offsetX: number
  offsetY: number
  mask: AlphaMask | null
  /** Small targets also accept a generous box when no alpha hit lands. */
  generous: boolean
  /**
   * Edit-mode transform of the layer's group: mirror x around cx when flipX, scale around
   * ax/ay, then offset dx/dy.
   */
  frame?: { ax: number; ay: number; dx: number; dy: number; scale: number; cx?: number; flipX?: boolean }
  /**
   * Hand-placed hit area inside a layer (a present, a bauble, a window pane), in unmoved scene
   * px. When set it replaces the alpha mask; `def` is then its bounding box.
   */
  shape?: HitShape
  /** Layer whose parallax offset this target follows (defaults to `def.id`). */
  layerId?: string
  /**
   * Opaque art that is not itself tappable (the tree): a solid hit stops the alpha pass so
   * nothing behind it (window panes) is hit; generous boxes still apply.
   */
  blocker?: boolean
}

export type HitShape =
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { type: 'polygon'; points: readonly { x: number; y: number }[] }

/** Point inside a hit shape (same space as the shape). */
export function insideShape(shape: HitShape, x: number, y: number): boolean {
  if (shape.type === 'ellipse') {
    const dx = (x - shape.cx) / shape.rx
    const dy = (y - shape.cy) / shape.ry
    return dx * dx + dy * dy <= 1
  }
  // Even-odd ray cast.
  const pts = shape.points
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Bounding box of a shape, scene px. */
export function shapeBounds(shape: HitShape): { left: number; top: number; width: number; height: number } {
  if (shape.type === 'ellipse') {
    return { left: shape.cx - shape.rx, top: shape.cy - shape.ry, width: shape.rx * 2, height: shape.ry * 2 }
  }
  const xs = shape.points.map((p) => p.x)
  const ys = shape.points.map((p) => p.y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

/** Scene point → the target's unmoved layout space (a flipped group samples its mirrored image). */
function localPoint(point: { x: number; y: number }, t: HitTarget): { x: number; y: number } {
  const f = t.frame
  if (!f || (f.dx === 0 && f.dy === 0 && f.scale === 1 && !f.flipX)) return point
  const x = f.ax + (point.x - f.ax - f.dx) / f.scale
  return { x: f.flipX ? 2 * (f.cx ?? f.ax) - x : x, y: f.ay + (point.y - f.ay - f.dy) / f.scale }
}

const ALPHA_THRESHOLD = 40
/** Extra slack around small targets on top of the minimum tap size, scene px. */
const GENEROUS_PAD = 8

/**
 * Find the tapped layer. `point` is in unscaled scene px. `targets` are front-to-back.
 * Pass 1: alpha (or the plain rect when the mask is not ready) on every target, frontmost wins.
 * Pass 2: generous boxes (at least `minSize` scene px) on small targets, nearest centre wins.
 */
export function pickTarget(
  point: { x: number; y: number },
  targets: readonly HitTarget[],
  minSize: number
): LayerDef | null {
  for (const t of targets) {
    const p = localPoint(point, t)
    const lx = p.x - t.offsetX - t.def.left
    const ly = p.y - t.offsetY - t.def.top
    if (lx < 0 || ly < 0 || lx >= t.def.width || ly >= t.def.height) continue
    if (t.shape) {
      if (insideShape(t.shape, p.x - t.offsetX, p.y - t.offsetY)) return t.def
      continue
    }
    if (!t.mask || isSolid(t.mask, lx / t.def.width, ly / t.def.height)) {
      if (t.blocker) break
      return t.def
    }
  }
  let best: LayerDef | null = null
  let bestDist = Infinity
  for (const t of targets) {
    if (!t.generous) continue
    // Measured in layout space, so on-screen tap size and padding divide by the group scale.
    const s = t.frame?.scale ?? 1
    const p = localPoint(point, t)
    const cx = t.def.left + t.offsetX + t.def.width / 2
    const cy = t.def.top + t.offsetY + t.def.height / 2
    const halfW = Math.max(t.def.width, minSize / s) / 2 + GENEROUS_PAD / s
    const halfH = Math.max(t.def.height, minSize / s) / 2 + GENEROUS_PAD / s
    const dx = p.x - cx
    const dy = p.y - cy
    if (Math.abs(dx) > halfW || Math.abs(dy) > halfH) continue
    const dist = Math.hypot(dx / halfW, dy / halfH)
    if (dist < bestDist) {
      bestDist = dist
      best = t.def
    }
  }
  return best
}

/** u, v in 0..1 from the image's top-left. Checks a 3×3 neighbourhood so thin edges still count. */
export function isSolid(mask: AlphaMask, u: number, v: number): boolean {
  const cx = Math.floor(u * mask.width)
  const cy = Math.floor(v * mask.height)
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx
      const y = cy + dy
      if (x < 0 || y < 0 || x >= mask.width || y >= mask.height) continue
      if (mask.solid[y * mask.width + x]) return true
    }
  }
  return false
}

export function maskFromRgba(rgba: Uint8ClampedArray, width: number, height: number): AlphaMask {
  const solid = new Uint8Array(width * height)
  for (let i = 0; i < solid.length; i++) solid[i] = rgba[i * 4 + 3] > ALPHA_THRESHOLD ? 1 : 0
  return { width, height, solid }
}

/** Decode the layer image (same URL the texture used) into an alpha mask at layer size. */
export function loadAlphaMask(url: string, width: number, height: number): Promise<AlphaMask> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('no 2d context')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(maskFromRgba(ctx.getImageData(0, 0, width, height).data, width, height))
      } catch (err) {
        reject(err)
      }
    }
    img.onerror = () => reject(new Error('alpha mask image failed to load'))
    img.src = url
  })
}
