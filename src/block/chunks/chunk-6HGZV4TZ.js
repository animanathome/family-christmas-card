import {
  EDIT_GROUPS,
  fromGroupLocal,
  groupRect
} from "./chunk-J3XKWDRP.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/layer-centre-lines.ts
import * as GUI from "@babylonjs/gui";
function layerCentreLine(group, f) {
  const r = groupRect(group, f);
  return { x: fromGroupLocal({ x: group.anchor.x, y: group.anchor.y }, f).x, top: r.top, bottom: r.top + r.height };
}
var LOOK = {
  normal: { width: 1, alpha: 0.35 },
  selected: { width: 1.5, alpha: 0.7 },
  dash: [6, 4]
};
var LayerCentreLines = class {
  constructor(ui) {
    __publicField(this, "lines", /* @__PURE__ */ new Map());
    __publicField(this, "drawn", {});
    for (const g of EDIT_GROUPS) {
      const line = new GUI.Line("editCentreLine_" + g.id);
      line.color = "#ffffff";
      line.shadowColor = "rgba(20,10,6,0.9)";
      line.shadowBlur = 2;
      line.isHitTestVisible = false;
      line.isPointerBlocker = false;
      line.isVisible = false;
      ui.addControl(line);
      this.lines.set(g.id, line);
    }
  }
  /** `toAdt` maps scene px to ADT px; `k` is ADT px per CSS px. */
  sync(show, frames, selected, toAdt, k) {
    this.drawn = {};
    for (const g of EDIT_GROUPS) {
      const line = this.lines.get(g.id);
      const f = frames.get(g.id);
      if (!show || !f) {
        if (line.isVisible) line.isVisible = false;
        continue;
      }
      const c = layerCentreLine(g, f);
      const a = toAdt({ x: c.x, y: c.top });
      const b = toAdt({ x: c.x, y: c.bottom });
      const look = selected === g.id ? LOOK.selected : LOOK.normal;
      line.x1 = a.x;
      line.y1 = a.y;
      line.x2 = b.x;
      line.y2 = b.y;
      line.lineWidth = Math.max(1, look.width * k);
      line.alpha = look.alpha;
      line.dash = LOOK.dash.map((d) => d * k);
      if (!line.isVisible) line.isVisible = true;
      this.drawn[g.id] = Math.round(a.x / Math.max(1e-6, k));
    }
  }
  /** CSS x of each drawn line (empty when hidden). */
  snapshot() {
    return { ...this.drawn };
  }
};

export {
  layerCentreLine,
  LayerCentreLines
};
