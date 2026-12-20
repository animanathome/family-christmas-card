import {
  FRAME_DEFAULT_VISIBLE
} from "./chunk-IRYJY2VW.js";
import {
  PARALLAX_STRENGTH_DEFAULT,
  clampParallaxStrength
} from "./chunk-IEEDNM6X.js";
import {
  titleSceneRect
} from "./chunk-SRPLCVXH.js";
import {
  clampFraming,
  defaultFraming,
  sanitizeFraming,
  viewFit,
  withSceneTransform
} from "./chunk-CCTL5RDT.js";
import {
  LAYERS,
  SCENE_H,
  SCENE_OVERSCALE,
  SCENE_W,
  sceneToWorld
} from "./chunk-ZOAACUYC.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/card-layout.ts
import * as BABYLON from "@babylonjs/core";
var LAYOUT_SAVE_VERSION = 3;
var IDENTITY_SCENE = { x: 0, y: 0, scale: 1 };
function sanitizeScene(raw) {
  if (!raw || typeof raw !== "object") return null;
  const o = raw;
  const x = typeof o.x === "number" && Number.isFinite(o.x) ? o.x : 0;
  const y = typeof o.y === "number" && Number.isFinite(o.y) ? o.y : 0;
  const scale = typeof o.scale === "number" && Number.isFinite(o.scale) && o.scale > 0 ? o.scale : 1;
  return roundScene({ x, y, scale });
}
function roundScene(t) {
  return {
    x: Math.round(t.x * 10) / 10,
    y: Math.round(t.y * 10) / 10,
    scale: Math.round(clampScale(t.scale) * 1e3) / 1e3
  };
}
var TITLE_RECT = titleSceneRect();
var MIN_SCALE = 0.25;
var MAX_SCALE = 3;
var ORNAMENTS = ["ornTrumpet", "ornHorn", "ornViolin", "ornDrum", "ornXylophone"];
function layer(id) {
  const d = LAYERS.find((l) => l.id === id);
  if (!d) throw new Error("Unknown layer " + id);
  return d;
}
function feet(id) {
  const d = layer(id);
  return { x: d.left + d.width / 2, y: d.top + d.height };
}
var EDIT_GROUPS = [
  {
    id: "tree",
    label: "Tree",
    members: ["treeLight", "tree", ...ORNAMENTS, "gifts"],
    outline: ["tree", "gifts"],
    anchor: { x: layer("tree").left + layer("tree").width / 2, y: layer("gifts").top + layer("gifts").height }
  },
  { id: "lani", label: "Lani", members: ["lani"], outline: ["lani"], anchor: feet("lani") },
  { id: "ambre", label: "Ambre", members: ["ambre"], outline: ["ambre"], anchor: feet("ambre") },
  { id: "marlo", label: "Marlo", members: ["marlo"], outline: ["marlo"], anchor: feet("marlo") },
  { id: "moka", label: "Moka", members: ["moka"], outline: ["moka"], anchor: feet("moka") },
  { id: "manu", label: "Manu", members: ["manu"], outline: ["manu"], anchor: feet("manu") },
  // Finale title lockup (finale-title.ts): no layers, its mesh is parented to the group node.
  {
    id: "title",
    label: "Title",
    members: [],
    outline: [],
    anchor: { x: TITLE_RECT.left + TITLE_RECT.width / 2, y: TITLE_RECT.top + TITLE_RECT.height / 2 },
    rect: TITLE_RECT
  }
];
function editGroup(id) {
  return EDIT_GROUPS.find((g) => g.id === id);
}
function groupIdOfLayer(layerId) {
  return EDIT_GROUPS.find((g) => g.members.includes(layerId))?.id ?? null;
}
function clampScale(s) {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));
}
function canFlip(id) {
  return id !== "title";
}
function groupCentreX(group) {
  const r = outlineRect(group);
  return (r.l + r.r) / 2;
}
function outlineRect(group) {
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  if (group.rect) {
    l = group.rect.left;
    t = group.rect.top;
    r = l + group.rect.width;
    b = t + group.rect.height;
  }
  for (const id of group.outline) {
    const d = layer(id);
    l = Math.min(l, d.left);
    t = Math.min(t, d.top);
    r = Math.max(r, d.left + d.width);
    b = Math.max(b, d.top + d.height);
  }
  return { l, t, r, b };
}
function sanitizeOverrides(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const g of EDIT_GROUPS) {
    const v = raw[g.id];
    if (!v || typeof v !== "object") continue;
    const o = v;
    const x = typeof o.x === "number" && Number.isFinite(o.x) ? o.x : 0;
    const y = typeof o.y === "number" && Number.isFinite(o.y) ? o.y : 0;
    const scale = typeof o.scale === "number" && Number.isFinite(o.scale) && o.scale > 0 ? o.scale : 1;
    out[g.id] = { x, y, scale: clampScale(scale), flipX: canFlip(g.id) && o.flipX === true };
  }
  const camera = sanitizeFraming(raw.camera);
  if (camera) out.camera = camera;
  const parallax = raw.parallax;
  if (typeof parallax === "number" && Number.isFinite(parallax)) {
    out.parallax = Math.round(clampParallaxStrength(parallax) * 100) / 100;
  }
  const frames = raw.frames;
  if (frames && typeof frames === "object") {
    const f = {};
    for (const id of Object.keys(FRAME_DEFAULT_VISIBLE)) {
      const v = frames[id];
      if (typeof v === "boolean") f[id] = v;
    }
    if (Object.keys(f).length) out.frames = f;
  }
  const scene = sanitizeScene(raw.scene);
  if (scene) out.scene = scene;
  const guides = raw.guides;
  if (typeof guides === "boolean") out.guides = guides;
  return out;
}
function migrateSavedLayout(raw) {
  const out = sanitizeOverrides(raw);
  const v = raw && typeof raw === "object" ? raw.v : void 0;
  if (v !== LAYOUT_SAVE_VERSION) delete out.camera;
  return out;
}
function serializeSavedLayout(o) {
  return JSON.stringify({ v: LAYOUT_SAVE_VERSION, ...o });
}
function mergeOverrides(...sources) {
  const out = {};
  for (const s of sources) {
    for (const g of EDIT_GROUPS) {
      const o = s[g.id];
      if (o) out[g.id] = { ...o };
    }
    if (s.camera) out.camera = { ...s.camera };
    if (s.parallax !== void 0) out.parallax = s.parallax;
    if (s.frames) out.frames = { ...out.frames, ...s.frames };
    if (s.scene) out.scene = { ...s.scene };
    if (s.guides !== void 0) out.guides = s.guides;
  }
  return out;
}
function roundOverride(o) {
  return {
    x: Math.round(o.x * 10) / 10,
    y: Math.round(o.y * 10) / 10,
    scale: Math.round(o.scale * 1e3) / 1e3,
    flipX: o.flipX === true
  };
}
function toGroupLocal(p, f) {
  const x = f.ax + (p.x - f.ax - f.dx) / f.scale;
  return { x: f.flipX ? 2 * (f.cx ?? f.ax) - x : x, y: f.ay + (p.y - f.ay - f.dy) / f.scale };
}
function fromGroupLocal(p, f) {
  const x = f.flipX ? 2 * (f.cx ?? f.ax) - p.x : p.x;
  return { x: f.ax + f.dx + (x - f.ax) * f.scale, y: f.ay + f.dy + (p.y - f.ay) * f.scale };
}
function groupRect(group, f) {
  const { l, t, r, b } = outlineRect(group);
  const a = fromGroupLocal({ x: l, y: t }, f);
  const c = fromGroupLocal({ x: r, y: b }, f);
  const left = Math.min(a.x, c.x);
  return { left, top: a.y, width: Math.abs(c.x - a.x), height: c.y - a.y };
}
var CardLayout = class {
  constructor(scene, root) {
    __publicField(this, "frames", /* @__PURE__ */ new Map());
    __publicField(this, "nodes", /* @__PURE__ */ new Map());
    /** Parent of the card root: carries the whole-scene move/scale (the frame is not under it). */
    __publicField(this, "sceneNode");
    __publicField(this, "content", {});
    __publicField(this, "saved", {});
    /** View size (any px unit) the default framing is fitted to; the Block sets it to the canvas. */
    __publicField(this, "viewSize", () => ({ w: SCENE_W, h: SCENE_H }));
    /** Called whenever the effective camera framing may have changed. */
    __publicField(this, "onCameraChange", null);
    this.sceneNode = new BABYLON.TransformNode("group-scene", scene);
    root.parent = this.sceneNode;
    for (const g of EDIT_GROUPS) {
      const node = new BABYLON.TransformNode("group-" + g.id, scene);
      node.parent = root;
      this.nodes.set(g.id, node);
      this.frames.set(g.id, {
        ax: g.anchor.x,
        ay: g.anchor.y,
        dx: 0,
        dy: 0,
        scale: 1,
        cx: groupCentreX(g),
        flipX: false
      });
    }
  }
  /** Parent for a layer mesh (null = not editable, parent it to the root). */
  parentFor(layerId) {
    const id = groupIdOfLayer(layerId);
    return id ? this.nodes.get(id) ?? null : null;
  }
  frameForLayer(layerId) {
    const id = groupIdOfLayer(layerId);
    return id ? this.frames.get(id) : void 0;
  }
  setContentOverrides(raw) {
    this.content = sanitizeOverrides(raw);
    this.applyAll();
  }
  /** Raw player-save JSON (versioned: old saves drop their camera). */
  setSavedOverrides(raw) {
    this.saved = migrateSavedLayout(raw);
    this.applyAll();
  }
  /** The player-save JSON for the saved edits. */
  savedJson() {
    return serializeSavedLayout(this.savedOverrides());
  }
  /** Parallax strength multiplier (0 = none, 1 = authored depth). */
  parallax() {
    return this.effective().parallax ?? PARALLAX_STRENGTH_DEFAULT;
  }
  setParallax(v) {
    this.saved.parallax = Math.round(clampParallaxStrength(v) * 100) / 100;
  }
  /** Is this decorative frame shown (default: gold on, holly off). */
  frameVisible(id) {
    return this.effective().frames?.[id] ?? FRAME_DEFAULT_VISIBLE[id];
  }
  setFrameVisible(id, on) {
    this.saved.frames = { ...this.saved.frames, [id]: on };
  }
  /** Every frame's visibility, defaults filled in (Copy layout writes this). */
  frameVisibility() {
    const out = { ...FRAME_DEFAULT_VISIBLE };
    for (const id of Object.keys(out)) out[id] = this.frameVisible(id);
    return out;
  }
  /** Edit-mode guide lines on (default) / off. */
  guidesVisible() {
    return this.effective().guides ?? true;
  }
  setGuidesVisible(on) {
    this.saved.guides = on;
  }
  /** What is on screen: content.json layout, then saved edits on top. */
  effective() {
    return mergeOverrides(this.content, this.saved);
  }
  savedOverrides() {
    return mergeOverrides(this.saved);
  }
  get(id) {
    return this.effective()[id] ?? { x: 0, y: 0, scale: 1, flipX: false };
  }
  set(id, o) {
    this.saved[id] = roundOverride({ x: o.x, y: o.y, scale: clampScale(o.scale), flipX: canFlip(id) && o.flipX });
    this.apply(id);
  }
  /** Mirror the element around its own centre (no-op for the title). */
  toggleFlip(id) {
    if (!canFlip(id)) return;
    const o = this.get(id);
    this.set(id, { ...o, flipX: !o.flipX });
  }
  /** Whole-scene group transform (content.json, then saved edits). */
  sceneTransform() {
    return this.effective().scene ?? { ...IDENTITY_SCENE };
  }
  setSceneTransform(t) {
    this.saved.scene = roundScene(t);
    this.applyScene();
  }
  /**
   * How the camera framing and the scene group land on a view of w × h (any px unit): view px
   * ↔ the card's own scene px. Use for taps, picking and screen overlays.
   */
  sceneFit(w, h) {
    return withSceneTransform(viewFit(w, h, this.camera()), this.sceneTransform());
  }
  camera() {
    return this.effective().camera ?? this.defaultCamera();
  }
  /** Framing without saved edits ("Reset camera" target): content.json, else the default rect fit. */
  contentCamera() {
    return this.content.camera ? { ...this.content.camera } : this.defaultCamera();
  }
  /** True when a saved (edit-mode) camera overrides the default. */
  hasSavedCamera() {
    return !!this.saved.camera;
  }
  setCamera(f) {
    this.saved.camera = clampFraming(f);
    this.onCameraChange?.(this.camera());
  }
  /** Forget the saved camera so the default (which adapts to the screen shape) applies again. */
  clearSavedCamera() {
    delete this.saved.camera;
    this.onCameraChange?.(this.camera());
  }
  defaultCamera() {
    const v = this.viewSize();
    return defaultFraming(v.w, v.h);
  }
  /** Drop saved edits (camera included): back to the content.json layout (or the original one). */
  resetSaved() {
    this.saved = {};
    this.applyAll();
  }
  /** Drop saved edits and the content.json layout: back to the original authored layout. */
  resetAll() {
    this.content = {};
    this.resetSaved();
  }
  dispose() {
    for (const n of this.nodes.values()) n.dispose();
    this.nodes.clear();
    for (const c of this.sceneNode.getChildren()) c.parent = null;
    this.sceneNode.dispose();
  }
  applyAll() {
    for (const g of EDIT_GROUPS) this.apply(g.id);
    this.applyScene();
    this.onCameraChange?.(this.camera());
  }
  /** World (y up): node = translate(D) · scale(s), around the card centre (world origin). */
  applyScene() {
    const t = this.sceneTransform();
    this.sceneNode.scaling.set(t.scale, t.scale, 1);
    this.sceneNode.position.set(t.x * SCENE_OVERSCALE, -t.y * SCENE_OVERSCALE, 0);
  }
  apply(id) {
    const f = this.frames.get(id);
    const node = this.nodes.get(id);
    if (!f || !node) return;
    const o = this.get(id);
    f.dx = o.x;
    f.dy = o.y;
    f.scale = o.scale;
    f.flipX = o.flipX;
    const a = sceneToWorld(f.ax, f.ay);
    const cx = sceneToWorld(f.cx ?? f.ax, 0).x;
    const sx = f.flipX ? -f.scale : f.scale;
    const px = f.flipX ? a.x + f.dx + f.scale * (2 * cx - a.x) : a.x + f.dx - f.scale * a.x;
    node.scaling.set(sx, f.scale, 1);
    node.position.set(px, a.y - f.dy - f.scale * a.y, 0);
  }
};

export {
  LAYOUT_SAVE_VERSION,
  IDENTITY_SCENE,
  MIN_SCALE,
  MAX_SCALE,
  EDIT_GROUPS,
  editGroup,
  groupIdOfLayer,
  clampScale,
  canFlip,
  groupCentreX,
  sanitizeOverrides,
  migrateSavedLayout,
  serializeSavedLayout,
  mergeOverrides,
  roundOverride,
  toGroupLocal,
  fromGroupLocal,
  groupRect,
  CardLayout
};
