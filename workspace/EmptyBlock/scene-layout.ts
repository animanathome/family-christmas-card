import * as BABYLON from '@babylonjs/core'

import type { OrnamentId, SingerId } from './card-events'

/** The approved frame is authored in a 1344×756 pixel space (x right, y down, origin top-left). */
export const SCENE_W = 1344
export const SCENE_H = 756
/** Whole scene scaled up so parallax shifts never reveal an edge. */
export const SCENE_OVERSCALE = 1.03
/** Letterbox colour (dark warm). */
export const LETTERBOX_COLOR = { r: 0.07, g: 0.045, b: 0.035 }

export type LayerKind = 'backdrop' | 'singer' | 'ornament' | 'dog' | 'prop'

/** A rect in scene px (may reach outside the 1344×756 frame). */
export type SceneRect = { left: number; top: number; width: number; height: number }

/**
 * The extended room painting (pin `roomExtended`, 2000×1840): the 1344×756 room sits
 * pixel-exact inside it at (328, 542), so it reaches 328 px past the frame left/right and
 * 542 px above/below. Same world scale as every layer. Past it only backdrop-extension.ts.
 */
export const PAINTED_ROOM: SceneRect = { left: -328, top: -542, width: 2000, height: 1840 }
/** Alpha feather the backdrop extension draws just inside the painted edge, scene px. */
export const PAINT_FEATHER_PX = 28

export type LayerDef = {
  /** content.json assetRefs role id (also the mesh / hit id). */
  id: string
  left: number
  top: number
  width: number
  height: number
  /** Parallax depth 0 (fixed) … 1 (moves most). */
  depth: number
  kind: LayerKind
  /** Drawn without alpha blending (only the garden behind the window glass). */
  opaque?: boolean
  /**
   * Bigger painting of this layer under its own pin: the plane grows to `rect` when that pin
   * loads (falls back to the layer's own pin and rect). The layer rect stays the logical one
   * for edit outlines, tap props and hit tests.
   */
  painted?: { pinId: string; rect: SceneRect }
}

/** Back to front, exactly the approved-frame rects. */
export const LAYERS: readonly LayerDef[] = [
  // Seen through the room's glass holes; same depth as the room so it never slides against the frames.
  // Shifted 50 px left: room v2's left door glass starts at x -32 (painting 296); its right
  // edge (1294) still clears the right window glass (1150).
  { id: 'garden', left: -50, top: 0, width: 1344, height: 756, depth: 0, kind: 'backdrop', opaque: true },
  {
    id: 'room',
    left: 0,
    top: 0,
    width: 1344,
    height: 756,
    depth: 0,
    kind: 'backdrop',
    painted: { pinId: 'roomExtended', rect: PAINTED_ROOM },
  },
  { id: 'treeLight', left: 255, top: 0, width: 941, height: 756, depth: 0.35, kind: 'prop' },
  { id: 'tree', left: 558, top: 0, width: 388, height: 718, depth: 0.35, kind: 'prop' },
  { id: 'ornTrumpet', left: 654, top: 210, width: 104, height: 71, depth: 0.35, kind: 'ornament' },
  { id: 'ornHorn', left: 640, top: 327, width: 102, height: 76, depth: 0.35, kind: 'ornament' },
  { id: 'ornViolin', left: 788, top: 172, width: 49, height: 111, depth: 0.35, kind: 'ornament' },
  { id: 'ornDrum', left: 761, top: 302, width: 72, height: 76, depth: 0.35, kind: 'ornament' },
  { id: 'ornXylophone', left: 694, top: 426, width: 92, height: 88, depth: 0.35, kind: 'ornament' },
  { id: 'gifts', left: 550, top: 622, width: 394, height: 108, depth: 0.35, kind: 'prop' },
  { id: 'lani', left: 299, top: 275, width: 168, height: 486, depth: 0.55, kind: 'singer' },
  { id: 'ambre', left: 111, top: 232, width: 227, height: 529, depth: 0.55, kind: 'singer' },
  // Standing, facing-viewer still (static fallback; his clips replace it once loaded).
  { id: 'marlo', left: 528, top: 403, width: 181, height: 340, depth: 0.7, kind: 'singer' },
  { id: 'moka', left: 1157, top: 622, width: 116, height: 141, depth: 0.8, kind: 'dog' },
  { id: 'manu', left: 930, top: 218, width: 234, height: 544, depth: 0.8, kind: 'singer' },
]

/** Where a music note pops out for each singer (scene px, near the head). */
export const SINGER_NOTE_ANCHORS: Record<SingerId, { x: number; y: number }> = {
  ambre: { x: 285, y: 250 },
  lani: { x: 410, y: 300 },
  marlo: { x: 665, y: 405 },
  manu: { x: 1095, y: 235 },
}

export function isSingerId(id: string): id is SingerId {
  return id === 'manu' || id === 'ambre' || id === 'lani' || id === 'marlo'
}

export function isOrnamentId(id: string): id is OrnamentId {
  return id.startsWith('orn')
}

// ── Pure viewport math ──────────────────────────────────────────────────────

export type ContainRect = { x: number; y: number; width: number; height: number; scale: number }

/** Fit the scene into a viewport (contain). Units follow the viewport (CSS px or render px). */
export function containRect(viewW: number, viewH: number): ContainRect {
  const scale = Math.max(1e-6, Math.min(viewW / SCENE_W, viewH / SCENE_H))
  const width = SCENE_W * scale
  const height = SCENE_H * scale
  return { x: (viewW - width) / 2, y: (viewH - height) / 2, width, height, scale }
}

/**
 * Viewport CSS px → unscaled scene px (before the overscale and before any layer parallax).
 * Returns null when the point is in the letterbox.
 */
export function viewToScene(
  px: number,
  py: number,
  viewW: number,
  viewH: number
): { x: number; y: number } | null {
  const r = containRect(viewW, viewH)
  if (px < r.x || py < r.y || px > r.x + r.width || py > r.y + r.height) return null
  const sx = (px - r.x) / r.scale
  const sy = (py - r.y) / r.scale
  return {
    x: SCENE_W / 2 + (sx - SCENE_W / 2) / SCENE_OVERSCALE,
    y: SCENE_H / 2 + (sy - SCENE_H / 2) / SCENE_OVERSCALE,
  }
}

/** Scene px centre → world (origin at scene centre, y up). */
export function sceneToWorld(x: number, y: number): { x: number; y: number } {
  return { x: x - SCENE_W / 2, y: SCENE_H / 2 - y }
}

// ── Babylon setup ───────────────────────────────────────────────────────────

/**
 * Sign of z that moves a layer toward the camera. The runtime may run the scene right-handed;
 * there the camera sits on +z looking -z so +x stays screen-right (otherwise the card is mirrored).
 */
export function towardCameraZ(scene: BABYLON.Scene): number {
  return scene.useRightHandedSystem ? 1 : -1
}

/** Orthographic camera whose frustum is exactly the scene, letterboxed through camera.viewport. */
export function createCardCamera(scene: BABYLON.Scene): BABYLON.FreeCamera {
  const camZ = 1000 * towardCameraZ(scene)
  const camera = new BABYLON.FreeCamera('cardCamera', new BABYLON.Vector3(0, 0, camZ), scene)
  camera.setTarget(new BABYLON.Vector3(0, 0, 0))
  camera.mode = BABYLON.Camera.ORTHOGRAPHIC_CAMERA
  camera.minZ = 1
  camera.maxZ = 2000
  applyCameraFit(camera)
  return camera
}

/** Re-apply contain letterbox + frustum (call on every engine resize). */
export function applyCameraFit(camera: BABYLON.Camera): void {
  const engine = camera.getScene().getEngine()
  const w = engine.getRenderWidth()
  const h = engine.getRenderHeight()
  const r = containRect(w, h)
  camera.viewport = new BABYLON.Viewport(r.x / w, r.y / h, r.width / w, r.height / h)
  camera.orthoLeft = -SCENE_W / 2
  camera.orthoRight = SCENE_W / 2
  camera.orthoTop = SCENE_H / 2
  camera.orthoBottom = -SCENE_H / 2
}

export type LayerView = {
  def: LayerDef
  mesh: BABYLON.Mesh
  material: BABYLON.StandardMaterial
  /** World position of the layer's own origin (its rect centre). */
  base: BABYLON.Vector2
}

/** Build one unlit, alpha-blended plane per layer under `root`. Texture is set later. */
export function createLayerView(
  scene: BABYLON.Scene,
  def: LayerDef,
  order: number,
  root: BABYLON.TransformNode
): LayerView {
  const mesh = BABYLON.MeshBuilder.CreatePlane(
    'layer-' + def.id,
    { width: def.width, height: def.height },
    scene
  )
  mesh.parent = root
  const c = sceneToWorld(def.left + def.width / 2, def.top + def.height / 2)
  mesh.position.set(c.x, c.y, towardCameraZ(scene) * order * 0.5)
  mesh.isPickable = def.kind === 'singer' || def.kind === 'ornament' || def.kind === 'dog'
  mesh.alphaIndex = order
  // Tap pop scales from the feet, ornaments swing from their hook.
  if (def.kind === 'ornament') mesh.setPivotPoint(new BABYLON.Vector3(0, def.height / 2, 0))
  else if (def.kind === 'singer' || def.kind === 'dog')
    mesh.setPivotPoint(new BABYLON.Vector3(0, -def.height / 2, 0))

  const material = new BABYLON.StandardMaterial('layerMat-' + def.id, scene)
  // Unlit: with disableLighting the diffuse term is black, so the art is drawn through the
  // emissive channel (emissiveColor = brightness) and diffuseTexture only supplies alpha.
  material.disableLighting = true
  material.diffuseColor = new BABYLON.Color3(0, 0, 0)
  material.emissiveColor = new BABYLON.Color3(1, 1, 1)
  material.specularColor = new BABYLON.Color3(0, 0, 0)
  material.backFaceCulling = false
  if (!def.opaque) {
    material.useAlphaFromDiffuseTexture = true
    material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND
  }
  mesh.material = material
  mesh.visibility = 0 // shown once its texture is ready
  return { def, mesh, material, base: new BABYLON.Vector2(c.x, c.y) }
}

/**
 * Reshape a layer plane to cover `rect` (scene px) without moving its origin (the layer rect
 * centre), so parallax/feedback offsets stay valid. Pass the layer's own rect to undo.
 */
export function setLayerPlaneRect(view: LayerView, rect: SceneRect): void {
  const d = view.def
  const dx = rect.left + rect.width / 2 - (d.left + d.width / 2)
  const dy = -(rect.top + rect.height / 2 - (d.top + d.height / 2)) // world y up
  const data = BABYLON.VertexData.CreatePlane({ width: rect.width, height: rect.height })
  const p = data.positions as number[]
  for (let i = 0; i < p.length; i += 3) {
    p[i] += dx
    p[i + 1] += dy
  }
  data.applyToMesh(view.mesh, false)
}

export function applyLayerTexture(view: LayerView, texture: BABYLON.Texture): void {
  texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE
  texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE
  if (!view.def.opaque) texture.hasAlpha = true
  view.material.diffuseTexture = texture
  view.material.emissiveTexture = texture
  view.mesh.visibility = 1
}
