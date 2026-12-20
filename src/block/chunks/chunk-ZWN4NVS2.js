import {
  towardCameraZ
} from "./chunk-ZOAACUYC.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/contact-shadow.ts
import * as BABYLON from "@babylonjs/core";
var CONTACT_SHADOWS = {
  marlo: { cx: 618, cy: 748, width: 150, height: 18, opacity: 0.38 }
};
var ContactShadows = class {
  constructor(scene, views) {
    __publicField(this, "byId", /* @__PURE__ */ new Map());
    __publicField(this, "meshes", []);
    __publicField(this, "materials", []);
    __publicField(this, "texture");
    this.texture = makeShadowTexture(scene);
    for (const [id, s] of Object.entries(CONTACT_SHADOWS)) {
      const body = views.get(id);
      if (!body) continue;
      const b = body.def;
      const mesh = BABYLON.MeshBuilder.CreatePlane("contactShadow-" + id, { width: s.width, height: s.height }, scene);
      mesh.parent = body.mesh;
      mesh.position.set(s.cx - (b.left + b.width / 2), b.top + b.height / 2 - s.cy, -0.2 * towardCameraZ(scene));
      mesh.isPickable = false;
      mesh.alphaIndex = body.mesh.alphaIndex - 0.5;
      const mat = new BABYLON.StandardMaterial("contactShadowMat-" + id, scene);
      mat.disableLighting = true;
      mat.diffuseTexture = this.texture;
      mat.useAlphaFromDiffuseTexture = true;
      mat.diffuseColor = BABYLON.Color3.Black();
      mat.emissiveColor = BABYLON.Color3.Black();
      mat.specularColor = BABYLON.Color3.Black();
      mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
      mat.backFaceCulling = false;
      mat.alpha = s.opacity;
      mesh.material = mat;
      this.meshes.push(mesh);
      this.materials.push(mat);
      this.byId.set(id, mesh);
    }
  }
  /** Hide each shadow whose layer is currently drawn by clips that carry their own shadow. */
  sync(clipsShowing) {
    for (const [id, mesh] of this.byId) mesh.isVisible = !clipsShowing(id);
  }
  shadowVisible(id) {
    return this.byId.get(id)?.isVisible ?? null;
  }
  dispose() {
    this.byId.clear();
    for (const m of this.meshes) m.dispose();
    for (const m of this.materials) m.dispose();
    this.meshes = [];
    this.materials = [];
    this.texture.dispose();
  }
};
function makeShadowTexture(scene) {
  const tex = new BABYLON.DynamicTexture("contactShadowTex", { width: 128, height: 128 }, scene, true);
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.45, "rgba(0,0,0,0.75)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  tex.hasAlpha = true;
  tex.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  tex.update();
  return tex;
}

export {
  CONTACT_SHADOWS,
  ContactShadows
};
