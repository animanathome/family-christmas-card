import {
  LOOP_SECONDS
} from "../chunks/chunk-HBRJA6RS.js";
import {
  getContentAssetRef,
  resolveStorageUrl
} from "../chunks/chunk-RUJEQURJ.js";
import {
  towardCameraZ
} from "../chunks/chunk-ZOAACUYC.js";
import {
  __publicField
} from "../chunks/chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/singing-heads.ts
import * as BABYLON from "@babylonjs/core";
var HEAD_FRAME_COUNT = 157;
var FADE_SECONDS = 0.08;
var HEAD_ATLASES = {
  manu: {
    pinId: "singHeadManu",
    cols: 15,
    rows: 11,
    tileW: 117,
    tileH: 152,
    rect: { left: 977.45, top: 219.59, width: 93.1, height: 121.14 }
  },
  ambre: {
    pinId: "singHeadAmbre",
    cols: 12,
    rows: 14,
    tileW: 133,
    tileH: 106,
    rect: { left: 180.41, top: 233.01, width: 105.83, height: 84.06 }
  },
  lani: {
    pinId: "singHeadLani",
    cols: 11,
    rows: 15,
    tileW: 132,
    tileH: 98,
    rect: { left: 311.63, top: 275.46, width: 105.52, height: 77.75 }
  },
  marlo: {
    pinId: "singHeadMarlo",
    cols: 12,
    rows: 14,
    tileW: 102,
    tileH: 92,
    rect: { left: 557, top: 414.5, width: 81, height: 73 }
  }
};
function headFrameAt(songTime) {
  const t = (songTime % LOOP_SECONDS + LOOP_SECONDS) % LOOP_SECONDS;
  return Math.min(HEAD_FRAME_COUNT - 1, Math.floor(t / LOOP_SECONDS * HEAD_FRAME_COUNT));
}
function headFrameUv(def, frame) {
  const W = def.cols * def.tileW;
  const H = def.rows * def.tileH;
  const col = frame % def.cols;
  const row = Math.floor(frame / def.cols);
  return {
    uOffset: (col * def.tileW + 0.5) / W,
    vOffset: (H - (row + 1) * def.tileH + 0.5) / H,
    uScale: (def.tileW - 1) / W,
    vScale: (def.tileH - 1) / H
  };
}
var SingingHeads = class {
  constructor(scene, views) {
    __publicField(this, "scene", scene);
    __publicField(this, "heads", []);
    __publicField(this, "loadStarted", false);
    __publicField(this, "disposed", false);
    for (const id of Object.keys(HEAD_ATLASES)) {
      const body = views.get(id);
      if (body) this.heads.push(this.createHead(id, HEAD_ATLASES[id], body));
    }
  }
  /** Fetch the atlases once (call after lights-on). A failed atlas leaves the static face. */
  load(assetRefs) {
    if (this.loadStarted) return;
    this.loadStarted = true;
    for (const head of this.heads) {
      const pin = getContentAssetRef(assetRefs, head.def.pinId);
      if (!pin?.url) {
        console.warn('[SingingHeads] No assetRefs pin "' + head.def.pinId + '".');
        continue;
      }
      void this.loadTexture(head, pin.url);
    }
  }
  loadedCount() {
    return this.heads.filter((h) => !!h.texture).length;
  }
  snapshot() {
    const out = {};
    for (const h of this.heads) out[h.id] = { visible: h.mesh.isVisible, frame: h.frame };
    return out;
  }
  /**
   * @param songTime audible audio-clock seconds since the loops started (null = not running)
   * @param isSinging the music engine's singing state
   */
  update(dt, songTime, isSinging) {
    const step = dt / FADE_SECONDS;
    for (const h of this.heads) {
      const want = !!h.texture && songTime !== null && isSinging(h.id);
      h.alpha = want ? Math.min(1, h.alpha + step) : Math.max(0, h.alpha - step);
      h.mesh.isVisible = h.alpha > 1e-3;
      if (!h.mesh.isVisible || !h.texture) continue;
      h.mesh.visibility = h.alpha;
      h.material.emissiveColor.copyFrom(h.body.material.emissiveColor);
      if (songTime !== null) {
        const frame = headFrameAt(songTime);
        if (frame !== h.frame) {
          h.frame = frame;
          const uv = headFrameUv(h.def, frame);
          h.texture.uOffset = uv.uOffset;
          h.texture.vOffset = uv.vOffset;
          h.texture.uScale = uv.uScale;
          h.texture.vScale = uv.vScale;
        }
      }
    }
  }
  dispose() {
    this.disposed = true;
    for (const h of this.heads) {
      h.texture?.dispose();
      h.material.dispose();
      h.mesh.dispose();
    }
    this.heads = [];
  }
  createHead(id, def, body) {
    const r = def.rect;
    const mesh = BABYLON.MeshBuilder.CreatePlane(
      "singHead-" + id,
      { width: r.width, height: r.height },
      this.scene
    );
    const b = body.def;
    mesh.parent = body.mesh;
    mesh.position.set(
      r.left + r.width / 2 - (b.left + b.width / 2),
      b.top + b.height / 2 - (r.top + r.height / 2),
      0.25 * towardCameraZ(this.scene)
    );
    mesh.isPickable = false;
    mesh.alphaIndex = body.mesh.alphaIndex + 0.5;
    const material = new BABYLON.StandardMaterial("singHeadMat-" + id, this.scene);
    material.disableLighting = true;
    material.diffuseColor = new BABYLON.Color3(0, 0, 0);
    material.emissiveColor = new BABYLON.Color3(1, 1, 1);
    material.specularColor = new BABYLON.Color3(0, 0, 0);
    material.backFaceCulling = false;
    material.useAlphaFromDiffuseTexture = true;
    material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
    mesh.material = material;
    mesh.isVisible = false;
    mesh.visibility = 0;
    return { id, def, body, mesh, material, texture: null, alpha: 0, frame: -1 };
  }
  async loadTexture(head, storageUrl) {
    let url = storageUrl;
    try {
      url = await resolveStorageUrl(storageUrl);
    } catch (err) {
      console.warn('[SingingHeads] could not resolve "' + head.def.pinId + '"; trying it as-is.', err);
    }
    if (this.disposed) return;
    const texture = await new Promise((resolve) => {
      const tex = new BABYLON.Texture(url, this.scene, {
        noMipmap: true,
        samplingMode: BABYLON.Texture.BILINEAR_SAMPLINGMODE,
        onLoad: () => resolve(tex),
        onError: (message) => {
          console.warn('[SingingHeads] failed to load "' + head.def.pinId + '"', message);
          tex.dispose();
          resolve(null);
        }
      });
    });
    if (!texture) return;
    if (this.disposed) {
      texture.dispose();
      return;
    }
    texture.hasAlpha = true;
    texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
    texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    texture.uRotationCenter = 0;
    texture.vRotationCenter = 0;
    const uv = headFrameUv(head.def, 0);
    texture.uOffset = uv.uOffset;
    texture.vOffset = uv.vOffset;
    texture.uScale = uv.uScale;
    texture.vScale = uv.vScale;
    head.frame = 0;
    head.material.diffuseTexture = texture;
    head.material.emissiveTexture = texture;
    head.texture = texture;
  }
};
export {
  HEAD_ATLASES,
  HEAD_FRAME_COUNT,
  SingingHeads,
  headFrameAt,
  headFrameUv
};
