import * as BABYLON from '@babylonjs/core'
import * as GUI from '@babylonjs/gui'

import {
  EDIT_GROUPS,
  canFlip,
  clampScale,
  editGroup,
  groupIdOfLayer,
  groupRect,
  type CardLayout,
  type EditGroupId,
  type LayoutOverride,
} from './card-layout'
import {
  sceneToViewFramed,
  screenPerScenePx,
  viewFit,
  viewToSceneFramed,
  viewToWorld,
  type CameraFraming,
  type SceneTransform,
  type ViewFit,
} from './camera-framing'
import { SCENE_H, SCENE_W } from './scene-layout'
import { CameraMotion, clampZoom } from './camera-motion'
import { FRAME_STYLES, type FrameId } from './frame-overlay'
import { pickTarget, type HitTarget } from './hit-test'
import { LayerCentreLines } from './layer-centre-lines'
import { PARALLAX_STRENGTH_MAX, PARALLAX_STRENGTH_MIN } from './parallax'

/** Player-save key for the layout edits (kit readPlayerSave / writePlayerSave). */
export const LAYOUT_SAVE_KEY = 'card-layout'

const GOLD = '#ffd46b'
const CREAM = '#fff4dc'
const PANEL_BG = 'rgba(30,14,8,0.72)'
const HANDLE_PX = 14
/** Grab radius around the corner handle, CSS px (finger friendly). */
const HANDLE_GRAB_CSS = 22
/** Mouse wheel: zoom factor = exp(-deltaY × rate), so a 100 px notch is ~14 %, a fine scroll less. */
const WHEEL_RATE = 0.0015
/** Trackpad pinch (ctrl+wheel) sends small deltas: a stronger rate, still proportional. */
const PINCH_RATE = 0.01
/** One wheel event never zooms more than this many px worth (no big jumps). */
const MAX_WHEEL_DELTA = 120
/** Wheel ticks this close together are one gesture: they keep scaling the same element. */
const WHEEL_GESTURE_MS = 400
const SAVE_DEBOUNCE_MS = 300
const MIN_TAP_CSS_PX = 44
/** Zoom step of the +/- buttons and keys (10 %, eased like the wheel). */
const ZOOM_STEP = 1.1
/** One arrow-key tap pans this many screen px (eased); holding keeps panning. */
const ARROW_NUDGE_PX = 60
const ARROW_KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
const EDIT_HINT = 'Drag to move · wheel/pinch to scale · F flip · G grid'
const CAMERA_HINT = 'Drag to pan · pinch/scroll to zoom · Esc to exit camera mode'

export type EditModeHost = {
  scene: BABYLON.Scene
  canvas: HTMLCanvasElement
  layout: CardLayout
  getTargets: () => readonly HitTarget[]
  isPaused: () => boolean
  setPaused: (paused: boolean) => void
  save: (json: string) => Promise<void>
  /**
   * Bake the on-screen layout into content.json `layout` (Engine editor only), so a published
   * build keeps it: the player save is local to this browser and is not part of the Block.
   */
  publish?: () => void
  /** Gameplay parameter `editMode`, polled every rendered frame (update() stops while paused). */
  isEnabled: () => boolean
  /** Edit mode opened / closed (the finale title shows at full opacity while open). */
  onActiveChange?: (active: boolean) => void
}

type Gesture =
  | { kind: 'move'; id: EditGroupId; start: { x: number; y: number }; o0: LayoutOverride }
  | { kind: 'handle'; id: EditGroupId; anchor: { x: number; y: number }; d0: number; o0: LayoutOverride }
  | { kind: 'pinch'; id: EditGroupId; d0: number; mid0: { x: number; y: number }; o0: LayoutOverride }
  | { kind: 'pan'; start: { x: number; y: number }; f0: CameraFraming; scale0: number }
  | { kind: 'camPinch'; d0: number; w0: { x: number; y: number }; f0: CameraFraming; fit0: ViewFit }
  | { kind: 'sceneMove'; start: { x: number; y: number }; t0: SceneTransform }
  | { kind: 'sceneHandle'; anchor: { x: number; y: number }; d0: number; t0: SceneTransform }
  | { kind: 'scenePinch'; d0: number; mid0: { x: number; y: number }; t0: SceneTransform }

/** Selection id of the whole-scene group (everything but the frame). */
const SCENE_SEL = 'scene'
type Selection = EditGroupId | typeof SCENE_SEL
/** Scene box inset from the screen edge, CSS px, so its scale handle stays reachable. */
const SCENE_BOX_INSET_CSS = 14
/** Width of each "Frame: …" layer toggle, ADT px. */
const FRAME_BTN_W = 104
/** Width of the "Grid" guide-lines toggle, ADT px. */
const GRID_BTN_W = 64
/** Top toolbar: offset from the top edge, row height, side margin before it wraps (ADT px). */
const TOOLBAR_TOP = 10
const TOOLBAR_ROW_H = 30
const TOOLBAR_MARGIN = 16
/** Mute button corner (music-hud.ts: 42 px, inset just inside the frame band ≈ 63 px): width to keep clear, top below it. */
const MUTE_CLEAR_W = 120
const MUTE_CLEAR_TOP = 112

/**
 * Edit mode: pause the card, select / drag / scale the tree and family, save the layout.
 * Pointer math is in canvas CSS px → scene px; GUI drawing is in ADT px.
 */
export class EditMode {
  private ui: GUI.AdvancedDynamicTexture
  private panel: GUI.StackPanel
  /** Top toolbar (vertical stack of up to two button rows). */
  private actions: GUI.StackPanel
  private toolbarRows: GUI.StackPanel[] = []
  private toolbarButtons: GUI.Button[] = []
  /** Full-size width of each toolbar button, ADT px (shrunk only when two rows still overflow). */
  private toolbarBaseW = new Map<GUI.Button, number>()
  /** Toolbar layout last applied: visible-button key + split index (re-flow only on change). */
  private toolbarKey = ''
  private readoutBg: GUI.Rectangle
  private readout: GUI.TextBlock
  private hint: GUI.TextBlock
  private hoverBox: GUI.Rectangle
  private selectBox: GUI.Rectangle
  private handle: GUI.Rectangle
  private active = false
  private available = false
  /** Gameplay parameter `editMode` (default off). */
  private enabled = false
  private pausedByEdit = false
  private selected: Selection | null = null
  private hovered: EditGroupId | null = null
  /** Element the current wheel gesture scales (ticks closer than WHEEL_GESTURE_MS stay on it). */
  private wheelTarget: { id: EditGroupId; at: number } | null = null
  private gesture: Gesture | null = null
  private pointers = new Map<number, { x: number; y: number }>()
  private status = ''
  private statusUntil = 0
  private saveTimer: ReturnType<typeof setTimeout> | null = null
  private lastCopy: string | null = null
  private zoomPanel: GUI.StackPanel
  private spaceHeld = false
  /** Smooth camera: input sets targets, refresh() eases the shown framing (camera-motion.ts). */
  private motion: CameraMotion
  /** Camera mode: any drag pans, wheel always zooms (elements are not grabbed). */
  private cameraMode = false
  private cameraBtn: GUI.Button
  private flipBtn: GUI.Button
  private frameBtns = new Map<FrameId, GUI.Button>()
  private gridBtn: GUI.Button
  private centreLines: LayerCentreLines
  private sceneBtn: GUI.Button
  private cameraHint: GUI.TextBlock
  private parallaxLabel: GUI.TextBlock
  private parallaxSlider: GUI.Slider
  /** Camera moved since the last save. */
  private cameraDirty = false
  private heldArrows = new Set<string>()
  private readonly onWheel = (e: WheelEvent) => this.handleWheel(e)
  private pointerObserver: BABYLON.Observer<BABYLON.PointerInfo> | null
  private renderObserver: BABYLON.Observer<BABYLON.Scene> | null
  private readonly onKey = (e: KeyboardEvent) => this.handleKey(e)
  private readonly onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.key === ' ') this.spaceHeld = false
    if (this.heldArrows.delete(e.key)) this.syncArrows()
  }
  private readonly onBlur = () => {
    this.spaceHeld = false
    this.heldArrows.clear()
    this.syncArrows()
  }

  constructor(private host: EditModeHost) {
    const { scene } = host
    this.ui = GUI.AdvancedDynamicTexture.CreateFullscreenUI('editUI', true, scene)
    // Per-element centre lines first, so selection boxes and the bar draw over them.
    this.centreLines = new LayerCentreLines(this.ui)

    this.hoverBox = this.box('editHover', 'rgba(255,244,220,0.65)', 1)
    this.selectBox = this.box('editSelect', GOLD, 2)
    this.handle = new GUI.Rectangle('editScaleHandle')
    this.handle.width = HANDLE_PX + 'px'
    this.handle.height = HANDLE_PX + 'px'
    this.handle.thickness = 2
    this.handle.color = '#4a1a0c'
    this.handle.background = GOLD
    this.place(this.handle)
    this.ui.addControl(this.handle)

    // No Edit / Done button: edit mode is switched only by the gameplay parameter `editMode`
    // (setEnabled), so nobody can open it by accident while playing.
    this.panel = new GUI.StackPanel('editPanel')
    this.panel.isVertical = false
    this.panel.height = '26px'
    this.panel.adaptWidthToChildren = true
    this.panel.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT
    this.panel.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_BOTTOM
    this.panel.left = '10px'
    this.panel.top = '-10px'
    this.panel.isVisible = false
    this.readout = new GUI.TextBlock('editReadout', '')
    this.readout.width = '300px'
    this.readout.fontSize = 13
    this.readout.color = CREAM
    this.readout.textHorizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT
    this.readout.paddingLeft = '8px'
    const readoutBg = new GUI.Rectangle('editReadoutBg')
    readoutBg.width = '300px'
    readoutBg.height = '26px'
    readoutBg.cornerRadius = 6
    readoutBg.thickness = 0
    readoutBg.background = PANEL_BG
    readoutBg.addControl(this.readout)
    this.readoutBg = readoutBg
    this.panel.addControl(readoutBg)
    this.ui.addControl(this.panel)
    // Toolbar: every edit button in one centred row along the top of the card, wrapping to two
    // rows when the screen is too narrow (layoutPanels). Edit mode only.
    this.actions = new GUI.StackPanel('editToolbar')
    this.actions.isVertical = true
    this.actions.adaptHeightToChildren = true
    this.actions.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_CENTER
    this.actions.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    this.actions.top = TOOLBAR_TOP + 'px'
    this.actions.isVisible = false
    for (let i = 0; i < 2; i++) {
      const row = new GUI.StackPanel('editToolbarRow' + i)
      row.isVertical = false
      row.height = TOOLBAR_ROW_H + 'px'
      row.adaptWidthToChildren = true
      row.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_CENTER
      this.toolbarRows.push(row)
      this.actions.addControl(row)
    }
    this.toolbarButtons.push(this.button('editCopyLayout', 'Copy layout', () => this.copyLayout()))
    this.toolbarButtons.push(this.button('editResetLayout', 'Reset layout', () => this.resetLayout()))
    // Scene: selects the whole scene group (everything but the frame) to move / scale it.
    this.sceneBtn = this.button('editScene', 'Scene', () => this.toggleSceneSelection())
    this.sceneBtn.width = '70px'
    this.toolbarButtons.push(this.sceneBtn)
    // Flip (F): shown only while a flippable element is selected (never the title).
    this.flipBtn = this.button('editFlip', 'Flip', () => this.toggleFlip())
    this.flipBtn.width = '64px'
    this.flipBtn.isVisible = false
    this.toolbarButtons.push(this.flipBtn)
    this.cameraBtn = this.button('editCameraMode', 'Camera', () => this.setCameraMode(!this.cameraMode))
    this.toolbarButtons.push(this.cameraBtn)
    // Frame layers: one visibility toggle per frame (layout.frames, saved with the layout).
    for (const style of FRAME_STYLES) {
      const id = style.id
      const name = 'editFrame' + id[0].toUpperCase() + id.slice(1)
      const b = this.button(name, style.label, () => this.toggleFrame(id))
      b.width = FRAME_BTN_W + 'px'
      this.frameBtns.set(id, b)
      this.toolbarButtons.push(b)
    }
    // Grid (G): vertical guide lines at 1/8 steps of the card width (layout.guides, saved).
    this.gridBtn = this.button('editGrid', 'Grid', () => this.toggleGuides())
    this.gridBtn.width = GRID_BTN_W + 'px'
    this.toolbarButtons.push(this.gridBtn)
    for (const b of this.toolbarButtons) {
      // Even gaps on both sides so the row centres exactly (same 98 px face as before).
      b.paddingLeft = '3px'
      b.paddingRight = '3px'
      this.toolbarBaseW.set(b, parseFloat(String(b.width)) || 104)
    }
    this.ui.addControl(this.actions)

    this.motion = new CameraMotion(host.layout.camera())
    this.cameraHint = new GUI.TextBlock('editCameraHint', CAMERA_HINT)
    this.cameraHint.fontSize = 13
    this.cameraHint.color = GOLD
    this.cameraHint.shadowColor = 'rgba(0,0,0,0.85)'
    this.cameraHint.shadowBlur = 4
    this.cameraHint.height = '20px'
    this.cameraHint.resizeToFit = true
    this.cameraHint.textHorizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT
    this.cameraHint.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT
    this.cameraHint.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_BOTTOM
    this.cameraHint.left = '12px'
    this.cameraHint.top = '-42px'
    this.cameraHint.isHitTestVisible = false
    this.cameraHint.isVisible = false
    this.ui.addControl(this.cameraHint)

    // Camera zoom buttons and Reset camera, bottom-right.
    this.zoomPanel = new GUI.StackPanel('editZoomPanel')
    this.zoomPanel.isVertical = true
    this.zoomPanel.width = '110px'
    this.zoomPanel.adaptHeightToChildren = true
    this.zoomPanel.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_RIGHT
    this.zoomPanel.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_BOTTOM
    this.zoomPanel.left = '-10px'
    this.zoomPanel.top = '-10px'
    this.zoomPanel.isVisible = false
    // Parallax strength (layout.parallax): 0 = none, 1 = authored depth, up to 1.5.
    this.parallaxLabel = new GUI.TextBlock('editParallaxLabel', '')
    this.parallaxLabel.height = '20px'
    this.parallaxLabel.fontSize = 13
    this.parallaxLabel.color = CREAM
    this.parallaxLabel.shadowColor = 'rgba(0,0,0,0.85)'
    this.parallaxLabel.shadowBlur = 4
    this.parallaxLabel.isHitTestVisible = false
    this.zoomPanel.addControl(this.parallaxLabel)
    this.parallaxSlider = new GUI.Slider('editParallax')
    this.parallaxSlider.minimum = PARALLAX_STRENGTH_MIN
    this.parallaxSlider.maximum = PARALLAX_STRENGTH_MAX
    this.parallaxSlider.step = 0.05
    this.parallaxSlider.value = host.layout.parallax()
    this.parallaxSlider.width = '104px'
    this.parallaxSlider.height = '22px'
    this.parallaxSlider.paddingBottom = '4px'
    this.parallaxSlider.color = GOLD
    this.parallaxSlider.background = PANEL_BG
    this.parallaxSlider.borderColor = CREAM
    this.parallaxSlider.thumbColor = CREAM
    this.parallaxSlider.isThumbCircle = true
    this.parallaxSlider.isPointerBlocker = true // a slider drag must not pan the camera
    this.parallaxSlider.onValueChangedObservable.add((v) => this.setParallax(v))
    this.zoomPanel.addControl(this.parallaxSlider)
    this.syncParallaxUi()
    for (const [name, label, factor] of [
      ['editZoomIn', '+', ZOOM_STEP],
      ['editZoomOut', '−', 1 / ZOOM_STEP],
    ] as const) {
      const b = this.button(name, label, () => this.zoomCentre(factor))
      b.width = '34px'
      b.height = '34px'
      b.paddingLeft = '0px'
      b.paddingTop = '4px'
      b.fontSize = 20
      this.zoomPanel.addControl(b)
    }
    const reset = this.button('editResetCamera', 'Reset camera', () => this.resetCamera())
    reset.paddingLeft = '0px'
    reset.paddingTop = '4px'
    reset.height = '30px'
    this.zoomPanel.addControl(reset)
    this.ui.addControl(this.zoomPanel)

    this.hint = new GUI.TextBlock('editHint', EDIT_HINT)
    this.hint.color = CREAM
    this.hint.shadowColor = 'rgba(0,0,0,0.8)'
    this.hint.shadowBlur = 4
    this.hint.fontSize = 13
    this.hint.height = '20px'
    this.hint.width = '94%'
    this.hint.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    this.hint.top = TOOLBAR_TOP + TOOLBAR_ROW_H + 2 + 'px' // just under the toolbar (layoutPanels)
    this.hint.isHitTestVisible = false
    this.hint.isVisible = false
    this.ui.addControl(this.hint)

    this.pointerObserver = scene.onPointerObservable.add((info) => this.handlePointer(info))
    this.renderObserver = scene.onBeforeRenderObservable.add(() => this.refresh())
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKey)
      window.addEventListener('keyup', this.onKeyUp)
      window.addEventListener('blur', this.onBlur)
    }
    // Native wheel (not Babylon's POINTERWHEEL): it keeps ctrlKey/deltaMode and fires once per
    // event (Babylon re-emits a diagonal trackpad scroll once per axis).
    host.canvas.addEventListener('wheel', this.onWheel, { passive: false })
  }

  isActive(): boolean {
    return this.active
  }

  /** Edit mode can open once the card is lit (the intro overlay owns the screen before). */
  setAvailable(available: boolean): void {
    this.available = available
    this.applyEnabled()
  }

  /** Gameplay parameter `editMode`: on shows the edit options, off hides them and ignores E. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    this.applyEnabled()
  }

  private applyEnabled(): void {
    const want = this.enabled && this.available
    if (want !== this.active) this.setActive(want)
  }

  private setActive(on: boolean): void {
    if (on === this.active || (on && !this.available)) return
    this.active = on
    if (on) {
      this.pausedByEdit = !this.host.isPaused()
      if (this.pausedByEdit) this.host.setPaused(true)
    } else {
      this.gesture = null
      this.pointers.clear()
      this.hovered = null
      this.heldArrows.clear()
      this.setCameraMode(false)
      // Land on the framing the camera was heading to; it stays after edit mode closes.
      if (this.motion.isMoving()) {
        this.motion.finish()
        this.host.layout.setCamera(this.motion.current())
        this.cameraDirty = true
      }
      if (this.cameraDirty) {
        this.cameraDirty = false
        this.settleCamera()
        this.scheduleSave()
      }
      this.flushSave()
      this.host.publish?.() // no-op when content.json already matches
      if (this.pausedByEdit && this.host.isPaused()) this.host.setPaused(false)
      this.pausedByEdit = false
    }
    this.panel.isVisible = on
    this.actions.isVisible = on
    this.zoomPanel.isVisible = on
    this.hint.isVisible = on
    this.host.onActiveChange?.(on)
  }

  setCameraMode(on: boolean): void {
    if (on && !this.active) return
    this.cameraMode = on
    if (on) {
      this.selected = null
      this.hovered = null
    }
    this.cameraBtn.background = on ? GOLD : PANEL_BG
    this.cameraBtn.color = on ? '#4a1a0c' : CREAM
    this.cameraHint.isVisible = on
  }

  snapshot(): Record<string, unknown> {
    return {
      active: this.active,
      available: this.available,
      selected: this.selected,
      cameraMode: this.cameraMode,
      cameraMoving: this.motion.isMoving(),
      cameraTarget: this.motion.goal(),
      camera: this.host.layout.camera(),
      savedCamera: this.host.layout.hasSavedCamera(),
      parallax: this.host.layout.parallax(),
      frames: this.host.layout.frameVisibility(),
      guides: this.host.layout.guidesVisible(),
      centreLines: this.centreLines.snapshot(),
      scene: this.host.layout.sceneTransform(),
      layout: this.host.layout.effective(),
      saved: this.host.layout.savedOverrides(),
      lastCopy: this.lastCopy,
    }
  }

  dispose(): void {
    if (this.saveTimer) this.flushSave()
    if (this.pointerObserver) this.host.scene.onPointerObservable.remove(this.pointerObserver)
    if (this.renderObserver) this.host.scene.onBeforeRenderObservable.remove(this.renderObserver)
    this.pointerObserver = null
    this.renderObserver = null
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKey)
      window.removeEventListener('keyup', this.onKeyUp)
      window.removeEventListener('blur', this.onBlur)
    }
    this.host.canvas.removeEventListener('wheel', this.onWheel)
    this.ui.dispose()
  }

  // ── Input ─────────────────────────────────────────────────────────────────

  private handleKey(e: KeyboardEvent): void {
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
    if (!this.active) return // keys do nothing unless the editMode parameter is on
    if (e.code === 'Space' || e.key === ' ') {
      if (!this.active) return
      this.spaceHeld = true
      e.preventDefault() // no page scroll while panning
      return
    }
    if (this.active && ARROW_KEYS[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault() // pan, not page scroll
      if (!e.repeat && !this.heldArrows.has(e.key)) {
        // A quick tap still moves: an eased nudge, then holding keeps panning.
        const [x, y] = ARROW_KEYS[e.key]
        this.motion.panBy(this.cssSize(), x * ARROW_NUDGE_PX, y * ARROW_NUDGE_PX)
      }
      this.heldArrows.add(e.key)
      this.syncArrows()
      return
    }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape') {
      if (this.cameraMode) this.setCameraMode(false)
    } else if (this.active && (e.key === 'f' || e.key === 'F')) this.toggleFlip()
    else if (this.active && (e.key === 'g' || e.key === 'G')) this.toggleGuides()
    else if (this.active && (e.key === '+' || e.key === '=')) this.zoomCentre(ZOOM_STEP)
    else if (this.active && (e.key === '-' || e.key === '_')) this.zoomCentre(1 / ZOOM_STEP)
  }

  private syncArrows(): void {
    let x = 0
    let y = 0
    for (const k of this.heldArrows) {
      x += ARROW_KEYS[k][0]
      y += ARROW_KEYS[k][1]
    }
    this.motion.setKeyDirection(x, y)
  }

  /**
   * Wheel: trackpad pinch / ctrl+wheel zooms; two-finger trackpad scroll pans; a mouse wheel
   * zooms the camera (or, outside Camera mode, scales the element under the cursor).
   * Every zoom is proportional to the delta and eased (camera-motion.ts).
   */
  private handleWheel(ev: WheelEvent): void {
    if (!this.active) return
    ev.preventDefault() // no page scroll / browser zoom
    const unit = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? this.cssSize().h : 1
    const dx = (ev.deltaX || 0) * unit
    const dy = (ev.deltaY || 0) * unit
    const p = this.cssPoint(ev as unknown as PointerEvent)
    const view = this.cssSize()
    const cap = (d: number) => Math.max(-MAX_WHEEL_DELTA, Math.min(MAX_WHEEL_DELTA, d))
    if (ev.ctrlKey) {
      this.motion.zoomAt(view, Math.exp(-cap(dy) * PINCH_RATE), p.x, p.y)
      return
    }
    if (isTrackpadScroll(ev, dx, dy)) {
      this.motion.panBy(view, dx, dy)
      return
    }
    const factor = Math.exp(-cap(dy) * WHEEL_RATE)
    // Scene group selected: the wheel scales the whole scene around its centre.
    if (this.selected === SCENE_SEL && !this.spaceHeld && !this.cameraMode) {
      const t = this.host.layout.sceneTransform()
      this.host.layout.setSceneTransform({ ...t, scale: clampScale(t.scale * factor) })
      this.scheduleSave()
      return
    }
    // Over an element: scale it. A scaled element can leave a gap under the cursor (between
    // legs): keep the gesture on it.
    const now = performance.now()
    const w = this.wheelTarget
    const id =
      this.spaceHeld || this.cameraMode
        ? null
        : w && now - w.at < WHEEL_GESTURE_MS && this.insideGroup(w.id, p)
          ? w.id
          : this.pickGroup(p)
    this.wheelTarget = id ? { id, at: now } : null
    if (id) {
      this.selected = id
      const o = this.host.layout.get(id)
      this.host.layout.set(id, { ...o, scale: clampScale(o.scale * factor) })
      this.scheduleSave()
    } else {
      this.motion.zoomAt(view, factor, p.x, p.y)
    }
  }

  private handlePointer(info: BABYLON.PointerInfo): void {
    if (!this.active) return
    const ev = info.event as PointerEvent & WheelEvent
    const p = this.cssPoint(ev)
    const pid = typeof ev.pointerId === 'number' ? ev.pointerId : 1
    switch (info.type) {
      case BABYLON.PointerEventTypes.POINTERDOWN:
        this.pointers.set(pid, p)
        // Middle mouse always pans.
        this.onDown(p, ev.button === 1)
        break
      case BABYLON.PointerEventTypes.POINTERMOVE:
        if (this.pointers.has(pid)) this.pointers.set(pid, p)
        this.onMove(p)
        break
      case BABYLON.PointerEventTypes.POINTERUP: {
        this.pointers.delete(pid)
        const g = this.gesture
        if (g?.kind === 'pan') this.motion.endDrag(performance.now() / 1000)
        else if (g && g.kind !== 'camPinch') this.scheduleSave()
        this.gesture = null
        // One finger left after a pinch: keep dragging (the element, or the view) with it.
        if (this.pointers.size === 1) {
          const rest = [...this.pointers.values()][0]
          if (this.selected === SCENE_SEL && !this.cameraMode) this.beginSceneMove(rest)
          else if (this.selected && !this.cameraMode) this.beginMove(this.selected, rest)
          else this.beginPan(rest)
        }
        break
      }
      // Wheel is handled by the native listener (handleWheel).
    }
  }

  private onDown(p: { x: number; y: number }, middle = false): void {
    if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()]
      const g = this.gesture
      const elementId = g && 'id' in g && !this.cameraMode ? g.id : null
      if (g && (g.kind === 'sceneMove' || g.kind === 'sceneHandle') && !this.cameraMode) {
        this.gesture = {
          kind: 'scenePinch',
          d0: Math.max(10, dist(a, b)),
          mid0: mid(a, b),
          t0: this.host.layout.sceneTransform(),
        }
      } else if (elementId) {
        this.gesture = {
          kind: 'pinch',
          id: elementId,
          d0: Math.max(10, dist(a, b)),
          mid0: this.cssToScene(mid(a, b)),
          o0: this.host.layout.get(elementId),
        }
      } else {
        this.motion.finish()
        this.host.layout.setCamera(this.motion.current())
        const fit0 = this.fit()
        this.gesture = {
          kind: 'camPinch',
          d0: Math.max(10, dist(a, b)),
          w0: viewToWorld(fit0, mid(a, b).x, mid(a, b).y),
          f0: this.host.layout.camera(),
          fit0,
        }
      }
      return
    }
    if (this.spaceHeld || this.cameraMode || middle) {
      this.beginPan(p)
      return
    }
    if (this.selected && this.nearHandle(p)) {
      const anchor = this.anchorCss(this.selected)
      const d0 = Math.max(10, dist(p, anchor))
      this.gesture =
        this.selected === SCENE_SEL
          ? { kind: 'sceneHandle', anchor, d0, t0: this.host.layout.sceneTransform() }
          : { kind: 'handle', id: this.selected, anchor, d0, o0: this.host.layout.get(this.selected) }
      return
    }
    const id = this.pickGroup(p)
    // Scene selected: elements still pick (their own transforms work inside the group);
    // empty room drags the whole scene.
    if (!id && this.selected === SCENE_SEL) {
      this.beginSceneMove(p)
      return
    }
    this.selected = id
    if (id) this.beginMove(id, p)
    else this.beginPan(p)
  }

  private beginSceneMove(p: { x: number; y: number }): void {
    this.gesture = { kind: 'sceneMove', start: p, t0: this.host.layout.sceneTransform() }
  }

  /** Scene button: select / deselect the whole scene group. */
  private toggleSceneSelection(): void {
    if (this.cameraMode) this.setCameraMode(false)
    this.selected = this.selected === SCENE_SEL ? null : SCENE_SEL
    this.gesture = null
  }

  /** Scene px (unscaled card px) per CSS px of pointer travel, at the camera level. */
  private scenePxPerCss(): number {
    return 1 / Math.max(1e-6, screenPerScenePx(this.fit()))
  }

  private beginMove(id: EditGroupId, p: { x: number; y: number }): void {
    this.gesture = { kind: 'move', id, start: this.cssToScene(p), o0: this.host.layout.get(id) }
  }

  private beginPan(p: { x: number; y: number }): void {
    // Drag from where the camera is heading, at the zoom it is heading to (no jump mid-ease).
    const f0 = this.motion.goal()
    const s = this.cssSize()
    this.motion.beginDrag()
    this.gesture = { kind: 'pan', start: p, f0, scale0: viewFit(s.w, s.h, f0).scale }
  }

  /** +/- buttons and keys: zoom around the middle of the screen, eased. */
  private zoomCentre(factor: number): void {
    const s = this.cssSize()
    this.motion.zoomAt(s, factor, s.w / 2, s.h / 2)
  }

  private resetCamera(): void {
    this.motion.animateTo(this.cssSize(), this.host.layout.contentCamera())
    this.flash('Camera reset')
  }

  private setParallax(v: number): void {
    const layout = this.host.layout
    if (Math.abs(v - layout.parallax()) < 1e-6) return // slider sync, not a user change
    layout.setParallax(v)
    this.syncParallaxUi()
    this.scheduleSave()
  }

  /** Slider + label follow layout.parallax (saved layout loads, Reset layout). */
  private syncParallaxUi(): void {
    const v = this.host.layout.parallax()
    if (Math.abs(this.parallaxSlider.value - v) > 1e-6) this.parallaxSlider.value = v
    const text = 'Parallax ' + v.toFixed(2)
    if (this.parallaxLabel.text !== text) this.parallaxLabel.text = text
  }

  /**
   * The camera settled: a framing equal to the Reset target is not kept as a saved camera, so
   * the default keeps adapting to the screen shape (desktop, wide window, phone).
   */
  private settleCamera(): void {
    const layout = this.host.layout
    if (!layout.hasSavedCamera()) return
    const c = layout.camera()
    const d = layout.contentCamera()
    if (Math.abs(c.x - d.x) < 0.5 && Math.abs(c.y - d.y) < 0.5 && Math.abs(c.zoom - d.zoom) < 0.002) {
      layout.clearSavedCamera()
    }
  }

  private onMove(p: { x: number; y: number }): void {
    const g = this.gesture
    if (!g) {
      this.hovered = this.spaceHeld || this.cameraMode ? null : this.pickGroup(p)
      return
    }
    const layout = this.host.layout
    if (g.kind === 'pan') {
      // Drag the room with the pointer: the view centre moves the other way (eased, flicks on release).
      this.motion.dragTo(
        this.cssSize(),
        { x: g.f0.x - (p.x - g.start.x) / g.scale0, y: g.f0.y - (p.y - g.start.y) / g.scale0, zoom: g.f0.zoom },
        performance.now() / 1000
      )
    } else if (g.kind === 'camPinch') {
      if (this.pointers.size < 2) return
      const [a, b] = [...this.pointers.values()]
      const m = mid(a, b)
      const zoom = clampZoom(g.f0.zoom * (dist(a, b) / g.d0))
      const s1 = g.fit0.scale * (zoom / g.f0.zoom)
      const v = this.cssSize()
      // Keep the room point first under the fingers' midpoint under it now (follows the fingers).
      this.motion.jumpTo(v, { x: g.w0.x - (m.x - v.w / 2) / s1, y: g.w0.y - (m.y - v.h / 2) / s1, zoom })
      layout.setCamera(this.motion.current())
      this.cameraDirty = true
    } else if (g.kind === 'sceneMove') {
      const k = this.scenePxPerCss()
      layout.setSceneTransform({ ...g.t0, x: g.t0.x + (p.x - g.start.x) * k, y: g.t0.y + (p.y - g.start.y) * k })
    } else if (g.kind === 'sceneHandle') {
      layout.setSceneTransform({ ...g.t0, scale: clampScale(g.t0.scale * (dist(p, g.anchor) / g.d0)) })
    } else if (g.kind === 'scenePinch') {
      if (this.pointers.size < 2) return
      const [a, b] = [...this.pointers.values()]
      const m = mid(a, b)
      const k = this.scenePxPerCss()
      layout.setSceneTransform({
        x: g.t0.x + (m.x - g.mid0.x) * k,
        y: g.t0.y + (m.y - g.mid0.y) * k,
        scale: clampScale(g.t0.scale * (dist(a, b) / g.d0)),
      })
    } else if (g.kind === 'move') {
      const s = this.cssToScene(p)
      layout.set(g.id, { ...g.o0, x: g.o0.x + s.x - g.start.x, y: g.o0.y + s.y - g.start.y })
    } else if (g.kind === 'handle') {
      const k = dist(p, g.anchor) / g.d0
      layout.set(g.id, { ...g.o0, scale: clampScale(g.o0.scale * k) })
    } else if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()]
      const m = this.cssToScene(mid(a, b))
      layout.set(g.id, {
        ...g.o0,
        x: g.o0.x + m.x - g.mid0.x,
        y: g.o0.y + m.y - g.mid0.y,
        scale: clampScale(g.o0.scale * (dist(a, b) / g.d0)),
      })
    }
  }

  private insideGroup(id: EditGroupId, css: { x: number; y: number }): boolean {
    const p = this.cssToScene(css)
    const r = groupRect(editGroup(id), this.host.layout.frames.get(id)!)
    return p.x >= r.left && p.x <= r.left + r.width && p.y >= r.top && p.y <= r.top + r.height
  }

  /** Frontmost element under the pointer: alpha hit on a family member / ornament, else outline box. */
  private pickGroup(css: { x: number; y: number }): EditGroupId | null {
    const p = this.cssToScene(css)
    // The finale title draws over everything (shown at full opacity in edit mode).
    if (this.insideGroup('title', css)) return 'title'
    const minSize = MIN_TAP_CSS_PX / screenPerScenePx(this.sceneFit())
    const hit = pickTarget(p, this.host.getTargets(), minSize)
    if (hit) {
      const id = groupIdOfLayer(hit.id)
      if (id) return id
    }
    // Tree first (its trunk and gifts are not tap targets), then the family by box, front to back.
    const order: EditGroupId[] = [
      'tree',
      ...[...EDIT_GROUPS]
        .reverse()
        .map((g) => g.id)
        .filter((id) => id !== 'tree' && id !== 'title'),
    ]
    for (const id of order) {
      const r = groupRect(editGroup(id), this.host.layout.frames.get(id)!)
      if (p.x >= r.left && p.x <= r.left + r.width && p.y >= r.top && p.y <= r.top + r.height) return id
    }
    return null
  }

  // ── Drawing ───────────────────────────────────────────────────────────────

  /** Ease the camera one frame toward its target; save once it settles. */
  private stepCamera(): void {
    if (!this.active) return
    if (!this.motion.isMoving()) {
      if (this.cameraDirty) {
        this.cameraDirty = false
        this.settleCamera()
        this.scheduleSave()
      }
      this.motion.sync(this.host.layout.camera()) // follow resets / loads made elsewhere
      return
    }
    const dt = this.host.scene.getEngine().getDeltaTime() / 1000
    this.host.layout.setCamera(this.motion.step(this.cssSize(), dt))
    this.cameraDirty = true
  }

  private refresh(): void {
    const enabled = this.host.isEnabled()
    if (enabled !== this.enabled) this.setEnabled(enabled)
    this.stepCamera()
    const show = this.active
    const k = this.adtPerCss()
    this.centreLines.sync(
      show && this.host.layout.guidesVisible(),
      this.host.layout.frames,
      this.selected,
      (p) => {
        const c = this.sceneToCss(p)
        return { x: c.x * k, y: c.y * k }
      },
      k
    )
    this.drawBox(this.hoverBox, show && this.hovered && this.hovered !== this.selected ? this.hovered : null)
    const r = this.drawBox(this.selectBox, show ? this.selected : null)
    this.handle.isVisible = !!r
    if (r) {
      this.handle.left = r.x + r.w - HANDLE_PX / 2 + 'px'
      this.handle.top = r.y - HANDLE_PX / 2 + 'px'
    }
    if (!show) return
    const sel = this.selected
    const flippable = !!sel && sel !== SCENE_SEL && !this.cameraMode && canFlip(sel)
    const flipped = flippable && this.host.layout.get(sel as EditGroupId).flipX
    const sceneOn = sel === SCENE_SEL
    const sceneBg = sceneOn ? GOLD : PANEL_BG
    if (this.sceneBtn.background !== sceneBg) {
      this.sceneBtn.background = sceneBg
      this.sceneBtn.color = sceneOn ? '#4a1a0c' : CREAM
    }
    if (this.flipBtn.isVisible !== flippable) this.flipBtn.isVisible = flippable
    const flipBg = flipped ? GOLD : PANEL_BG
    if (this.flipBtn.background !== flipBg) {
      this.flipBtn.background = flipBg
      this.flipBtn.color = flipped ? '#4a1a0c' : CREAM
    }
    for (const [id, btn] of this.frameBtns) {
      const on = this.host.layout.frameVisible(id)
      const bg = on ? GOLD : PANEL_BG
      if (btn.background !== bg) {
        btn.background = bg
        btn.color = on ? '#4a1a0c' : CREAM
      }
    }
    const gridOn = this.host.layout.guidesVisible()
    const gridBg = gridOn ? GOLD : PANEL_BG
    if (this.gridBtn.background !== gridBg) {
      this.gridBtn.background = gridBg
      this.gridBtn.color = gridOn ? '#4a1a0c' : CREAM
    }
    this.layoutPanels()
    this.syncParallaxUi()
    const now = performance.now()
    if (now < this.statusUntil) {
      this.readout.text = this.status
    } else if (this.selected === SCENE_SEL) {
      const t = this.host.layout.sceneTransform()
      this.readout.text = 'Scene  (' + signed(t.x) + ', ' + signed(t.y) + ')  scale ' + t.scale.toFixed(2)
    } else if (this.selected) {
      const g = editGroup(this.selected)
      const o = this.host.layout.get(this.selected)
      const x = Math.round(g.anchor.x + o.x)
      const y = Math.round(g.anchor.y + o.y)
      this.readout.text =
        g.label +
        '  x ' +
        x +
        '  y ' +
        y +
        '  (' +
        signed(o.x) +
        ', ' +
        signed(o.y) +
        ')  scale ' +
        o.scale.toFixed(2) +
        (o.flipX ? '  flipped' : '')
    } else {
      const c = this.host.layout.camera()
      this.readout.text = 'Camera  x ' + signed(c.x) + '  y ' + signed(c.y) + '  zoom ' + c.zoom.toFixed(2)
    }
  }

  /**
   * Top toolbar: every visible edit button in one centred row; when it does not fit (portrait /
   * phones) it splits into two balanced rows. Bottom bar: [Edit] [readout] ... [±]; the readout
   * shrinks to the space left of the zoom buttons.
   */
  private layoutPanels(): void {
    const width = this.cssSize().w * this.adtPerCss()
    const visible = this.toolbarButtons.filter((b) => b.isVisible)
    const widths = visible.map((b) => this.toolbarBaseW.get(b) ?? 104)
    const maxW = width - 2 * (width < 500 ? TOOLBAR_MARGIN / 2 : TOOLBAR_MARGIN)
    const split = toolbarSplit(widths, maxW)
    // Narrow portrait: two rows can still overflow, so shrink every button to fit the wider row.
    const sum = (ws: number[]) => ws.reduce((s, w) => s + w, 0)
    const widest = Math.max(sum(widths.slice(0, split)), sum(widths.slice(split)))
    const k = Math.round(Math.min(1, maxW / Math.max(1, widest)) * 100) / 100
    const key = visible.map((b) => b.name).join(',') + '|' + split + '|' + k + '|' + (width < 500)
    if (key !== this.toolbarKey) {
      this.toolbarKey = key
      for (const b of this.toolbarButtons) {
        b.width = Math.floor((this.toolbarBaseW.get(b) ?? 104) * k) + 'px'
        b.fontSize = Math.max(10, Math.round(13 * k))
      }
      const narrow = width < 500
      this.hint.fontSize = narrow ? 11 : 13
      this.hint.textWrapping = narrow
      this.hint.height = narrow ? '30px' : '20px'
      // Hidden buttons (Flip with no flippable selection) stay in row 0 so they take no space.
      for (const row of this.toolbarRows) for (const c of [...row.children]) row.removeControl(c)
      let i = 0
      for (const b of this.toolbarButtons) {
        const row = b.isVisible && i++ >= split ? 1 : 0
        this.toolbarRows[row].addControl(b)
      }
      const rows = split < visible.length ? 2 : 1
      this.toolbarRows[1].isVisible = rows === 2
      // Clear the round mute button (top-right, music-hud.ts) when the centred bar would reach it.
      const top = (widest * k) / 2 > width / 2 - MUTE_CLEAR_W ? MUTE_CLEAR_TOP : TOOLBAR_TOP
      this.actions.top = top + 'px'
      this.hint.top = top + rows * TOOLBAR_ROW_H + 2 + 'px'
    }
    const LEFT = 10
    const ZOOM_W = 126
    // The readout fits "… scale 1.00  flipped".
    const READOUT_W = 340
    const readoutW = Math.max(160, Math.min(READOUT_W, width - LEFT - ZOOM_W))
    const w = readoutW + 'px'
    if (this.readoutBg.width !== w) {
      this.readoutBg.width = w
      this.readout.width = w
    }
  }

  /** Returns the drawn rect in ADT px, or null when hidden. */
  private drawBox(box: GUI.Rectangle, id: Selection | null): { x: number; y: number; w: number; h: number } | null {
    if (!id) {
      box.isVisible = false
      return null
    }
    const k = this.adtPerCss()
    const { a, b } = this.boxCss(id)
    const r = { x: a.x * k, y: a.y * k, w: (b.x - a.x) * k, h: (b.y - a.y) * k }
    box.left = r.x + 'px'
    box.top = r.y + 'px'
    box.width = Math.max(4, r.w) + 'px'
    box.height = Math.max(4, r.h) + 'px'
    box.isVisible = true
    return r
  }

  /**
   * Selection box corners in CSS px. The Scene box is the room after the scene transform,
   * clipped to the screen (inset) so its corner handle stays on screen.
   */
  private boxCss(id: Selection): { a: { x: number; y: number }; b: { x: number; y: number } } {
    if (id === SCENE_SEL) {
      const s = this.cssSize()
      const i = SCENE_BOX_INSET_CSS
      const a = this.sceneToCss({ x: 0, y: 0 })
      const b = this.sceneToCss({ x: SCENE_W, y: SCENE_H })
      const cx = (v: number) => Math.max(i, Math.min(s.w - i, v))
      const cy = (v: number) => Math.max(i, Math.min(s.h - i, v))
      return { a: { x: cx(a.x), y: cy(a.y) }, b: { x: cx(b.x), y: cy(b.y) } }
    }
    const rect = groupRect(editGroup(id), this.host.layout.frames.get(id)!)
    return {
      a: this.sceneToCss({ x: rect.left, y: rect.top }),
      b: this.sceneToCss({ x: rect.left + rect.width, y: rect.top + rect.height }),
    }
  }

  private nearHandle(p: { x: number; y: number }): boolean {
    if (!this.selected) return false
    const { a, b } = this.boxCss(this.selected)
    return dist(p, { x: b.x, y: a.y }) <= HANDLE_GRAB_CSS
  }

  private anchorCss(id: Selection): { x: number; y: number } {
    if (id === SCENE_SEL) {
      // Scale pivot = the card centre, wherever the scene group has moved it.
      const t = this.host.layout.sceneTransform()
      return sceneToViewFramed(this.fit(), SCENE_W / 2 + t.x, SCENE_H / 2 + t.y)
    }
    const f = this.host.layout.frames.get(id)!
    return this.sceneToCss({ x: f.ax + f.dx, y: f.ay + f.dy })
  }

  // ── Copy / reset / save ───────────────────────────────────────────────────

  private copyLayout(): void {
    const layout = this.host.layout
    // Frame visibility is written out in full (defaults included) so the pasted layout is explicit.
    const json = JSON.stringify(
      {
        ...layout.effective(),
        frames: layout.frameVisibility(),
        guides: layout.guidesVisible(),
      },
      null,
      2
    )
    this.lastCopy = json
    console.info('[ChristmasCard] layout (paste under "layout" in content.json):\n' + json)
    const done = (ok: boolean) => this.flash(ok ? 'Layout copied to the clipboard' : 'Copy blocked: layout printed to the console')
    const fallback = () => done(copyWithTextarea(json))
    try {
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(json).then(() => done(true), fallback)
      else fallback()
    } catch {
      fallback()
    }
  }

  /** Flip button / F: mirror the selected element around its own centre (title excluded). */
  private toggleFlip(): void {
    const id = this.selected
    if (!id || id === SCENE_SEL || this.cameraMode || !canFlip(id)) return
    this.host.layout.toggleFlip(id)
    this.scheduleSave()
  }

  /** "Frame: …" layer toggle: show / hide that decorative frame. */
  private toggleFrame(id: FrameId): void {
    const on = !this.host.layout.frameVisible(id)
    this.host.layout.setFrameVisible(id, on)
    const label = FRAME_STYLES.find((s) => s.id === id)?.label ?? id
    this.flash(label + (on ? ' on' : ' off'))
    this.scheduleSave()
  }

  /** Grid button / G: show / hide the edit-mode vertical guide lines. */
  private toggleGuides(): void {
    const on = !this.host.layout.guidesVisible()
    this.host.layout.setGuidesVisible(on)
    this.flash('Grid ' + (on ? 'on' : 'off'))
    this.scheduleSave()
  }


  private resetLayout(): void {
    // Content too: the content.json layout mirrors the edits (publish), so keeping it would undo nothing.
    this.host.layout.resetAll()
    this.motion.sync(this.host.layout.camera())
    this.cameraDirty = false
    this.gesture = null
    this.flash('Layout reset')
    this.scheduleSave(0)
  }

  private flash(text: string): void {
    this.status = text
    this.statusUntil = performance.now() + 1800
  }

  private scheduleSave(delay = SAVE_DEBOUNCE_MS): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.flushSave(), delay)
  }

  private flushSave(): void {
    if (!this.saveTimer) return
    clearTimeout(this.saveTimer)
    this.saveTimer = null
    this.host.save(this.host.layout.savedJson()).catch((err) => {
      console.warn('[ChristmasCard] Saving the layout failed.', err)
    })
    this.host.publish?.()
  }

  // ── Coordinates ───────────────────────────────────────────────────────────

  private cssSize(): { w: number; h: number } {
    const engine = this.host.scene.getEngine()
    return {
      w: this.host.canvas.clientWidth || engine.getRenderWidth(),
      h: this.host.canvas.clientHeight || engine.getRenderHeight(),
    }
  }

  /** How the current camera framing lands on the canvas, in CSS px. */
  private fit(): ViewFit {
    const s = this.cssSize()
    return viewFit(s.w, s.h, this.host.layout.camera())
  }

  private adtPerCss(): number {
    return this.ui.getSize().width / (this.cssSize().w || 1)
  }

  private cssPoint(ev: PointerEvent): { x: number; y: number } {
    const rect = this.host.canvas.getBoundingClientRect()
    if (typeof ev.clientX === 'number') return { x: ev.clientX - rect.left, y: ev.clientY - rect.top }
    return { x: this.host.scene.pointerX, y: this.host.scene.pointerY }
  }

  /** Camera framing plus the scene group: CSS px ↔ the card's own scene px. */
  private sceneFit(): ViewFit {
    const s = this.cssSize()
    return this.host.layout.sceneFit(s.w, s.h)
  }

  /** Canvas CSS px → card scene px (not clamped to the card, so drags can leave it). */
  private cssToScene(p: { x: number; y: number }): { x: number; y: number } {
    return viewToSceneFramed(this.sceneFit(), p.x, p.y)
  }

  private sceneToCss(p: { x: number; y: number }): { x: number; y: number } {
    return sceneToViewFramed(this.sceneFit(), p.x, p.y)
  }

  // ── GUI helpers ───────────────────────────────────────────────────────────

  private box(name: string, color: string, thickness: number): GUI.Rectangle {
    const r = new GUI.Rectangle(name)
    r.thickness = thickness
    r.color = color
    r.background = 'transparent'
    this.place(r)
    r.isVisible = false
    this.ui.addControl(r)
    return r
  }

  private place(c: GUI.Control): void {
    c.horizontalAlignment = GUI.Control.HORIZONTAL_ALIGNMENT_LEFT
    c.verticalAlignment = GUI.Control.VERTICAL_ALIGNMENT_TOP
    c.isHitTestVisible = false
    c.isPointerBlocker = false
    c.isVisible = false
  }

  private button(name: string, label: string, onClick: () => void): GUI.Button {
    const b = GUI.Button.CreateSimpleButton(name, label)
    b.width = '104px'
    b.height = '26px'
    b.paddingLeft = '6px'
    b.cornerRadius = 6
    b.thickness = 1
    b.color = CREAM
    b.background = PANEL_BG
    b.fontSize = 13
    b.onPointerUpObservable.add(onClick)
    return b
  }
}

/**
 * Two-finger trackpad scroll vs mouse wheel (no API tells them apart). Trackpads send pixel
 * deltas that are small, often diagonal, and Chromium/WebKit report wheelDeltaY = -3 × deltaY
 * for them; a mouse notch is ~100 px (or line mode in Firefox).
 */
function isTrackpadScroll(ev: WheelEvent, dx: number, dy: number): boolean {
  if (ev.deltaMode !== 0) return false
  if (dx !== 0) return true
  const legacy = (ev as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY
  if (typeof legacy === 'number' && legacy !== 0 && Math.abs(legacy + 3 * ev.deltaY) < 1e-3) return true
  return Math.abs(dy) < 50
}

/**
 * How many toolbar buttons go in the first row: all of them when they fit in `maxW`, otherwise
 * the split that makes the two rows closest in width (the wider row as narrow as possible).
 */
export function toolbarSplit(widths: readonly number[], maxW: number): number {
  const total = widths.reduce((s, w) => s + w, 0)
  if (total <= maxW || widths.length < 2) return widths.length
  let best = widths.length
  let bestWorst = Infinity
  let first = 0
  for (let i = 1; i < widths.length; i++) {
    first += widths[i - 1]
    const worst = Math.max(first, total - first)
    if (worst < bestWorst) {
      bestWorst = worst
      best = i
    }
  }
  return best
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function mid(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function signed(v: number): string {
  const r = Math.round(v)
  return (r > 0 ? '+' : '') + r
}

function copyWithTextarea(text: string): boolean {
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}
