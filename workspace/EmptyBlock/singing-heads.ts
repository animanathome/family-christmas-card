import * as BABYLON from '@babylonjs/core'

import {
  getContentAssetRef,
  type ContentAssetRef,
} from '@/lib/interactive-store/content-asset-refs'
import { resolveStorageUrl } from '@/lib/storage/resolve-url'

import { LOOP_SECONDS } from '../src/audio/song-timing'
import type { SingerId } from './card-events'
import { towardCameraZ, type LayerView } from './scene-layout'

/** Lip-sync atlases: 157 frames at 12 fps, row by row from the top-left, no padding. */
export const HEAD_FRAME_COUNT = 157
const FADE_SECONDS = 0.08

export type HeadAtlasDef = {
  /** content.json assetRefs role id. */
  pinId: string
  cols: number
  rows: number
  tileW: number
  tileH: number
  /** Head patch rect in scene px (left, top, width, height). */
  rect: { left: number; top: number; width: number; height: number }
}

export const HEAD_ATLASES: Record<SingerId, HeadAtlasDef> = {
  manu: {
    pinId: 'singHeadManu',
    cols: 15,
    rows: 11,
    tileW: 117,
    tileH: 152,
    rect: { left: 977.45, top: 219.59, width: 93.1, height: 121.14 },
  },
  ambre: {
    pinId: 'singHeadAmbre',
    cols: 12,
    rows: 14,
    tileW: 133,
    tileH: 106,
    rect: { left: 180.41, top: 233.01, width: 105.83, height: 84.06 },
  },
  lani: {
    pinId: 'singHeadLani',
    cols: 11,
    rows: 15,
    tileW: 132,
    tileH: 98,
    rect: { left: 311.63, top: 275.46, width: 105.52, height: 77.75 },
  },
  marlo: {
    pinId: 'singHeadMarlo',
    cols: 12,
    rows: 14,
    tileW: 102,
    tileH: 92,
    rect: { left: 557, top: 414.5, width: 81, height: 73 },
  },
}

/** Frame for an audio-clock song time (seconds since loop start; negative wraps). */
export function headFrameAt(songTime: number): number {
  const t = ((songTime % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS
  return Math.min(HEAD_FRAME_COUNT - 1, Math.floor((t / LOOP_SECONDS) * HEAD_FRAME_COUNT))
}

/**
 * UV offset/scale for a frame, inset by half a texel. Texture uses invertY (v = 1 is the image top)
 * and rotation centre 0, so uv' = uv * scale + offset.
 */
export function headFrameUv(
  def: HeadAtlasDef,
  frame: number
): { uOffset: number; vOffset: number; uScale: number; vScale: number } {
  const W = def.cols * def.tileW
  const H = def.rows * def.tileH
  const col = frame % def.cols
  const row = Math.floor(frame / def.cols)
  return {
    uOffset: (col * def.tileW + 0.5) / W,
    vOffset: (H - (row + 1) * def.tileH + 0.5) / H,
    uScale: (def.tileW - 1) / W,
    vScale: (def.tileH - 1) / H,
  }
}

type Head = {
  id: SingerId
  def: HeadAtlasDef
  body: LayerView
  mesh: BABYLON.Mesh
  material: BABYLON.StandardMaterial
  texture: BABYLON.Texture | null
  alpha: number
  frame: number
}

/**
 * One unlit alpha plane per singer, parented to that singer's layer mesh (so parallax, bob and pop
 * carry it), drawn just above the body. Visible only while the music engine says they sing.
 */
export class SingingHeads {
  private heads: Head[] = []
  private loadStarted = false
  private disposed = false

  constructor(
    private scene: BABYLON.Scene,
    views: Map<string, LayerView>
  ) {
    for (const id of Object.keys(HEAD_ATLASES) as SingerId[]) {
      const body = views.get(id)
      if (body) this.heads.push(this.createHead(id, HEAD_ATLASES[id], body))
    }
  }

  /** Fetch the atlases once (call after lights-on). A failed atlas leaves the static face. */
  load(assetRefs: ContentAssetRef[] | undefined): void {
    if (this.loadStarted) return
    this.loadStarted = true
    for (const head of this.heads) {
      const pin = getContentAssetRef(assetRefs, head.def.pinId)
      if (!pin?.url) {
        console.warn('[SingingHeads] No assetRefs pin "' + head.def.pinId + '".')
        continue
      }
      void this.loadTexture(head, pin.url)
    }
  }

  loadedCount(): number {
    return this.heads.filter((h) => !!h.texture).length
  }

  snapshot(): Record<string, { visible: boolean; frame: number }> {
    const out: Record<string, { visible: boolean; frame: number }> = {}
    for (const h of this.heads) out[h.id] = { visible: h.mesh.isVisible, frame: h.frame }
    return out
  }

  /**
   * @param songTime audible audio-clock seconds since the loops started (null = not running)
   * @param isSinging the music engine's singing state
   */
  update(dt: number, songTime: number | null, isSinging: (id: SingerId) => boolean): void {
    const step = dt / FADE_SECONDS
    for (const h of this.heads) {
      const want = !!h.texture && songTime !== null && isSinging(h.id)
      h.alpha = want ? Math.min(1, h.alpha + step) : Math.max(0, h.alpha - step)
      h.mesh.isVisible = h.alpha > 0.001
      if (!h.mesh.isVisible || !h.texture) continue
      h.mesh.visibility = h.alpha
      // Match the body's singing/idle brightness so there is no seam.
      h.material.emissiveColor.copyFrom(h.body.material.emissiveColor)
      if (songTime !== null) {
        const frame = headFrameAt(songTime)
        if (frame !== h.frame) {
          h.frame = frame
          const uv = headFrameUv(h.def, frame)
          h.texture.uOffset = uv.uOffset
          h.texture.vOffset = uv.vOffset
          h.texture.uScale = uv.uScale
          h.texture.vScale = uv.vScale
        }
      }
    }
  }

  dispose(): void {
    this.disposed = true
    for (const h of this.heads) {
      h.texture?.dispose()
      h.material.dispose()
      h.mesh.dispose()
    }
    this.heads = []
  }

  private createHead(id: SingerId, def: HeadAtlasDef, body: LayerView): Head {
    const r = def.rect
    const mesh = BABYLON.MeshBuilder.CreatePlane(
      'singHead-' + id,
      { width: r.width, height: r.height },
      this.scene
    )
    // Local to the body plane, whose origin is its rect centre (y up).
    const b = body.def
    mesh.parent = body.mesh
    mesh.position.set(
      r.left + r.width / 2 - (b.left + b.width / 2),
      b.top + b.height / 2 - (r.top + r.height / 2),
      0.25 * towardCameraZ(this.scene)
    )
    mesh.isPickable = false
    mesh.alphaIndex = body.mesh.alphaIndex + 0.5
    const material = new BABYLON.StandardMaterial('singHeadMat-' + id, this.scene)
    material.disableLighting = true
    material.diffuseColor = new BABYLON.Color3(0, 0, 0)
    material.emissiveColor = new BABYLON.Color3(1, 1, 1)
    material.specularColor = new BABYLON.Color3(0, 0, 0)
    material.backFaceCulling = false
    material.useAlphaFromDiffuseTexture = true
    material.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND
    mesh.material = material
    mesh.isVisible = false
    mesh.visibility = 0
    return { id, def, body, mesh, material, texture: null, alpha: 0, frame: -1 }
  }

  private async loadTexture(head: Head, storageUrl: string): Promise<void> {
    let url = storageUrl
    try {
      url = await resolveStorageUrl(storageUrl)
    } catch (err) {
      console.warn('[SingingHeads] could not resolve "' + head.def.pinId + '"; trying it as-is.', err)
    }
    if (this.disposed) return
    const texture = await new Promise<BABYLON.Texture | null>((resolve) => {
      const tex: BABYLON.Texture = new BABYLON.Texture(url, this.scene, {
        noMipmap: true,
        samplingMode: BABYLON.Texture.BILINEAR_SAMPLINGMODE,
        onLoad: () => resolve(tex),
        onError: (message) => {
          console.warn('[SingingHeads] failed to load "' + head.def.pinId + '"', message)
          tex.dispose()
          resolve(null)
        },
      })
    })
    if (!texture) return
    if (this.disposed) {
      texture.dispose()
      return
    }
    texture.hasAlpha = true
    texture.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE
    texture.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE
    texture.uRotationCenter = 0
    texture.vRotationCenter = 0
    const uv = headFrameUv(head.def, 0)
    texture.uOffset = uv.uOffset
    texture.vOffset = uv.vOffset
    texture.uScale = uv.uScale
    texture.vScale = uv.vScale
    head.frame = 0
    head.material.diffuseTexture = texture
    head.material.emissiveTexture = texture
    head.texture = texture
  }
}
