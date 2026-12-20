import {
  pickTarget
} from "./chunk-NDENGN6H.js";
import {
  DEFAULT_FRAMING,
  screenPerScenePx,
  viewFit,
  viewToSceneInside
} from "./chunk-CCTL5RDT.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/input.ts
import * as BABYLON from "@babylonjs/core";
var MIN_TAP_CSS_PX = 44;
var CardInput = class {
  constructor(scene, canvas, getTargets, isEnabled, onTap, getFit = (w, h) => viewFit(w, h, DEFAULT_FRAMING)) {
    __publicField(this, "scene", scene);
    __publicField(this, "canvas", canvas);
    __publicField(this, "getTargets", getTargets);
    __publicField(this, "isEnabled", isEnabled);
    __publicField(this, "onTap", onTap);
    __publicField(this, "getFit", getFit);
    __publicField(this, "observer");
    this.observer = scene.onPointerObservable.add((info) => {
      if (info.type !== BABYLON.PointerEventTypes.POINTERDOWN) return;
      if (!this.isEnabled()) return;
      const hit = this.hitAt(scene.pointerX, scene.pointerY);
      if (hit) this.onTap(hit);
    });
  }
  /** Canvas CSS px → tapped layer (or null). */
  hitAt(cssX, cssY) {
    const w = this.canvas.clientWidth || this.scene.getEngine().getRenderWidth();
    const h = this.canvas.clientHeight || this.scene.getEngine().getRenderHeight();
    const fit = this.getFit(w, h);
    const p = viewToSceneInside(fit, cssX, cssY);
    if (!p) return null;
    const minSize = MIN_TAP_CSS_PX / screenPerScenePx(fit);
    return pickTarget(p, this.getTargets(), minSize);
  }
  dispose() {
    if (this.observer) this.scene.onPointerObservable.remove(this.observer);
    this.observer = null;
  }
};

export {
  CardInput
};
