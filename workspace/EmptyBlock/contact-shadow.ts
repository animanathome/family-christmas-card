import * as BABYLON from '@babylonjs/core'

import { towardCameraZ, type LayerView } from './scene-layout'

/** Soft floor shadow under a cutout with none of its own. Centre and size in scene px. */
export type ContactShadowDef = { cx: number; cy: number; width: number; height: number; opacity: number }

/**
 * Layer id → shadow for the static fallback only. Marlo's standing still has no floor shadow;
 * his v2 clips bake one in, so the ellipse hides while his clips are showing.
 */
export const CONTACT_SHADOWS: Record<string, ContactShadowDef> = {
  marlo: { cx: 618, cy: 748, width: 150, height: 18, opacity: 0.38 },
}

/**
 * One dark ellipse per entry, parented to that layer's mesh (moves with parallax, bob and pop)
 * and drawn just behind it.
 */
export class ContactShadows {
  private byId = new Map<string, BABYLON.Mesh>()
  private meshes: BABYLON.Mesh[] = []
  private materials: BABYLON.StandardMaterial[] = []
  private texture: BABYLON.DynamicTexture

  constructor(scene: BABYLON.Scene, views: Map<string, LayerView>) {
    this.texture = makeShadowTexture(scene)
    for (const [id, s] of Object.entries(CONTACT_SHADOWS)) {
      const body = views.get(id)
      if (!body) continue
      const b = body.def
      const mesh = BABYLON.MeshBuilder.CreatePlane('contactShadow-' + id, { width: s.width, height: s.height }, scene)
      mesh.parent = body.mesh
      // Local to the body plane, whose origin is its rect centre (y up).
      mesh.position.set(s.cx - (b.left + b.width / 2), b.top + b.height / 2 - s.cy, -0.2 * towardCameraZ(scene))
      mesh.isPickable = false
      mesh.alphaIndex = body.mesh.alphaIndex - 0.5
      const mat = new BABYLON.StandardMaterial('contactShadowMat-' + id, scene)
      mat.disableLighting = true
      mat.diffuseTexture = this.texture
      mat.useAlphaFromDiffuseTexture = true
      mat.diffuseColor = BABYLON.Color3.Black()
      mat.emissiveColor = BABYLON.Color3.Black()
      mat.specularColor = BABYLON.Color3.Black()
      mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND
      mat.backFaceCulling = false
      mat.alpha = s.opacity
      mesh.material = mat
      this.meshes.push(mesh)
      this.materials.push(mat)
      this.byId.set(id, mesh)
    }
  }

  /** Hide each shadow whose layer is currently drawn by clips that carry their own shadow. */
  sync(clipsShowing: (id: string) => boolean): void {
    for (const [id, mesh] of this.byId) mesh.isVisible = !clipsShowing(id)
  }

  shadowVisible(id: string): boolean | null {
    return this.byId.get(id)?.isVisible ?? null
  }

  dispose(): void {
    this.byId.clear()
    for (const m of this.meshes) m.dispose()
    for (const m of this.materials) m.dispose()
    this.meshes = []
    this.materials = []
    this.texture.dispose()
  }
}

function makeShadowTexture(scene: BABYLON.Scene): BABYLON.DynamicTexture {
  const tex = new BABYLON.DynamicTexture('contactShadowTex', { width: 128, height: 128 }, scene, true)
  const ctx = tex.getContext() as CanvasRenderingContext2D
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(0.45, 'rgba(0,0,0,0.75)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.clearRect(0, 0, 128, 128)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  tex.hasAlpha = true
  tex.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE
  tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE
  tex.update()
  return tex
}
