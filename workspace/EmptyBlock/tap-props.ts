import type { TapPropKind } from './card-events'
import { shapeBounds, type HitShape, type HitTarget } from './hit-test'
import { LAYERS, type LayerDef } from './scene-layout'

/**
 * Tap targets painted into a layer's art: the wrapped presents (gifts layer), the round baubles
 * on the tree (tree layer; the instrument ornaments are their own layers and stay in front) and
 * the window / glass-door panes (room layer). Shapes are hand-placed over the art in each layer's
 * own pixel space and moved into scene px here, so they follow that layer's parallax and edit
 * transform (HitTarget.frame / layerId).
 */
export type TapProp = {
  id: string
  kind: TapPropKind
  /** Per-kind index (sound pitch). Baubles are numbered top of the tree first. */
  index: number
  layerId: string
  /** Unmoved scene px. */
  shape: HitShape
}

type Pt = readonly [number, number]

/** Presents in gifts-layer px (394×108), front to back so a front gift wins where they overlap. */
const PRESENTS: readonly (readonly Pt[])[] = [
  [[215, 64], [282, 62], [282, 106], [216, 106]], // red, front centre-right
  [[146, 46], [212, 44], [213, 102], [147, 102]], // gold, front centre
  [[62, 56], [120, 54], [120, 100], [63, 100]], // red, front left
  [[268, 44], [344, 42], [345, 102], [270, 102]], // green, right
  [[342, 48], [392, 46], [392, 93], [343, 93]], // red, far right
  [[2, 38], [62, 36], [62, 92], [2, 92]], // red, far left
  [[88, 16], [168, 14], [168, 90], [90, 90]], // green, tall
  [[222, 16], [292, 16], [292, 64], [222, 64]], // red, back centre-right
  [[298, 12], [370, 10], [370, 48], [298, 50]], // gold, back right
  [[40, 6], [96, 6], [96, 40], [40, 40]], // gold, back left
]

/** Round baubles in tree-layer px (388×718): centre x, y and radius, top of the tree first. */
const BAUBLES: readonly (readonly [number, number, number])[] = [
  [184, 98, 10],
  [153, 113, 8],
  [163, 160, 10],
  [228, 163, 9],
  [143, 194, 11],
  [259, 206, 8],
  [189, 249, 6],
  [95, 255, 11],
  [274, 253, 9],
  [225, 275, 9],
  [189, 308, 6],
  [101, 320, 10],
  [273, 321, 11],
  [106, 380, 9],
  [73, 387, 10],
  [307, 400, 9],
  [286, 411, 13],
  [200, 412, 13],
  [307, 460, 11],
  [97, 470, 11],
  [45, 480, 9],
  [268, 487, 10],
  [43, 510, 9],
  [298, 510, 10],
  [160, 554, 10],
  [225, 558, 15],
  [118, 565, 10],
  [316, 603, 14],
  [175, 616, 17],
]
/** Taps a little outside the painted ball still count. */
const BAUBLE_PAD = 3

/** Glass panes in room px (1344×756): column and row spans of each window / door grid. */
const PANE_GRIDS: readonly { cols: readonly Pt[]; rows: readonly Pt[] }[] = [
  // Double-hung window, right: two sashes of 2×2 panes, top and bottom.
  {
    cols: [[683, 783], [793, 889], [939, 1045], [1053, 1150]],
    rows: [[155, 240], [250, 338], [366, 452], [462, 550]],
  },
  // French doors, left: 2 columns per door × 5 rows.
  {
    cols: [[-32, 48], [56, 137], [206, 286], [296, 376]],
    rows: [[147, 236], [246, 332], [342, 426], [436, 524], [534, 622]],
  },
]

function layer(id: string): LayerDef {
  const d = LAYERS.find((l) => l.id === id)
  if (!d) throw new Error('Unknown layer ' + id)
  return d
}

function buildProps(): TapProp[] {
  const out: TapProp[] = []
  const gifts = layer('gifts')
  PRESENTS.forEach((pts, i) => {
    out.push({
      id: 'present' + i,
      kind: 'present',
      index: i,
      layerId: 'gifts',
      shape: { type: 'polygon', points: pts.map(([x, y]) => ({ x: gifts.left + x, y: gifts.top + y })) },
    })
  })
  const tree = layer('tree')
  BAUBLES.forEach(([x, y, r], i) => {
    const rr = r + BAUBLE_PAD
    out.push({
      id: 'bauble' + i,
      kind: 'bauble',
      index: i,
      layerId: 'tree',
      shape: { type: 'ellipse', cx: tree.left + x, cy: tree.top + y, rx: rr, ry: rr },
    })
  })
  const room = layer('room')
  let pane = 0
  for (const g of PANE_GRIDS) {
    for (const [y0, y1] of g.rows) {
      for (const [x0, x1] of g.cols) {
        const l = room.left + x0
        const t = room.top + y0
        const r = room.left + x1
        const b = room.top + y1
        out.push({
          id: 'pane' + pane,
          kind: 'pane',
          index: pane++,
          layerId: 'room',
          shape: { type: 'polygon', points: [{ x: l, y: t }, { x: r, y: t }, { x: r, y: b }, { x: l, y: b }] },
        })
      }
    }
  }
  return out
}

export const TAP_PROPS: readonly TapProp[] = buildProps()
const BY_ID = new Map(TAP_PROPS.map((p) => [p.id, p]))

export function tapPropCount(kind: TapPropKind): number {
  return TAP_PROPS.filter((p) => p.kind === kind).length
}

export function tapPropById(id: string): TapProp | null {
  return BY_ID.get(id) ?? null
}

/** Centre of a prop's shape, unmoved scene px. */
export function tapPropCentre(prop: TapProp): { x: number; y: number } {
  const b = shapeBounds(prop.shape)
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
}

function propTarget(
  prop: TapProp,
  frameFor: (layerId: string) => HitTarget['frame']
): HitTarget {
  const host = layer(prop.layerId)
  const b = shapeBounds(prop.shape)
  return {
    def: { id: prop.id, left: b.left, top: b.top, width: b.width, height: b.height, depth: host.depth, kind: 'prop' },
    offsetX: 0,
    offsetY: 0,
    mask: null,
    // Baubles are tiny: give them the same minimum tap box as the ornaments.
    generous: prop.kind === 'bauble',
    frame: frameFor(prop.layerId),
    shape: prop.shape,
    layerId: prop.layerId,
  }
}

/**
 * Front-to-back tap list: the layer targets (people, Moka, ornaments) plus every prop, each prop
 * slotted at its host layer's depth, so anyone standing in front of a present / pane still wins
 * and the instrument ornaments (above the tree) win over the baubles under them.
 */
export function withTapProps(
  layerTargets: readonly HitTarget[],
  frameFor: (layerId: string) => HitTarget['frame']
): HitTarget[] {
  const byLayer = new Map(layerTargets.map((t) => [t.def.id, t]))
  const out: HitTarget[] = []
  for (const def of [...LAYERS].reverse()) {
    const own = byLayer.get(def.id)
    if (own) out.push(own)
    for (const prop of TAP_PROPS) {
      if (prop.layerId === def.id) out.push(propTarget(prop, frameFor))
    }
    if (OCCLUDER_LAYERS.includes(def.id)) {
      out.push({ def, offsetX: 0, offsetY: 0, mask: null, generous: false, frame: frameFor(def.id), blocker: true })
    }
  }
  return out
}

/**
 * Opaque layers with no tap of their own that hide props behind them: the tree stands in front
 * of the right window. Their alpha mask (loaded by the Block) decides where they block.
 */
export const OCCLUDER_LAYERS: readonly string[] = ['tree']
