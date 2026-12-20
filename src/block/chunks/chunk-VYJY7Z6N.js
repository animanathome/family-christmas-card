import {
  TapHintLogic,
  chestUV,
  hintPose,
  hintStartPoint,
  layerUVToScene
} from "./chunk-A7FEIUN4.js";
import {
  POINTER_ASPECT,
  POINTER_TIP_U,
  POINTER_TIP_V,
  PointerIcon
} from "./chunk-UX4QGHN2.js";
import {
  cardEvents
} from "./chunk-FRXIQ56O.js";
import {
  sceneToViewFramed
} from "./chunk-CCTL5RDT.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/tap-hint.ts
import * as GUI from "@babylonjs/gui";
var ICON_FRACTION = 0.075;
var RING_COLOR = "#ffffff";
var RIPPLE_MAX = 0.75;
var TapHint = class {
  constructor(deps) {
    __publicField(this, "deps", deps);
    __publicField(this, "logic", new TapHintLogic());
    __publicField(this, "ui");
    __publicField(this, "icon");
    __publicField(this, "ring");
    __publicField(this, "frameObserver");
    __publicField(this, "start", null);
    __publicField(this, "unsubs", []);
    __publicField(this, "onPointerDown", () => {
      this.logic.noteAnyTap();
      this.draw();
    });
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI("tapHintUI", true, deps.scene);
    this.ui.isForeground = true;
    this.ring = new GUI.Ellipse("tapHintRing");
    this.ring.color = RING_COLOR;
    this.ring.thickness = 3;
    this.ring.background = "";
    this.ring.shadowColor = "rgba(0,0,0,0.45)";
    this.ring.shadowBlur = 6;
    this.setupOverlayControl(this.ring);
    this.icon = new PointerIcon("tapHintPointer");
    this.setupOverlayControl(this.icon);
    deps.canvas.addEventListener("pointerdown", this.onPointerDown, true);
    this.unsubs.push(
      cardEvents.on("toggleSinger", (id) => this.logic.noteCharacterTap(id)),
      cardEvents.on("tapDog", () => this.logic.noteCharacterTap("moka"))
    );
    this.frameObserver = deps.scene.onBeforeRenderObservable.add(() => this.tick());
  }
  snapshot() {
    return this.logic.snapshot();
  }
  dispose() {
    if (this.frameObserver) this.deps.scene.onBeforeRenderObservable.remove(this.frameObserver);
    this.frameObserver = null;
    this.deps.canvas.removeEventListener("pointerdown", this.onPointerDown, true);
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.ui.dispose();
  }
  setupOverlayControl(c) {
    c.isHitTestVisible = false;
    c.isPointerBlocker = false;
    c.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;
    c.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP;
    c.isVisible = false;
    this.ui.addControl(c);
  }
  tick() {
    const dt = Math.min(0.1, Math.max(0, this.deps.scene.getEngine().getDeltaTime() / 1e3));
    const ctx = {
      lightsOn: this.deps.lightsOn(),
      editing: this.deps.editing(),
      paused: this.deps.paused(),
      singing: this.deps.singing()
    };
    const wasActive = this.logic.active;
    const active = this.logic.update(dt, ctx, prefersReducedMotion(), Math.random, (id) => !!this.targetPoint(id));
    if (active !== wasActive) this.start = null;
    this.draw();
  }
  /** Chest point of a character in GUI px, or null when it is off screen. */
  targetPoint(id) {
    const t = this.deps.getTargets().find((h2) => h2.def.id === id);
    if (!t) return null;
    const { width: w, height: h } = this.ui.getSize();
    const fit = this.deps.getFit(w, h);
    const uv = chestUV(t.def.kind, t.mask);
    const s = layerUVToScene(t, uv.u, uv.v);
    const p = sceneToViewFramed(fit, s.x, s.y);
    const pad = Math.min(w, h) * 0.02;
    if (p.x < fit.vx + pad || p.y < fit.vy + pad || p.x > fit.vx + fit.vw - pad || p.y > fit.vy + fit.vh - pad) {
      return null;
    }
    return p;
  }
  draw() {
    const active = this.logic.active;
    const target = active ? this.targetPoint(active.target) : null;
    if (!active || !target) {
      this.icon.isVisible = false;
      this.ring.isVisible = false;
      return;
    }
    const { width: w, height: h } = this.ui.getSize();
    const size = Math.max(24, ICON_FRACTION * h);
    const iconW = size * POINTER_ASPECT;
    if (!this.start) this.start = hintStartPoint(target, w, h, size * 1.2);
    const pose = hintPose(active.t, active.reduced);
    const x = this.start.x + (target.x - this.start.x) * pose.travel;
    const y = this.start.y + (target.y - this.start.y) * pose.travel;
    this.icon.isVisible = true;
    this.icon.widthInPixels = iconW;
    this.icon.heightInPixels = size;
    this.icon.leftInPixels = x - POINTER_TIP_U * iconW;
    this.icon.topInPixels = y - POINTER_TIP_V * size;
    this.icon.alpha = pose.alpha;
    this.icon.scaleX = pose.scale;
    this.icon.scaleY = pose.scale;
    if (pose.ripple) {
      const r = Math.max(2, size * RIPPLE_MAX * pose.ripple.k);
      this.ring.isVisible = true;
      this.ring.thickness = Math.max(2, size * 0.05);
      this.ring.widthInPixels = r * 2;
      this.ring.heightInPixels = r * 2;
      this.ring.leftInPixels = target.x - r;
      this.ring.topInPixels = target.y - r;
      this.ring.alpha = pose.ripple.alpha * pose.alpha;
    } else {
      this.ring.isVisible = false;
    }
  }
};
function prefersReducedMotion() {
  try {
    return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export {
  TapHint
};
