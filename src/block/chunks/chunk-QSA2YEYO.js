import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/intro.ts
import * as GUI from "@babylonjs/gui";
var DARK_COLOR = "#0a0604";
var DARK_ALPHA = 0.9;
var FADE_SECONDS = 0.15;
var PROMPT_TEXT = "Tap to turn on the lights and music";
var IntroOverlay = class {
  constructor(scene, onLightsOn, isBlocked = () => false) {
    __publicField(this, "onLightsOn", onLightsOn);
    __publicField(this, "isBlocked", isBlocked);
    __publicField(this, "ui");
    __publicField(this, "overlay");
    __publicField(this, "prompt");
    __publicField(this, "time", 0);
    __publicField(this, "fadeT", -1);
    __publicField(this, "done", false);
    __publicField(this, "host", null);
    __publicField(this, "lastPointerType", "");
    /** Seconds since a touch pointerup that has no touchend yet (-1 = none). */
    __publicField(this, "touchFallback", -1);
    __publicField(this, "onPointerDown", (ev) => {
      this.lastPointerType = ev.pointerType ?? "";
    });
    /** Native touchend / click: a real user gesture on every browser, so audio can start here. */
    __publicField(this, "onNativeTap", () => {
      if (!this.done && !this.isBlocked()) this.turnOn();
    });
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI("introUI", true, scene);
    this.ui.idealHeight = 756;
    this.overlay = new GUI.Rectangle("introOverlay");
    this.overlay.width = 1;
    this.overlay.height = 1;
    this.overlay.thickness = 0;
    this.overlay.background = DARK_COLOR;
    this.overlay.alpha = DARK_ALPHA;
    this.overlay.isPointerBlocker = true;
    this.ui.addControl(this.overlay);
    this.prompt = new GUI.TextBlock("introPrompt", PROMPT_TEXT);
    this.prompt.color = "#ffe2a0";
    this.prompt.fontSize = 44;
    this.prompt.fontFamily = 'Georgia, "Times New Roman", serif';
    this.prompt.fontStyle = "italic";
    this.prompt.shadowColor = "#ffb347";
    this.prompt.shadowBlur = 28;
    this.prompt.isHitTestVisible = false;
    this.ui.addControl(this.prompt);
    this.prompt.textWrapping = true;
    this.prompt.width = 0.9;
    this.overlay.onPointerUpObservable.add(() => {
      if (this.isBlocked() || this.done) return;
      if (this.lastPointerType === "touch") this.touchFallback = 0;
      else this.turnOn();
    });
    if (typeof window !== "undefined") {
      this.host = window;
      this.host.addEventListener("pointerdown", this.onPointerDown, { capture: true, passive: true });
      this.host.addEventListener("touchend", this.onNativeTap, { capture: true, passive: true });
      this.host.addEventListener("click", this.onNativeTap, { capture: true, passive: true });
    }
  }
  isDone() {
    return this.done;
  }
  /** Same path as a tap (used by tests / jump points). */
  turnOn() {
    if (this.done) return;
    this.done = true;
    this.touchFallback = -1;
    this.fadeT = 0;
    this.overlay.isPointerBlocker = false;
    this.overlay.isHitTestVisible = false;
    this.prompt.isVisible = false;
    this.onLightsOn();
  }
  update(dt) {
    this.time += dt;
    if (!this.done) {
      const p = 0.5 + 0.5 * Math.sin(this.time * 2.6);
      this.prompt.alpha = 0.65 + 0.35 * p;
      this.prompt.shadowBlur = 18 + 22 * p;
      if (this.touchFallback >= 0) {
        this.touchFallback += dt;
        if (this.touchFallback > 0.4 && !this.isBlocked()) this.turnOn();
      }
      return;
    }
    if (this.fadeT < 0) return;
    this.fadeT += dt;
    const k = Math.min(1, this.fadeT / FADE_SECONDS);
    this.overlay.alpha = DARK_ALPHA * (1 - k);
    if (k >= 1) {
      this.overlay.isVisible = false;
      this.fadeT = -1;
    }
  }
  dispose() {
    if (this.host) {
      this.host.removeEventListener("pointerdown", this.onPointerDown, { capture: true });
      this.host.removeEventListener("touchend", this.onNativeTap, { capture: true });
      this.host.removeEventListener("click", this.onNativeTap, { capture: true });
      this.host = null;
    }
    this.ui.dispose();
  }
};

export {
  IntroOverlay
};
