import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/turn-phone-prompt.ts
import * as GUI from "@babylonjs/gui";
var PORTRAIT_ASPECT_LIMIT = 1.5;
var VEIL = "rgba(12,8,20,0.72)";
var STROKE = "#ffffff";
var TEXT = "Turn your phone sideways";
var FONT_FAMILY = 'Georgia, "Times New Roman", serif';
var ICON_WIDTH_FRACTION = 0.45;
var BOX = 240;
var HAND_HEIGHT_FRACTION = 0.045;
var HAND_MIN_PX = 24;
var HAND_STROKE_PER_PX = 2.5 / 60;
var HIDDEN_UIS = ["tapHintUI", "editUI", "musicUI"];
var HIDDEN_CONTROLS = [["introUI", "introPrompt"]];
var UPRIGHT = { x: 34, y: 34, w: 76, h: 140 };
var SIDEWAYS = { x: 66, y: 130, w: 140, h: 76 };
var RADIUS = 14;
var ARROW = ["M134 48 C168 50 190 72 192 104", "M177 92 L192 107 L206 91"];
var CYCLE = { fadeIn: 0.4, turn: 1.2, hold: 1, fadeOut: 0.4 };
var CYCLE_SECONDS = CYCLE.fadeIn + CYCLE.turn + CYCLE.hold + CYCLE.fadeOut;
function needsTurnPrompt(w, h) {
  return w > 0 && h > 0 && h / w > PORTRAIT_ASPECT_LIMIT;
}
function phonePose(t) {
  const u = (t % CYCLE_SECONDS + CYCLE_SECONDS) % CYCLE_SECONDS;
  const a = { cx: UPRIGHT.x + UPRIGHT.w / 2, cy: UPRIGHT.y + UPRIGHT.h / 2 };
  const b = { cx: SIDEWAYS.x + SIDEWAYS.w / 2, cy: SIDEWAYS.y + SIDEWAYS.h / 2 };
  let k = 0;
  let alpha = 1;
  if (u < CYCLE.fadeIn) {
    alpha = u / CYCLE.fadeIn;
  } else if (u < CYCLE.fadeIn + CYCLE.turn) {
    const s = (u - CYCLE.fadeIn) / CYCLE.turn;
    k = s * s * (3 - 2 * s);
  } else {
    k = 1;
    const out = u - (CYCLE.fadeIn + CYCLE.turn + CYCLE.hold);
    if (out > 0) alpha = 1 - out / CYCLE.fadeOut;
  }
  return { cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, angle: Math.PI / 2 * k, alpha };
}
var cachedArrow = null;
function arrowPaths() {
  if (!cachedArrow) cachedArrow = ARROW.map((d) => new Path2D(d));
  return cachedArrow;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
var TurnPhoneIcon = class extends GUI.Control {
  constructor() {
    super(...arguments);
    /** Loop time; null draws the still icon (reduced motion). */
    __publicField(this, "time", null);
    /** Stroke width in screen px. */
    __publicField(this, "strokePx", 2);
  }
  _getTypeName() {
    return "TurnPhoneIcon";
  }
  _draw(context) {
    const ctx = context;
    const m = this._currentMeasure;
    if (m.width <= 0 || m.height <= 0) return;
    const k = Math.min(m.width, m.height) / BOX;
    ctx.save();
    ctx.translate(m.left + (m.width - BOX * k) / 2, m.top + (m.height - BOX * k) / 2);
    ctx.scale(k, k);
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = STROKE;
    ctx.lineWidth = this.strokePx / k;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([1, 13]);
    roundRect(ctx, UPRIGHT.x, UPRIGHT.y, UPRIGHT.w, UPRIGHT.h, RADIUS);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const p of arrowPaths()) ctx.stroke(p);
    if (this.time === null) {
      roundRect(ctx, SIDEWAYS.x, SIDEWAYS.y, SIDEWAYS.w, SIDEWAYS.h, RADIUS);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(190, 158);
      ctx.lineTo(190, 178);
      ctx.stroke();
    } else {
      const pose = phonePose(this.time);
      ctx.globalAlpha *= Math.max(0, Math.min(1, pose.alpha));
      ctx.translate(pose.cx, pose.cy);
      ctx.rotate(pose.angle);
      roundRect(ctx, -UPRIGHT.w / 2, -UPRIGHT.h / 2, UPRIGHT.w, UPRIGHT.h, RADIUS);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, -54);
      ctx.lineTo(10, -54);
      ctx.stroke();
    }
    ctx.restore();
  }
};
var TurnPhonePrompt = class {
  constructor(scene) {
    __publicField(this, "scene", scene);
    __publicField(this, "ui");
    __publicField(this, "veil");
    __publicField(this, "icon");
    __publicField(this, "label");
    __publicField(this, "observer");
    __publicField(this, "shown", false);
    __publicField(this, "time", 0);
    __publicField(this, "shows", 0);
    __publicField(this, "hiddenControls", []);
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI("turnPhoneUI", true, scene);
    this.ui.isForeground = true;
    this.veil = new GUI.Rectangle("turnPhoneVeil");
    this.veil.width = 1;
    this.veil.height = 1;
    this.veil.thickness = 0;
    this.veil.background = VEIL;
    this.veil.isPointerBlocker = true;
    this.ui.addControl(this.veil);
    this.icon = new TurnPhoneIcon("turnPhoneIcon");
    this.icon.isHitTestVisible = false;
    this.icon.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP;
    this.ui.addControl(this.icon);
    this.label = new GUI.TextBlock("turnPhoneText", TEXT);
    this.label.color = STROKE;
    this.label.fontFamily = FONT_FAMILY;
    this.label.fontStyle = "italic";
    this.label.isHitTestVisible = false;
    this.label.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP;
    this.label.textWrapping = true;
    this.label.textVerticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP;
    this.ui.addControl(this.label);
    this.ui.rootContainer.isVisible = false;
    this.observer = scene.onBeforeRenderObservable.add(() => this.tick());
  }
  /** Live check (not last frame's), so a tap right after turning the phone is never swallowed. */
  isShowing() {
    const engine = this.scene.getEngine();
    return needsTurnPrompt(engine.getRenderWidth(), engine.getRenderHeight());
  }
  snapshot() {
    const engine = this.scene.getEngine();
    return { showing: this.shown, shows: this.shows, view: [engine.getRenderWidth(), engine.getRenderHeight()] };
  }
  dispose() {
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    this.observer = null;
    if (this.shown) this.setShown(false);
    this.ui.dispose();
  }
  tick() {
    const show = this.isShowing();
    if (show !== this.shown) this.setShown(show);
    if (!show) return;
    const dt = Math.min(0.1, Math.max(0, this.scene.getEngine().getDeltaTime() / 1e3));
    this.time += dt;
    this.layout();
  }
  layout() {
    const { width: w, height: h } = this.ui.getSize();
    const box = Math.min(w * ICON_WIDTH_FRACTION, h * 0.5);
    const fontPx = Math.round(Math.max(16, Math.min(40, w * 0.06)));
    const gap = fontPx * 0.9;
    const top = (h - (box + gap + fontPx * 1.4)) / 2;
    this.icon.widthInPixels = box;
    this.icon.heightInPixels = box;
    this.icon.topInPixels = top;
    this.icon.strokePx = HAND_STROKE_PER_PX * Math.max(HAND_MIN_PX, HAND_HEIGHT_FRACTION * h);
    this.icon.time = prefersReducedMotion() ? null : this.time;
    this.icon.markAsDirty();
    this.label.fontSize = fontPx;
    this.label.widthInPixels = w * 0.9;
    this.label.heightInPixels = fontPx * 2.8;
    this.label.topInPixels = top + box + gap;
  }
  setShown(show) {
    this.shown = show;
    this.ui.rootContainer.isVisible = show;
    for (const t of this.scene.textures) {
      if (t instanceof GUI.AdvancedDynamicTexture && HIDDEN_UIS.includes(t.name)) t.rootContainer.isVisible = !show;
    }
    if (show) {
      this.shows++;
      this.time = 0;
      this.hiddenControls = [];
      for (const [uiName, name] of HIDDEN_CONTROLS) {
        const ui = this.scene.textures.find((t) => t instanceof GUI.AdvancedDynamicTexture && t.name === uiName);
        const control = ui?.getControlByName(name);
        if (control) {
          this.hiddenControls.push({ control, wasVisible: control.isVisible });
          control.isVisible = false;
        }
      }
      this.layout();
    } else {
      for (const h of this.hiddenControls) h.control.isVisible = h.wasVisible;
      this.hiddenControls = [];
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
  PORTRAIT_ASPECT_LIMIT,
  needsTurnPrompt,
  phonePose,
  TurnPhonePrompt
};
