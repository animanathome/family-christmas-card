import * as GUI from '@babylonjs/gui'

import { EDIT_GROUPS, fromGroupLocal, groupRect, type EditGroup, type EditGroupId, type GroupFrame } from './card-layout'

type Pt = { x: number; y: number }

/**
 * Vertical centre line of an edit group in scene px: through its anchor x (feet for people,
 * foot of the tree, title centre) after move / scale / flip, spanning its outline height.
 */
export function layerCentreLine(group: EditGroup, f: GroupFrame): { x: number; top: number; bottom: number } {
  const r = groupRect(group, f)
  return { x: fromGroupLocal({ x: group.anchor.x, y: group.anchor.y }, f).x, top: r.top, bottom: r.top + r.height }
}

/** CSS px look; the selected element's line is a bit stronger. */
const LOOK = {
  normal: { width: 1, alpha: 0.35 },
  selected: { width: 1.5, alpha: 0.7 },
  dash: [6, 4],
}

/**
 * Edit-mode per-element centre lines (Babylon GUI dashed lines on the edit ADT). Drawn only
 * while edit mode is open and the grid is on; positions recomputed every frame from the live
 * group frames, so they follow moves, scales, flips, the scene group and the camera.
 */
export class LayerCentreLines {
  private lines = new Map<EditGroupId, GUI.Line>()
  private drawn: Partial<Record<EditGroupId, number>> = {}

  constructor(ui: GUI.AdvancedDynamicTexture) {
    for (const g of EDIT_GROUPS) {
      const line = new GUI.Line('editCentreLine_' + g.id)
      line.color = '#ffffff'
      line.shadowColor = 'rgba(20,10,6,0.9)'
      line.shadowBlur = 2
      line.isHitTestVisible = false
      line.isPointerBlocker = false
      line.isVisible = false
      ui.addControl(line)
      this.lines.set(g.id, line)
    }
  }

  /** `toAdt` maps scene px to ADT px; `k` is ADT px per CSS px. */
  sync(
    show: boolean,
    frames: ReadonlyMap<EditGroupId, GroupFrame>,
    selected: string | null,
    toAdt: (p: Pt) => Pt,
    k: number
  ): void {
    this.drawn = {}
    for (const g of EDIT_GROUPS) {
      const line = this.lines.get(g.id)!
      const f = frames.get(g.id)
      if (!show || !f) {
        if (line.isVisible) line.isVisible = false
        continue
      }
      const c = layerCentreLine(g, f)
      const a = toAdt({ x: c.x, y: c.top })
      const b = toAdt({ x: c.x, y: c.bottom })
      const look = selected === g.id ? LOOK.selected : LOOK.normal
      line.x1 = a.x
      line.y1 = a.y
      line.x2 = b.x
      line.y2 = b.y
      line.lineWidth = Math.max(1, look.width * k)
      line.alpha = look.alpha
      line.dash = LOOK.dash.map((d) => d * k)
      if (!line.isVisible) line.isVisible = true
      this.drawn[g.id] = Math.round(a.x / Math.max(1e-6, k))
    }
  }

  /** CSS x of each drawn line (empty when hidden). */
  snapshot(): Partial<Record<EditGroupId, number>> {
    return { ...this.drawn }
  }
}
