import {
  PAINT_FEATHER_PX,
  SCENE_H,
  SCENE_W,
  towardCameraZ
} from "./chunk-ZOAACUYC.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/backdrop-extension.ts
import * as BABYLON from "@babylonjs/core";
var EXTEND_ROOMS = 3;
var SAMPLE_CELL_PX = 28;
var FEATHER_PX = PAINT_FEATHER_PX;
var SHADE_MAX = 0.5;
var SHADE_FADE = 760;
var SHADE_RGB = [0.07, 0.045, 0.035];
function shadeAlpha(x, y, hw, hh) {
  const d = Math.max(0, Math.abs(x) - hw, Math.abs(y) - hh);
  const t = Math.min(1, d / SHADE_FADE);
  return SHADE_MAX * t * (2 - t);
}
function smooth(p) {
  const k = [1, 2, 3, 2, 1];
  return p.map((_, i) => {
    const out = [0, 0, 0];
    let sum = 0;
    for (let o = -2; o <= 2; o++) {
      const c = p[Math.max(0, Math.min(p.length - 1, i + o))];
      const w = k[o + 2];
      out[0] += c[0] * w;
      out[1] += c[1] * w;
      out[2] += c[2] * w;
      sum += w;
    }
    return [out[0] / sum, out[1] / sum, out[2] / sum];
  });
}
function edgeProfiles(data, w, h) {
  const px = (x, y) => {
    const i = (y * w + x) * 4;
    return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
  };
  const avg = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const top = [];
  const bottom = [];
  for (let x = 0; x < w; x++) {
    top.push(avg(px(x, 0), px(x, Math.min(1, h - 1))));
    bottom.push(avg(px(x, h - 1), px(x, Math.max(0, h - 2))));
  }
  const left = [];
  const right = [];
  for (let y = 0; y < h; y++) {
    left.push(avg(px(0, y), px(Math.min(1, w - 1), y)));
    right.push(avg(px(w - 1, y), px(Math.max(0, w - 2), y)));
  }
  const blur = (p) => smooth(smooth(p));
  return { top: blur(top), bottom: blur(bottom), left: blur(left), right: blur(right) };
}
function sampleProfile(p, t) {
  const f = Math.max(0, Math.min(p.length - 1, t * p.length - 0.5));
  const i = Math.floor(f);
  const j = Math.min(p.length - 1, i + 1);
  const a = f - i;
  return [p[i][0] + (p[j][0] - p[i][0]) * a, p[i][1] + (p[j][1] - p[i][1]) * a, p[i][2] + (p[j][2] - p[i][2]) * a];
}
function edgeColourAt(p, x, y, hw, hh) {
  const cx = Math.max(-hw, Math.min(hw, x));
  const cy = Math.max(-hh, Math.min(hh, y));
  const u = (cx + hw) / (2 * hw);
  const v = (hh - cy) / (2 * hh);
  const edges = [
    [cx + hw, () => sampleProfile(p.left, v)],
    [hw - cx, () => sampleProfile(p.right, v)],
    [hh - cy, () => sampleProfile(p.top, u)],
    [cy + hh, () => sampleProfile(p.bottom, u)]
  ];
  const best = Math.min(...edges.map((e) => e[0]));
  const picked = edges.filter((e) => e[0] - best < 1e-6).map((e) => e[1]());
  const out = [0, 0, 0];
  for (const c of picked) {
    out[0] += c[0] / picked.length;
    out[1] += c[1] / picked.length;
    out[2] += c[2] / picked.length;
  }
  return out;
}
function roomLines(len, cells) {
  const out = [];
  for (let i = 0; i <= cells; i++) out.push(-len / 2 + len * i / cells);
  return out;
}
function buildGrid(name, scene, xs, ys, skip) {
  const positions = [];
  const indices = [];
  const points = [];
  for (let j = 0; j + 1 < ys.length; j++) {
    for (let i = 0; i + 1 < xs.length; i++) {
      if (skip(xs[i], xs[i + 1], ys[j], ys[j + 1])) continue;
      const base = points.length;
      for (const [x, y] of [
        [xs[i], ys[j]],
        [xs[i + 1], ys[j]],
        [xs[i + 1], ys[j + 1]],
        [xs[i], ys[j + 1]]
      ]) {
        points.push([x, y]);
        positions.push(x, y, 0);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const normals = [];
  BABYLON.VertexData.ComputeNormals(positions, indices, normals);
  const data = new BABYLON.VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  data.colors = new Array(points.length * 4).fill(1);
  const mesh = new BABYLON.Mesh(name, scene);
  data.applyToMesh(mesh, true);
  mesh.isPickable = false;
  mesh.isVisible = false;
  return { mesh, points };
}
function unlitVertexColourMaterial(name, scene, blended) {
  const m = new BABYLON.StandardMaterial(name, scene);
  m.disableLighting = true;
  m.diffuseColor = BABYLON.Color3.Black();
  m.specularColor = BABYLON.Color3.Black();
  m.emissiveColor = BABYLON.Color3.White();
  m.backFaceCulling = false;
  if (blended) {
    m.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
    m.disableDepthWrite = true;
  }
  return m;
}
function sampleRoom(room, garden, rect, sw, sh) {
  const mid = document.createElement("canvas");
  mid.width = sw * 4;
  mid.height = sh * 4;
  const mctx = mid.getContext("2d");
  const small = document.createElement("canvas");
  small.width = sw;
  small.height = sh;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  if (!mctx || !sctx) return null;
  mctx.imageSmoothingQuality = "high";
  sctx.imageSmoothingQuality = "high";
  const kx = mid.width / rect.width;
  const ky = mid.height / rect.height;
  if (garden) mctx.drawImage(garden, -rect.left * kx, -rect.top * ky, SCENE_W * kx, SCENE_H * ky);
  mctx.drawImage(room, 0, 0, mid.width, mid.height);
  sctx.drawImage(mid, 0, 0, sw, sh);
  return sctx.getImageData(0, 0, sw, sh).data;
}
var BackdropExtension = class {
  constructor(scene, root, loadImage) {
    __publicField(this, "scene", scene);
    __publicField(this, "root", root);
    __publicField(this, "loadImage", loadImage);
    __publicField(this, "outer", null);
    __publicField(this, "feather", null);
    __publicField(this, "outerMat");
    __publicField(this, "featherMat");
    __publicField(this, "rect", null);
    __publicField(this, "sampleW", 0);
    __publicField(this, "sampleH", 0);
    __publicField(this, "generation", 0);
    __publicField(this, "state", "idle");
    __publicField(this, "disposed", false);
    this.outerMat = unlitVertexColourMaterial("backdropExtMat", scene, false);
    this.featherMat = unlitVertexColourMaterial("backdropExtFeatherMat", scene, true);
  }
  /** Grids around `rect` (scene px); rebuilt only when the rect changes. */
  buildFor(rect) {
    const r = this.rect;
    if (r && r.left === rect.left && r.top === rect.top && r.width === rect.width && r.height === rect.height) return;
    this.outer?.mesh.dispose();
    this.feather?.mesh.dispose();
    this.rect = { ...rect };
    const scene = this.scene;
    const hw = rect.width / 2;
    const hh = rect.height / 2;
    this.sampleW = Math.max(2, Math.round(rect.width / SAMPLE_CELL_PX));
    this.sampleH = Math.max(2, Math.round(rect.height / SAMPLE_CELL_PX));
    const ox = rect.left + hw - SCENE_W / 2;
    const oy = SCENE_H / 2 - (rect.top + hh);
    const steps = [60, 150, 280, 450, SHADE_FADE, EXTEND_ROOMS * SCENE_W];
    const rx = roomLines(rect.width, this.sampleW);
    const ry = roomLines(rect.height, this.sampleH);
    const xs = [...steps.map((d) => -hw - d).reverse(), ...rx, ...steps.map((d) => hw + d)];
    const ys = [...steps.map((d) => -hh - d).reverse(), ...ry, ...steps.map((d) => hh + d)];
    const eps = 1e-3;
    this.outer = buildGrid(
      "backdropExt",
      scene,
      xs,
      ys,
      (x0, x1, y0, y1) => x0 >= -hw - eps && x1 <= hw + eps && y0 >= -hh - eps && y1 <= hh + eps
    );
    this.outer.mesh.parent = this.root;
    this.outer.mesh.position.set(ox, oy, -2 * towardCameraZ(scene));
    this.outer.mesh.alphaIndex = -12;
    this.outer.mesh.material = this.outerMat;
    const F = FEATHER_PX;
    const fx = [-hw, -hw + F, ...rx.filter((x) => x > -hw + F && x < hw - F), hw - F, hw];
    const fy = [-hh, -hh + F, ...ry.filter((y) => y > -hh + F && y < hh - F), hh - F, hh];
    this.feather = buildGrid(
      "backdropExtFeather",
      scene,
      fx,
      fy,
      (x0, x1, y0, y1) => x0 >= -hw + F - eps && x1 <= hw - F + eps && y0 >= -hh + F - eps && y1 <= hh - F + eps
    );
    this.feather.mesh.parent = this.root;
    this.feather.mesh.position.set(ox, oy, 0.75 * towardCameraZ(scene));
    this.feather.mesh.alphaIndex = 1.5;
    this.feather.mesh.hasVertexAlpha = true;
    this.feather.mesh.material = this.featherMat;
  }
  /**
   * (Re)build the edge colours from the room painting (covering `rect`, scene px) and the
   * garden pin. Later calls supersede earlier ones.
   */
  async load(room, garden, rect) {
    const gen = ++this.generation;
    if (!room) {
      this.state = "idle";
      if (this.outer) this.outer.mesh.isVisible = false;
      if (this.feather) this.feather.mesh.isVisible = false;
      return;
    }
    this.state = "loading";
    try {
      const [roomImg, gardenImg] = await Promise.all([
        this.loadImage(room),
        garden ? this.loadImage(garden).catch(() => null) : Promise.resolve(null)
      ]);
      if (gen !== this.generation || this.disposed) return;
      this.buildFor(rect);
      const data = roomImg ? sampleRoom(roomImg, gardenImg, rect, this.sampleW, this.sampleH) : null;
      if (!data) throw new Error("room image unavailable");
      this.applyProfiles(edgeProfiles(data, this.sampleW, this.sampleH));
      this.state = "ready";
    } catch (err) {
      if (gen !== this.generation || this.disposed) return;
      this.state = "failed";
      console.warn("[BackdropExtension] edge colours unavailable; showing the clear colour past the room.", err);
    }
  }
  applyProfiles(p) {
    if (!this.outer || !this.feather || !this.rect) return;
    const hw = this.rect.width / 2;
    const hh = this.rect.height / 2;
    const outer = [];
    for (const [x, y] of this.outer.points) {
      const c = edgeColourAt(p, x, y, hw, hh);
      const s = shadeAlpha(x, y, hw, hh);
      outer.push(
        c[0] + (SHADE_RGB[0] - c[0]) * s,
        c[1] + (SHADE_RGB[1] - c[1]) * s,
        c[2] + (SHADE_RGB[2] - c[2]) * s,
        1
      );
    }
    this.outer.mesh.updateVerticesData(BABYLON.VertexBuffer.ColorKind, outer);
    this.outer.mesh.isVisible = true;
    const feather = [];
    for (const [x, y] of this.feather.points) {
      const d = Math.min(x + hw, hw - x, y + hh, hh - y);
      const c = edgeColourAt(p, x, y, hw, hh);
      feather.push(c[0], c[1], c[2], Math.max(0, 1 - d / FEATHER_PX));
    }
    this.feather.mesh.updateVerticesData(BABYLON.VertexBuffer.ColorKind, feather);
    this.feather.mesh.isVisible = true;
  }
  snapshot() {
    return {
      state: this.state,
      visible: this.outer?.mesh.isVisible ?? false,
      feather: this.feather?.mesh.isVisible ?? false,
      paintedRect: this.rect
    };
  }
  dispose() {
    this.disposed = true;
    this.generation++;
    this.outerMat.dispose();
    this.featherMat.dispose();
    this.outer?.mesh.dispose();
    this.feather?.mesh.dispose();
  }
};

export {
  EXTEND_ROOMS,
  SAMPLE_CELL_PX,
  FEATHER_PX,
  SHADE_MAX,
  SHADE_FADE,
  shadeAlpha,
  edgeProfiles,
  edgeColourAt,
  BackdropExtension
};
