import {
  FRAME_ALPHA_INDEX
} from "./chunk-IRYJY2VW.js";
import {
  towardCameraZ
} from "./chunk-ZOAACUYC.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/guide-lines.ts
import * as BABYLON from "@babylonjs/core";
var GUIDE_ALPHA_INDEX = FRAME_ALPHA_INDEX - 1;
var GUIDE_Z = 890;
function guideLines() {
  const out = [];
  for (let i = 1; i < 8; i++) {
    out.push({ fraction: i / 8, kind: i === 4 ? "centre" : i % 2 === 0 ? "quarter" : "eighth" });
  }
  return out;
}
var STYLE = {
  centre: { core: 2, outline: 1, alpha: 0.9 },
  quarter: { core: 1.25, outline: 0.75, alpha: 0.65 },
  eighth: { core: 1, outline: 0.5, alpha: 0.35 }
};
var GuideLinesOverlay = class {
  constructor(scene, getCamera, isEnabled) {
    __publicField(this, "scene", scene);
    __publicField(this, "getCamera", getCamera);
    __publicField(this, "isEnabled", isEnabled);
    __publicField(this, "mesh");
    __publicField(this, "material");
    __publicField(this, "texture", null);
    __publicField(this, "builtKey", "");
    __publicField(this, "observer");
    const mesh = BABYLON.MeshBuilder.CreatePlane("editGuideLines", { size: 1 }, scene);
    mesh.isPickable = false;
    mesh.alphaIndex = GUIDE_ALPHA_INDEX;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isVisible = false;
    const mat = new BABYLON.StandardMaterial("editGuideLinesMat", scene);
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
    this.observer = scene.onBeforeRenderObservable.add(() => this.sync());
  }
  isDrawing() {
    return this.mesh.isVisible;
  }
  snapshot() {
    return {
      drawing: this.mesh.isVisible,
      size: this.builtKey || null,
      lines: guideLines().length
    };
  }
  sync() {
    const cam = this.getCamera();
    const enabled = this.isEnabled() && !!cam;
    if (enabled && cam) {
      this.compose(cam);
      const l = cam.orthoLeft ?? 0;
      const r = cam.orthoRight ?? 0;
      const t = cam.orthoTop ?? 0;
      const b = cam.orthoBottom ?? 0;
      this.mesh.position.set(cam.position.x + (l + r) / 2, cam.position.y + (t + b) / 2, GUIDE_Z * towardCameraZ(this.scene));
      this.mesh.scaling.set(Math.max(1e-3, r - l), Math.max(1e-3, t - b), 1);
    }
    const visible = enabled && !!this.texture;
    if (this.mesh.isVisible !== visible) this.mesh.isVisible = visible;
  }
  dispose() {
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    this.texture?.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.texture = null;
  }
  compose(cam) {
    const engine = this.scene.getEngine();
    const vp = cam.viewport;
    const w = Math.round(engine.getRenderWidth() * vp.width);
    const h = Math.round(engine.getRenderHeight() * vp.height);
    if (w < 2 || h < 2) return;
    const cssW = engine.getRenderingCanvas()?.clientWidth ?? 0;
    const dpr = cssW > 0 ? engine.getRenderWidth() / cssW : 1 / Math.max(1e-3, engine.getHardwareScalingLevel());
    const key = `${w}x${h}@${dpr.toFixed(3)}`;
    if (key === this.builtKey) return;
    this.builtKey = key;
    const tex = new BABYLON.DynamicTexture("editGuideLinesTex", { width: w, height: h }, this.scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    for (const line of guideLines()) {
      const s = STYLE[line.kind];
      const x = Math.round(line.fraction * w);
      const core = Math.max(1, Math.round(s.core * dpr));
      const outline = Math.max(1, Math.round(s.outline * dpr));
      const left = x - Math.floor(core / 2);
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = "rgba(20,10,6,0.9)";
      ctx.fillRect(left - outline, 0, core + outline * 2, h);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(left, 0, core, h);
    }
    ctx.globalAlpha = 1;
    tex.update();
    tex.hasAlpha = true;
    tex.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    this.material.diffuseTexture = tex;
    this.material.emissiveTexture = tex;
    this.texture?.dispose();
    this.texture = tex;
  }
};

export {
  GUIDE_ALPHA_INDEX,
  guideLines,
  GuideLinesOverlay
};
