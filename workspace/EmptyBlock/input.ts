import * as BABYLON from '@babylonjs/core'

import { pickTarget, type HitTarget } from './hit-test'
import { DEFAULT_FRAMING, screenPerScenePx, viewFit, viewToSceneInside, type ViewFit } from './camera-framing'
import type { LayerDef } from './scene-layout'

/** Minimum tap size on screen, CSS px (phone guideline). */
const MIN_TAP_CSS_PX = 44

/** Routes pointer-down taps (instant feedback) to the layer under the finger. */
export class CardInput {
  private observer: BABYLON.Observer<BABYLON.PointerInfo> | null

  constructor(
    private scene: BABYLON.Scene,
    private canvas: HTMLCanvasElement,
    private getTargets: () => readonly HitTarget[],
    private isEnabled: () => boolean,
    private onTap: (def: LayerDef) => void,
    /** View (CSS px) → card scene px, camera framing and scene group included. */
    private getFit: (w: number, h: number) => ViewFit = (w, h) => viewFit(w, h, DEFAULT_FRAMING)
  ) {
    this.observer = scene.onPointerObservable.add((info) => {
      if (info.type !== BABYLON.PointerEventTypes.POINTERDOWN) return
      if (!this.isEnabled()) return
      const hit = this.hitAt(scene.pointerX, scene.pointerY)
      if (hit) this.onTap(hit)
    })
  }

  /** Canvas CSS px → tapped layer (or null). */
  hitAt(cssX: number, cssY: number): LayerDef | null {
    const w = this.canvas.clientWidth || this.scene.getEngine().getRenderWidth()
    const h = this.canvas.clientHeight || this.scene.getEngine().getRenderHeight()
    const fit = this.getFit(w, h)
    const p = viewToSceneInside(fit, cssX, cssY)
    if (!p) return null
    const minSize = MIN_TAP_CSS_PX / screenPerScenePx(fit)
    return pickTarget(p, this.getTargets(), minSize)
  }

  dispose(): void {
    if (this.observer) this.scene.onPointerObservable.remove(this.observer)
    this.observer = null
  }
}
