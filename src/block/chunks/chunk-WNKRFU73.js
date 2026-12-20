import {
  LineBag,
  PRELOAD_LINES
} from "./chunk-WCX6GGQW.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/preload-hud.ts
import * as GUI from "@babylonjs/gui";
var FONT = 'Georgia, "Times New Roman", serif';
var WHITE = "#ffffff";
var BAR_WIDTH = 0.35;
var HAND_STROKE_PER_H = 2.5 / 60 * 0.045;
var LINE_SECONDS = 2.6;
var LINE_MAX_WIDTH = 0.86;
var LINE_FADE = 0.3;
var PreloadHud = class {
  constructor(scene) {
    __publicField(this, "ui");
    __publicField(this, "black");
    __publicField(this, "line");
    __publicField(this, "box");
    __publicField(this, "outline");
    __publicField(this, "fill");
    __publicField(this, "bag", new LineBag(PRELOAD_LINES));
    __publicField(this, "lineT", 0);
    __publicField(this, "shown", 0);
    /** Shown fill when loading ended (start of the glide to 100 %). */
    __publicField(this, "finishFrom", -1);
    __publicField(this, "gone", false);
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI("preloadUI", true, scene);
    this.black = new GUI.Rectangle("preloadBlack");
    this.black.width = 1;
    this.black.height = 1;
    this.black.thickness = 0;
    this.black.background = "#000000";
    this.setup(this.black);
    this.line = new GUI.TextBlock("preloadLine", this.bag.next());
    this.line.fontFamily = FONT;
    this.line.fontStyle = "italic";
    this.line.color = WHITE;
    this.line.alpha = 0;
    this.line.textWrapping = GUI.TextWrapping.WordWrap;
    this.line.textHorizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_CENTER;
    this.line.textVerticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_BOTTOM;
    this.setup(this.line);
    this.box = new GUI.Container("preloadBar");
    this.setup(this.box);
    this.outline = new GUI.Rectangle("preloadBarOutline");
    this.outline.color = WHITE;
    this.outline.background = "";
    this.outline.isHitTestVisible = false;
    this.box.addControl(this.outline);
    this.fill = new GUI.Rectangle("preloadBarFill");
    this.fill.thickness = 0;
    this.fill.background = WHITE;
    this.fill.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;
    this.fill.isHitTestVisible = false;
    this.fill.isVisible = false;
    this.box.addControl(this.fill);
  }
  /** Babylon layer of this GUI (preloader.ts keeps it above the card's own GUI). */
  get layer() {
    return this.ui.layer;
  }
  /** The black has fully lifted. */
  isGone() {
    return this.gone;
  }
  update(dt, s) {
    if (this.isGone()) return;
    const { width: w, height: h } = this.ui.getSize();
    if (w <= 0 || h <= 0) return;
    const f = s.finish;
    if (f.step === "loading") {
      this.shown = Math.max(this.shown, this.shown + (s.progress - this.shown) * (1 - Math.exp(-8 * dt)));
      if (s.progress - this.shown < 2e-3) this.shown = Math.max(this.shown, s.progress);
    } else {
      if (this.finishFrom < 0) this.finishFrom = this.shown;
      this.shown = this.finishFrom + (1 - this.finishFrom) * f.fillToFull;
    }
    const barAlpha = f.barAlpha;
    this.black.alpha = f.blackAlpha;
    if (f.step === "ready") {
      this.gone = true;
      this.black.isVisible = false;
      this.box.isVisible = false;
      this.line.isVisible = false;
      return;
    }
    this.lineT += dt;
    if (f.step !== "loading" && this.lineT > LINE_FADE && this.lineT <= LINE_SECONDS - LINE_FADE + dt) {
      this.lineT = Math.min(this.lineT, LINE_SECONDS - LINE_FADE);
    }
    if (this.lineT >= LINE_SECONDS) {
      this.lineT -= LINE_SECONDS;
      this.line.text = this.bag.next();
    }
    const lineAlpha = Math.max(0, Math.min(1, this.lineT / LINE_FADE, (LINE_SECONDS - this.lineT) / LINE_FADE));
    const stroke = Math.max(1, HAND_STROKE_PER_H * h);
    const barW = Math.round(BAR_WIDTH * w);
    const barH = Math.max(8, Math.round(h * 0.014));
    const inset = stroke + Math.max(1, stroke * 0.75);
    const fillH = Math.max(2, barH - 2 * inset);
    const fontSize = Math.max(12, Math.round(h * 0.026));
    this.box.isVisible = barAlpha > 0.01;
    this.box.alpha = barAlpha;
    this.box.widthInPixels = barW;
    this.box.heightInPixels = barH;
    this.outline.thickness = stroke;
    this.outline.cornerRadius = barH / 2;
    this.fill.isVisible = this.shown > 1e-3;
    this.fill.leftInPixels = inset;
    this.fill.heightInPixels = fillH;
    this.fill.widthInPixels = Math.max(fillH, this.shown * (barW - 2 * inset));
    this.fill.cornerRadius = fillH / 2;
    this.line.isVisible = this.box.isVisible;
    this.line.alpha = barAlpha * lineAlpha;
    this.line.fontSize = fontSize;
    this.line.lineSpacing = Math.round(fontSize * 0.2);
    this.line.widthInPixels = Math.round(LINE_MAX_WIDTH * w);
    const lineBoxH = Math.round(fontSize * 3.2);
    this.line.heightInPixels = lineBoxH;
    this.line.topInPixels = -(barH / 2 + h * 0.025 + lineBoxH / 2);
  }
  snapshot() {
    return {
      black: this.black.isVisible,
      blackAlpha: Math.round(this.black.alpha * 100) / 100,
      barAlpha: Math.round(this.box.alpha * 100) / 100,
      shownProgress: Math.round(this.shown * 100) / 100,
      gone: this.isGone()
    };
  }
  dispose() {
    this.ui.dispose();
  }
  setup(c) {
    c.isHitTestVisible = false;
    c.isPointerBlocker = false;
    this.ui.addControl(c);
  }
};

export {
  PreloadHud
};
