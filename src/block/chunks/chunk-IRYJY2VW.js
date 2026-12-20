import {
  GOLD_ART,
  HOLLY_ART,
  drawNineSlice,
  nineSliceLayout
} from "./chunk-SLAU4R4Y.js";
import {
  towardCameraZ
} from "./chunk-ZOAACUYC.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/frame-overlay.ts
import * as BABYLON from "@babylonjs/core";
var FRAME_CORNER_PIN_ID = "frameCorner";
var FRAME_EDGE_PIN_ID = "frameEdge";
var FRAME_ALPHA_INDEX = 5e3;
var FRAME_STYLES = [
  { id: "holly", label: "Frame: holly", cornerPin: FRAME_CORNER_PIN_ID, edgePin: FRAME_EDGE_PIN_ID, art: HOLLY_ART, alphaIndex: FRAME_ALPHA_INDEX },
  { id: "gold", label: "Frame: gold", cornerPin: "frameGoldCorner", edgePin: "frameGoldEdge", art: GOLD_ART, alphaIndex: FRAME_ALPHA_INDEX + 1 }
];
var FRAME_DEFAULT_VISIBLE = { holly: false, gold: true };
var FRAME_Z = 900;
var FrameOverlay = class {
  constructor(scene, getCamera, isEnabled, load, opts = {}) {
    __publicField(this, "scene", scene);
    __publicField(this, "getCamera", getCamera);
    __publicField(this, "isEnabled", isEnabled);
    __publicField(this, "load", load);
    __publicField(this, "mesh", null);
    __publicField(this, "material", null);
    __publicField(this, "surface", null);
    __publicField(this, "images", null);
    __publicField(this, "layout", null);
    __publicField(this, "builtKey", "");
    __publicField(this, "rebuilds", 0);
    __publicField(this, "generation", 0);
    __publicField(this, "pinKey", "null");
    __publicField(this, "state", "no-pins");
    __publicField(this, "error", null);
    __publicField(this, "observer");
    __publicField(this, "createSurface");
    __publicField(this, "getScreen");
    __publicField(this, "art");
    __publicField(this, "name");
    __publicField(this, "alphaIndex");
    this.art = opts.art ?? HOLLY_ART;
    this.name = "frameOverlay" + (opts.name ? "-" + opts.name : "");
    this.alphaIndex = opts.alphaIndex ?? FRAME_ALPHA_INDEX;
    this.createSurface = opts.createSurface ?? ((w, h) => createDynamicSurface(scene, w, h, this.name + "Canvas"));
    this.getScreen = opts.getScreen ?? ((cam) => engineScreen(scene.getEngine(), cam));
    this.observer = scene.onBeforeRenderObservable.add(() => this.sync());
  }
  /** Apply the corner + edge pins (either missing = no frame). Reloads only when they changed. */
  async setPins(pins) {
    const corner = pins.corner ?? null;
    const edge = pins.edge ?? null;
    const key = JSON.stringify(corner && edge ? [corner, edge] : null);
    if (key === this.pinKey) return;
    this.pinKey = key;
    const gen = ++this.generation;
    if (!corner || !edge) {
      this.state = "no-pins";
      this.clear();
      return;
    }
    this.state = "loading";
    let loaded = [null, null];
    try {
      loaded = await Promise.all([this.load(corner), this.load(edge)]);
    } catch (err) {
      console.warn("[ChristmasCard] Failed to load the frame art.", err);
    }
    if (gen !== this.generation) return;
    if (!loaded[0] || !loaded[1]) {
      this.state = "load-failed";
      this.clear();
      return;
    }
    this.state = "ready";
    this.clear();
    this.images = { corner: loaded[0], edge: loaded[1] };
    this.createMesh();
    this.sync();
  }
  /** True when the frame is on screen (art loaded, composed and showFrame on). */
  isDrawing() {
    return !!this.mesh && !!this.surface && this.mesh.isVisible && this.isEnabled();
  }
  /** The frame plane (null when there is no frame). Exposed for checks. */
  getMesh() {
    return this.mesh;
  }
  /** Current 9-slice layout in device px (null until composed). Exposed for checks. */
  getLayout() {
    return this.layout;
  }
  snapshot() {
    const l = this.layout;
    const mesh = this.mesh;
    return {
      state: this.state,
      loaded: !!this.images,
      corner: this.images ? imageSize(this.images.corner) : null,
      edge: this.images ? imageSize(this.images.edge) : null,
      enabled: this.isEnabled(),
      meshVisible: mesh?.isVisible ?? false,
      drawing: this.isDrawing(),
      canvas: l ? { w: l.width, h: l.height } : null,
      size: this.builtKey || null,
      rebuilds: this.rebuilds,
      band: l ? Math.round(l.band) : null,
      cornerPx: l ? l.corner : null,
      tiles: l ? { top: l.top.length, bottom: l.bottom.length, left: l.left.length, right: l.right.length } : null,
      plane: mesh ? {
        x: Math.round(mesh.position.x),
        y: Math.round(mesh.position.y),
        z: Math.round(mesh.position.z),
        w: Math.round(mesh.scaling.x),
        h: Math.round(mesh.scaling.y)
      } : null,
      error: this.error
    };
  }
  /** Stretch over the visible card rect, apply the showFrame toggle, recompose on resize. */
  sync() {
    const mesh = this.mesh;
    if (!mesh) return;
    const enabled = this.isEnabled();
    const cam = this.getCamera();
    if (enabled && cam) {
      this.compose(this.getScreen(cam));
      const l = cam.orthoLeft ?? 0;
      const r = cam.orthoRight ?? 0;
      const t = cam.orthoTop ?? 0;
      const b = cam.orthoBottom ?? 0;
      mesh.position.set(cam.position.x + (l + r) / 2, cam.position.y + (t + b) / 2, FRAME_Z * towardCameraZ(this.scene));
      mesh.scaling.set(Math.max(1e-3, r - l), Math.max(1e-3, t - b), 1);
    }
    const visible = enabled && !!cam && !!this.surface;
    if (mesh.isVisible !== visible) mesh.isVisible = visible;
  }
  dispose() {
    this.generation++;
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    this.clear();
  }
  /** Rebuild the cached canvas only when the pixel size or DPR changed. */
  compose(screen) {
    const images = this.images;
    const material = this.material;
    if (!images || !material) return;
    const w = Math.round(screen.width);
    const h = Math.round(screen.height);
    if (w < 2 || h < 2) return;
    const key = `${w}x${h}@${screen.dpr.toFixed(3)}`;
    if (key === this.builtKey) return;
    this.builtKey = key;
    const layout = nineSliceLayout(w, h, screen.dpr, this.art);
    let surface = null;
    try {
      surface = this.createSurface(w, h);
      drawNineSlice(surface.ctx, layout, images.corner, images.edge);
      surface.commit();
    } catch (err) {
      surface?.dispose();
      this.error = "compose: " + (err instanceof Error ? err.message : String(err));
      console.warn("[FrameOverlay] could not compose the frame.", err);
      return;
    }
    this.error = null;
    surface.texture.hasAlpha = true;
    surface.texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    surface.texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    material.diffuseTexture = surface.texture;
    material.emissiveTexture = surface.texture;
    this.surface?.dispose();
    this.surface = surface;
    this.layout = layout;
    this.rebuilds++;
  }
  createMesh() {
    const mesh = BABYLON.MeshBuilder.CreatePlane(this.name, { size: 1 }, this.scene);
    mesh.isPickable = false;
    mesh.alphaIndex = this.alphaIndex;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isVisible = false;
    const mat = new BABYLON.StandardMaterial(this.name + "Mat", this.scene);
    mat.disableLighting = true;
    mat.diffuseColor = BABYLON.Color3.Black();
    mat.specularColor = BABYLON.Color3.Black();
    mat.emissiveColor = BABYLON.Color3.White();
    mat.useAlphaFromDiffuseTexture = true;
    mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mesh.material = mat;
    this.mesh = mesh;
    this.material = mat;
  }
  clear() {
    this.surface?.dispose();
    this.material?.dispose();
    this.mesh?.dispose();
    this.surface = null;
    this.material = null;
    this.mesh = null;
    this.images = null;
    this.layout = null;
    this.builtKey = "";
  }
};
function imageSize(src) {
  const s = src;
  const num = (v) => typeof v === "number" ? v : 0;
  return { w: s.naturalWidth || num(s.width), h: s.naturalHeight || num(s.height) };
}
function engineScreen(engine, cam) {
  const rw = engine.getRenderWidth();
  const rh = engine.getRenderHeight();
  const vp = cam.viewport;
  let dpr = 1 / Math.max(1e-3, engine.getHardwareScalingLevel());
  const cssWidth = engine.getRenderingCanvas()?.clientWidth ?? 0;
  if (cssWidth > 0) dpr = rw / cssWidth;
  return { width: rw * vp.width, height: rh * vp.height, dpr };
}
function createDynamicSurface(scene, width, height, name) {
  const texture = new BABYLON.DynamicTexture(
    name,
    { width, height },
    scene,
    false,
    BABYLON.Texture.BILINEAR_SAMPLINGMODE
  );
  return {
    texture,
    ctx: texture.getContext(),
    commit: () => texture.update(),
    dispose: () => texture.dispose()
  };
}

export {
  FRAME_CORNER_PIN_ID,
  FRAME_EDGE_PIN_ID,
  FRAME_ALPHA_INDEX,
  FRAME_STYLES,
  FRAME_DEFAULT_VISIBLE,
  FrameOverlay
};
