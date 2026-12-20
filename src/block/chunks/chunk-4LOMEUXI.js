import {
  shapeBounds
} from "./chunk-NDENGN6H.js";
import {
  LAYERS
} from "./chunk-ZOAACUYC.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/tap-props.ts
var PRESENTS = [
  [[215, 64], [282, 62], [282, 106], [216, 106]],
  // red, front centre-right
  [[146, 46], [212, 44], [213, 102], [147, 102]],
  // gold, front centre
  [[62, 56], [120, 54], [120, 100], [63, 100]],
  // red, front left
  [[268, 44], [344, 42], [345, 102], [270, 102]],
  // green, right
  [[342, 48], [392, 46], [392, 93], [343, 93]],
  // red, far right
  [[2, 38], [62, 36], [62, 92], [2, 92]],
  // red, far left
  [[88, 16], [168, 14], [168, 90], [90, 90]],
  // green, tall
  [[222, 16], [292, 16], [292, 64], [222, 64]],
  // red, back centre-right
  [[298, 12], [370, 10], [370, 48], [298, 50]],
  // gold, back right
  [[40, 6], [96, 6], [96, 40], [40, 40]]
  // gold, back left
];
var BAUBLES = [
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
  [175, 616, 17]
];
var BAUBLE_PAD = 3;
var PANE_GRIDS = [
  // Double-hung window, right: two sashes of 2×2 panes, top and bottom.
  {
    cols: [[683, 783], [793, 889], [939, 1045], [1053, 1150]],
    rows: [[155, 240], [250, 338], [366, 452], [462, 550]]
  },
  // French doors, left: 2 columns per door × 5 rows.
  {
    cols: [[-32, 48], [56, 137], [206, 286], [296, 376]],
    rows: [[147, 236], [246, 332], [342, 426], [436, 524], [534, 622]]
  }
];
function layer(id) {
  const d = LAYERS.find((l) => l.id === id);
  if (!d) throw new Error("Unknown layer " + id);
  return d;
}
function buildProps() {
  const out = [];
  const gifts = layer("gifts");
  PRESENTS.forEach((pts, i) => {
    out.push({
      id: "present" + i,
      kind: "present",
      index: i,
      layerId: "gifts",
      shape: { type: "polygon", points: pts.map(([x, y]) => ({ x: gifts.left + x, y: gifts.top + y })) }
    });
  });
  const tree = layer("tree");
  BAUBLES.forEach(([x, y, r], i) => {
    const rr = r + BAUBLE_PAD;
    out.push({
      id: "bauble" + i,
      kind: "bauble",
      index: i,
      layerId: "tree",
      shape: { type: "ellipse", cx: tree.left + x, cy: tree.top + y, rx: rr, ry: rr }
    });
  });
  const room = layer("room");
  let pane = 0;
  for (const g of PANE_GRIDS) {
    for (const [y0, y1] of g.rows) {
      for (const [x0, x1] of g.cols) {
        const l = room.left + x0;
        const t = room.top + y0;
        const r = room.left + x1;
        const b = room.top + y1;
        out.push({
          id: "pane" + pane,
          kind: "pane",
          index: pane++,
          layerId: "room",
          shape: { type: "polygon", points: [{ x: l, y: t }, { x: r, y: t }, { x: r, y: b }, { x: l, y: b }] }
        });
      }
    }
  }
  return out;
}
var TAP_PROPS = buildProps();
var BY_ID = new Map(TAP_PROPS.map((p) => [p.id, p]));
function tapPropCount(kind) {
  return TAP_PROPS.filter((p) => p.kind === kind).length;
}
function tapPropById(id) {
  return BY_ID.get(id) ?? null;
}
function tapPropCentre(prop) {
  const b = shapeBounds(prop.shape);
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}
function propTarget(prop, frameFor) {
  const host = layer(prop.layerId);
  const b = shapeBounds(prop.shape);
  return {
    def: { id: prop.id, left: b.left, top: b.top, width: b.width, height: b.height, depth: host.depth, kind: "prop" },
    offsetX: 0,
    offsetY: 0,
    mask: null,
    // Baubles are tiny: give them the same minimum tap box as the ornaments.
    generous: prop.kind === "bauble",
    frame: frameFor(prop.layerId),
    shape: prop.shape,
    layerId: prop.layerId
  };
}
function withTapProps(layerTargets, frameFor) {
  const byLayer = new Map(layerTargets.map((t) => [t.def.id, t]));
  const out = [];
  for (const def of [...LAYERS].reverse()) {
    const own = byLayer.get(def.id);
    if (own) out.push(own);
    for (const prop of TAP_PROPS) {
      if (prop.layerId === def.id) out.push(propTarget(prop, frameFor));
    }
    if (OCCLUDER_LAYERS.includes(def.id)) {
      out.push({ def, offsetX: 0, offsetY: 0, mask: null, generous: false, frame: frameFor(def.id), blocker: true });
    }
  }
  return out;
}
var OCCLUDER_LAYERS = ["tree"];

export {
  TAP_PROPS,
  tapPropCount,
  tapPropById,
  tapPropCentre,
  withTapProps,
  OCCLUDER_LAYERS
};
