import * as BABYLON from '@babylonjs/core'

import {
  clampFraming,
  defaultFraming,
  sanitizeFraming,
  viewFit,
  withSceneTransform,
  type CameraFraming,
  type SceneTransform,
  type ViewFit,
} from './camera-framing'
import { titleSceneRect } from './finale-title'
import { FRAME_DEFAULT_VISIBLE, type FrameId } from './frame-overlay'
import { PARALLAX_STRENGTH_DEFAULT, clampParallaxStrength } from './parallax'
import { LAYERS, SCENE_H, SCENE_OVERSCALE, SCENE_W, sceneToWorld, type LayerDef } from './scene-layout'

/**
 * Saved-layout format version (`v` in the player save). Saves from an older version keep their
 * element positions but drop their camera, so the current default framing shows (v2: tighter
 * default framing; v3: full-screen cover framing, whole family in the default).
 */
export const LAYOUT_SAVE_VERSION = 3

export const IDENTITY_SCENE: SceneTransform = { x: 0, y: 0, scale: 1 }

function sanitizeScene(raw: unknown): SceneTransform | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const x = typeof o.x === 'number' && Number.isFinite(o.x) ? o.x : 0
  const y = typeof o.y === 'number' && Number.isFinite(o.y) ? o.y : 0
  const scale = typeof o.scale === 'number' && Number.isFinite(o.scale) && o.scale > 0 ? o.scale : 1
  return roundScene({ x, y, scale })
}

function roundScene(t: SceneTransform): SceneTransform {
  return {
    x: Math.round(t.x * 10) / 10,
    y: Math.round(t.y * 10) / 10,
    scale: Math.round(clampScale(t.scale) * 1000) / 1000,
  }
}

/** Elements the edit mode can move and scale, each as one group of layers. */
export type EditGroupId = 'tree' | 'manu' | 'ambre' | 'lani' | 'marlo' | 'moka' | 'title'

/**
 * Saved per element: offset from the default layout (scene px, y down), a uniform scale and a
 * horizontal mirror around the element's own centre (`flipX`, false in older saves).
 */
export type LayoutOverride = { x: number; y: number; scale: number; flipX: boolean }
/** Per-element overrides plus the edit-mode camera framing (`camera`) and parallax strength. */
export type LayoutOverrides = Partial<Record<EditGroupId, LayoutOverride>> & {
  camera?: CameraFraming
  parallax?: number
  /**
   * Per-frame visibility (frame-overlay.ts FRAME_STYLES); a missing key = FRAME_DEFAULT_VISIBLE
   * (gold on, holly off). The old single `showFrame` flag is ignored.
   */
  frames?: Partial<Record<FrameId, boolean>>
  /** Whole-scene group transform (everything but the frame); absent = identity. */
  scene?: SceneTransform
  /** Edit-mode vertical guide lines (guide-lines.ts); absent = on. Never drawn in play mode. */
  guides?: boolean
}

/**
 * Live transform of a group: mirror x around cx when flipX, scale around the anchor (ax, ay),
 * then offset by (dx, dy). Scene px, y down. Mutated in place, so hit targets holding it stay
 * current.
 */
export type GroupFrame = {
  ax: number
  ay: number
  dx: number
  dy: number
  scale: number
  /** Mirror axis (the outline's centre x, unmoved layout space); absent = ax. */
  cx?: number
  flipX?: boolean
}

export type EditGroup = {
  id: EditGroupId
  label: string
  /** Layer ids that move with this group. */
  members: readonly string[]
  /** Layer ids whose rects make the outline (the tree's light layer is too wide to outline). */
  outline: readonly string[]
  /** Scale pivot, scene px: the feet / the foot of the tree. */
  anchor: { x: number; y: number }
  /** Outline for an element that is not a scene layer (the finale title), scene px. */
  rect?: { left: number; top: number; width: number; height: number }
}

const TITLE_RECT = titleSceneRect()

export const MIN_SCALE = 0.25
export const MAX_SCALE = 3

const ORNAMENTS = ['ornTrumpet', 'ornHorn', 'ornViolin', 'ornDrum', 'ornXylophone']

function layer(id: string): LayerDef {
  const d = LAYERS.find((l) => l.id === id)
  if (!d) throw new Error('Unknown layer ' + id)
  return d
}

function feet(id: string): { x: number; y: number } {
  const d = layer(id)
  return { x: d.left + d.width / 2, y: d.top + d.height }
}

/** Back to front, like LAYERS. */
export const EDIT_GROUPS: readonly EditGroup[] = [
  {
    id: 'tree',
    label: 'Tree',
    members: ['treeLight', 'tree', ...ORNAMENTS, 'gifts'],
    outline: ['tree', 'gifts'],
    anchor: { x: layer('tree').left + layer('tree').width / 2, y: layer('gifts').top + layer('gifts').height },
  },
  { id: 'lani', label: 'Lani', members: ['lani'], outline: ['lani'], anchor: feet('lani') },
  { id: 'ambre', label: 'Ambre', members: ['ambre'], outline: ['ambre'], anchor: feet('ambre') },
  { id: 'marlo', label: 'Marlo', members: ['marlo'], outline: ['marlo'], anchor: feet('marlo') },
  { id: 'moka', label: 'Moka', members: ['moka'], outline: ['moka'], anchor: feet('moka') },
  { id: 'manu', label: 'Manu', members: ['manu'], outline: ['manu'], anchor: feet('manu') },
  // Finale title lockup (finale-title.ts): no layers, its mesh is parented to the group node.
  {
    id: 'title',
    label: 'Title',
    members: [],
    outline: [],
    anchor: { x: TITLE_RECT.left + TITLE_RECT.width / 2, y: TITLE_RECT.top + TITLE_RECT.height / 2 },
    rect: TITLE_RECT,
  },
]

export function editGroup(id: EditGroupId): EditGroup {
  return EDIT_GROUPS.find((g) => g.id === id)!
}

export function groupIdOfLayer(layerId: string): EditGroupId | null {
  return EDIT_GROUPS.find((g) => g.members.includes(layerId))?.id ?? null
}

export function clampScale(s: number): number {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, s))
}

/** The title is text: it never flips (no mirror-writing), so edit mode hides Flip for it. */
export function canFlip(id: EditGroupId): boolean {
  return id !== 'title'
}

/** Mirror axis of a group: the centre x of its outline rect, in unmoved layout space. */
export function groupCentreX(group: EditGroup): number {
  const r = outlineRect(group)
  return (r.l + r.r) / 2
}

function outlineRect(group: EditGroup): { l: number; t: number; r: number; b: number } {
  let l = Infinity
  let t = Infinity
  let r = -Infinity
  let b = -Infinity
  if (group.rect) {
    l = group.rect.left
    t = group.rect.top
    r = l + group.rect.width
    b = t + group.rect.height
  }
  for (const id of group.outline) {
    const d = layer(id)
    l = Math.min(l, d.left)
    t = Math.min(t, d.top)
    r = Math.max(r, d.left + d.width)
    b = Math.max(b, d.top + d.height)
  }
  return { l, t, r, b }
}

/** Accepts anything (JSON from content.json or storage); keeps only valid known entries. */
export function sanitizeOverrides(raw: unknown): LayoutOverrides {
  const out: LayoutOverrides = {}
  if (!raw || typeof raw !== 'object') return out
  for (const g of EDIT_GROUPS) {
    const v = (raw as Record<string, unknown>)[g.id]
    if (!v || typeof v !== 'object') continue
    const o = v as Record<string, unknown>
    const x = typeof o.x === 'number' && Number.isFinite(o.x) ? o.x : 0
    const y = typeof o.y === 'number' && Number.isFinite(o.y) ? o.y : 0
    const scale = typeof o.scale === 'number' && Number.isFinite(o.scale) && o.scale > 0 ? o.scale : 1
    out[g.id] = { x, y, scale: clampScale(scale), flipX: canFlip(g.id) && o.flipX === true }
  }
  const camera = sanitizeFraming((raw as Record<string, unknown>).camera)
  if (camera) out.camera = camera
  const parallax = (raw as Record<string, unknown>).parallax
  if (typeof parallax === 'number' && Number.isFinite(parallax)) {
    out.parallax = Math.round(clampParallaxStrength(parallax) * 100) / 100
  }
  const frames = (raw as Record<string, unknown>).frames
  if (frames && typeof frames === 'object') {
    const f: Partial<Record<FrameId, boolean>> = {}
    for (const id of Object.keys(FRAME_DEFAULT_VISIBLE) as FrameId[]) {
      const v = (frames as Record<string, unknown>)[id]
      if (typeof v === 'boolean') f[id] = v
    }
    if (Object.keys(f).length) out.frames = f
  }
  const scene = sanitizeScene((raw as Record<string, unknown>).scene)
  if (scene) out.scene = scene
  // Old layouts may still carry `meterStyle` (the meter is gone): it is ignored here.
  const guides = (raw as Record<string, unknown>).guides
  if (typeof guides === 'boolean') out.guides = guides
  return out
}

/** Player-save JSON → overrides; a save older than LAYOUT_SAVE_VERSION loses only its camera. */
export function migrateSavedLayout(raw: unknown): LayoutOverrides {
  const out = sanitizeOverrides(raw)
  const v = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).v : undefined
  if (v !== LAYOUT_SAVE_VERSION) delete out.camera
  return out
}

/** Overrides → player-save JSON (stamped with the current version). */
export function serializeSavedLayout(o: LayoutOverrides): string {
  return JSON.stringify({ v: LAYOUT_SAVE_VERSION, ...o })
}

/** Per element (and the camera), later sources win (content.json, then saved edits). */
export function mergeOverrides(...sources: LayoutOverrides[]): LayoutOverrides {
  const out: LayoutOverrides = {}
  for (const s of sources) {
    for (const g of EDIT_GROUPS) {
      const o = s[g.id]
      if (o) out[g.id] = { ...o }
    }
    if (s.camera) out.camera = { ...s.camera }
    if (s.parallax !== undefined) out.parallax = s.parallax
    if (s.frames) out.frames = { ...out.frames, ...s.frames }
    if (s.scene) out.scene = { ...s.scene }
    if (s.guides !== undefined) out.guides = s.guides
  }
  return out
}

export function roundOverride(o: LayoutOverride): LayoutOverride {
  return {
    x: Math.round(o.x * 10) / 10,
    y: Math.round(o.y * 10) / 10,
    scale: Math.round(o.scale * 1000) / 1000,
    flipX: o.flipX === true,
  }
}

/** Scene point → the group's unmoved layout space (where LayerDef rects live). */
export function toGroupLocal(p: { x: number; y: number }, f: GroupFrame): { x: number; y: number } {
  const x = f.ax + (p.x - f.ax - f.dx) / f.scale
  return { x: f.flipX ? 2 * (f.cx ?? f.ax) - x : x, y: f.ay + (p.y - f.ay - f.dy) / f.scale }
}

/** Unmoved layout point → scene point. */
export function fromGroupLocal(p: { x: number; y: number }, f: GroupFrame): { x: number; y: number } {
  const x = f.flipX ? 2 * (f.cx ?? f.ax) - p.x : p.x
  return { x: f.ax + f.dx + (x - f.ax) * f.scale, y: f.ay + f.dy + (p.y - f.ay) * f.scale }
}

/** Outline rect of a group in scene px after its move/scale. */
export function groupRect(
  group: EditGroup,
  f: GroupFrame
): { left: number; top: number; width: number; height: number } {
  const { l, t, r, b } = outlineRect(group)
  const a = fromGroupLocal({ x: l, y: t }, f)
  const c = fromGroupLocal({ x: r, y: b }, f)
  // A flipped group maps its left edge to the right: keep the rect normalised.
  const left = Math.min(a.x, c.x)
  return { left, top: a.y, width: Math.abs(c.x - a.x), height: c.y - a.y }
}

/**
 * Layout state: one TransformNode per group between the card root and its layer meshes.
 * Layer meshes keep their own local bob / pop / parallax; the group node moves and scales
 * them together with every child (singing heads, clip planes, glows, notes).
 */
export class CardLayout {
  readonly frames = new Map<EditGroupId, GroupFrame>()
  readonly nodes = new Map<EditGroupId, BABYLON.TransformNode>()
  /** Parent of the card root: carries the whole-scene move/scale (the frame is not under it). */
  readonly sceneNode: BABYLON.TransformNode
  private content: LayoutOverrides = {}
  private saved: LayoutOverrides = {}

  constructor(scene: BABYLON.Scene, root: BABYLON.TransformNode) {
    this.sceneNode = new BABYLON.TransformNode('group-scene', scene)
    root.parent = this.sceneNode
    for (const g of EDIT_GROUPS) {
      const node = new BABYLON.TransformNode('group-' + g.id, scene)
      node.parent = root
      this.nodes.set(g.id, node)
      this.frames.set(g.id, {
        ax: g.anchor.x,
        ay: g.anchor.y,
        dx: 0,
        dy: 0,
        scale: 1,
        cx: groupCentreX(g),
        flipX: false,
      })
    }
  }

  /** Parent for a layer mesh (null = not editable, parent it to the root). */
  parentFor(layerId: string): BABYLON.TransformNode | null {
    const id = groupIdOfLayer(layerId)
    return id ? this.nodes.get(id) ?? null : null
  }

  frameForLayer(layerId: string): GroupFrame | undefined {
    const id = groupIdOfLayer(layerId)
    return id ? this.frames.get(id) : undefined
  }

  setContentOverrides(raw: unknown): void {
    this.content = sanitizeOverrides(raw)
    this.applyAll()
  }

  /** Raw player-save JSON (versioned: old saves drop their camera). */
  setSavedOverrides(raw: unknown): void {
    this.saved = migrateSavedLayout(raw)
    this.applyAll()
  }

  /** The player-save JSON for the saved edits. */
  savedJson(): string {
    return serializeSavedLayout(this.savedOverrides())
  }

  /** View size (any px unit) the default framing is fitted to; the Block sets it to the canvas. */
  viewSize: () => { w: number; h: number } = () => ({ w: SCENE_W, h: SCENE_H })

  /** Parallax strength multiplier (0 = none, 1 = authored depth). */
  parallax(): number {
    return this.effective().parallax ?? PARALLAX_STRENGTH_DEFAULT
  }

  setParallax(v: number): void {
    this.saved.parallax = Math.round(clampParallaxStrength(v) * 100) / 100
  }

  /** Is this decorative frame shown (default: gold on, holly off). */
  frameVisible(id: FrameId): boolean {
    return this.effective().frames?.[id] ?? FRAME_DEFAULT_VISIBLE[id]
  }

  setFrameVisible(id: FrameId, on: boolean): void {
    this.saved.frames = { ...this.saved.frames, [id]: on }
  }

  /** Every frame's visibility, defaults filled in (Copy layout writes this). */
  frameVisibility(): Record<FrameId, boolean> {
    const out = { ...FRAME_DEFAULT_VISIBLE }
    for (const id of Object.keys(out) as FrameId[]) out[id] = this.frameVisible(id)
    return out
  }

  /** Edit-mode guide lines on (default) / off. */
  guidesVisible(): boolean {
    return this.effective().guides ?? true
  }

  setGuidesVisible(on: boolean): void {
    this.saved.guides = on
  }

  /** What is on screen: content.json layout, then saved edits on top. */
  effective(): LayoutOverrides {
    return mergeOverrides(this.content, this.saved)
  }

  savedOverrides(): LayoutOverrides {
    return mergeOverrides(this.saved)
  }

  get(id: EditGroupId): LayoutOverride {
    return this.effective()[id] ?? { x: 0, y: 0, scale: 1, flipX: false }
  }

  set(id: EditGroupId, o: LayoutOverride): void {
    this.saved[id] = roundOverride({ x: o.x, y: o.y, scale: clampScale(o.scale), flipX: canFlip(id) && o.flipX })
    this.apply(id)
  }

  /** Mirror the element around its own centre (no-op for the title). */
  toggleFlip(id: EditGroupId): void {
    if (!canFlip(id)) return
    const o = this.get(id)
    this.set(id, { ...o, flipX: !o.flipX })
  }

  /** Whole-scene group transform (content.json, then saved edits). */
  sceneTransform(): SceneTransform {
    return this.effective().scene ?? { ...IDENTITY_SCENE }
  }

  setSceneTransform(t: SceneTransform): void {
    this.saved.scene = roundScene(t)
    this.applyScene()
  }

  /**
   * How the camera framing and the scene group land on a view of w × h (any px unit): view px
   * ↔ the card's own scene px. Use for taps, picking and screen overlays.
   */
  sceneFit(w: number, h: number): ViewFit {
    return withSceneTransform(viewFit(w, h, this.camera()), this.sceneTransform())
  }

  /** Called whenever the effective camera framing may have changed. */
  onCameraChange: ((framing: CameraFraming) => void) | null = null

  camera(): CameraFraming {
    return this.effective().camera ?? this.defaultCamera()
  }

  /** Framing without saved edits ("Reset camera" target): content.json, else the default rect fit. */
  contentCamera(): CameraFraming {
    return this.content.camera ? { ...this.content.camera } : this.defaultCamera()
  }

  /** True when a saved (edit-mode) camera overrides the default. */
  hasSavedCamera(): boolean {
    return !!this.saved.camera
  }

  setCamera(f: CameraFraming): void {
    this.saved.camera = clampFraming(f)
    this.onCameraChange?.(this.camera())
  }

  /** Forget the saved camera so the default (which adapts to the screen shape) applies again. */
  clearSavedCamera(): void {
    delete this.saved.camera
    this.onCameraChange?.(this.camera())
  }

  private defaultCamera(): CameraFraming {
    const v = this.viewSize()
    return defaultFraming(v.w, v.h)
  }

  /** Drop saved edits (camera included): back to the content.json layout (or the original one). */
  resetSaved(): void {
    this.saved = {}
    this.applyAll()
  }

  /** Drop saved edits and the content.json layout: back to the original authored layout. */
  resetAll(): void {
    this.content = {}
    this.resetSaved()
  }

  dispose(): void {
    for (const n of this.nodes.values()) n.dispose()
    this.nodes.clear()
    // The card root is a child: unparent it so it is not disposed with the scene node.
    for (const c of this.sceneNode.getChildren()) (c as BABYLON.TransformNode).parent = null
    this.sceneNode.dispose()
  }

  private applyAll(): void {
    for (const g of EDIT_GROUPS) this.apply(g.id)
    this.applyScene()
    this.onCameraChange?.(this.camera())
  }

  /** World (y up): node = translate(D) · scale(s), around the card centre (world origin). */
  private applyScene(): void {
    const t = this.sceneTransform()
    this.sceneNode.scaling.set(t.scale, t.scale, 1)
    this.sceneNode.position.set(t.x * SCENE_OVERSCALE, -t.y * SCENE_OVERSCALE, 0)
  }

  private apply(id: EditGroupId): void {
    const f = this.frames.get(id)
    const node = this.nodes.get(id)
    if (!f || !node) return
    const o = this.get(id)
    f.dx = o.x
    f.dy = o.y
    f.scale = o.scale
    f.flipX = o.flipX
    // World (y up): node = translate(A + D) · scale(s) · translate(-A) · mirrorX(C), where
    // mirrorX(C) maps x → 2C − x (the outline centre stays put). Children (clip planes, shadows,
    // glows, notes) inherit the mirror; every material draws both faces.
    const a = sceneToWorld(f.ax, f.ay)
    const cx = sceneToWorld(f.cx ?? f.ax, 0).x
    const sx = f.flipX ? -f.scale : f.scale
    const px = f.flipX ? a.x + f.dx + f.scale * (2 * cx - a.x) : a.x + f.dx - f.scale * a.x
    node.scaling.set(sx, f.scale, 1)
    node.position.set(px, a.y - f.dy - f.scale * a.y, 0)
  }
}
