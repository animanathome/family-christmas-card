import type * as BABYLON from '@babylonjs/core'

import { getContentAssetRef, type ContentAssetRef } from '@/lib/interactive-store/content-asset-refs'
import { resolveStorageUrl } from '@/lib/storage/resolve-url'

import { FRAME_CORNER_PIN_ID, FRAME_EDGE_PIN_ID, type FrameImageLoader, type FramePins } from './frame-overlay'

/** The 9-slice corner + edge pins from content.json assetRefs (default: the holly frame's). */
export function frameOverlayPins(
  refs: ContentAssetRef[] | undefined,
  ids: { cornerPin: string; edgePin: string } = { cornerPin: FRAME_CORNER_PIN_ID, edgePin: FRAME_EDGE_PIN_ID }
): FramePins {
  return {
    corner: getContentAssetRef(refs, ids.cornerPin),
    edge: getContentAssetRef(refs, ids.edgePin),
  }
}

/** Loads a pin through the Block's assetRefs bridge (the path the card layers already use). */
export type FrameTextureLoader = (pin: ContentAssetRef) => Promise<BABYLON.Texture | null>

export type FrameLoadStatus = {
  state: 'loading' | 'ok' | 'failed'
  /** Which path produced the bitmap: a CORS <img>, or a Babylon texture read back into a canvas. */
  source?: 'img' | 'texture'
  url?: string
  width?: number
  height?: number
  errors: string[]
}

const IMG_TIMEOUT_MS = 15000

/**
 * Frame art loader for 2D-canvas composing (frame-overlay.ts). Tries a CORS <img> first and
 * checks the bitmap is readable (an untainted canvas is required to upload it to WebGL); when
 * that fails (no CORS, storage proxy, decode error) it loads the pin as a Babylon texture through
 * the assetRefs bridge and reads its pixels back into a canvas. status() feeds the snapshot.
 */
export function createFrameImageLoader(loadTexture?: FrameTextureLoader): {
  load: FrameImageLoader
  status: () => Record<string, FrameLoadStatus>
} {
  const statuses: Record<string, FrameLoadStatus> = {}
  const load: FrameImageLoader = async (pin) => {
    const st: FrameLoadStatus = { state: 'loading', errors: [] }
    statuses[pin.id] = st
    let url = pin.url
    try {
      url = (await resolveStorageUrl(pin.url)) || pin.url
    } catch (err) {
      st.errors.push('resolve: ' + describe(err))
    }
    st.url = url.split('?')[0]
    try {
      const img = await loadImageElement(url)
      assertReadable(img)
      return done(st, 'img', img, img.naturalWidth, img.naturalHeight)
    } catch (err) {
      st.errors.push('img: ' + describe(err))
    }
    if (loadTexture) {
      try {
        const canvas = await textureToCanvas(await loadTexture(pin))
        return done(st, 'texture', canvas, canvas.width, canvas.height)
      } catch (err) {
        st.errors.push('texture: ' + describe(err))
      }
    }
    st.state = 'failed'
    console.warn('[FrameOverlay] could not load "' + pin.id + '".', st.errors)
    return null
  }
  return { load, status: () => statuses }
}

function done<T extends CanvasImageSource>(
  st: FrameLoadStatus,
  source: 'img' | 'texture',
  image: T,
  width: number,
  height: number
): T {
  st.state = 'ok'
  st.source = source
  st.width = width
  st.height = height
  return image
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timer = setTimeout(() => reject(new Error('timeout')), IMG_TIMEOUT_MS)
    img.onload = () => {
      clearTimeout(timer)
      if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve(img)
      else reject(new Error('empty image'))
    }
    img.onerror = () => {
      clearTimeout(timer)
      reject(new Error('load error (CORS or HTTP)'))
    }
    img.src = url
  })
}

/** Throws when the bitmap would taint a canvas (WebGL refuses to upload a tainted canvas). */
function assertReadable(img: HTMLImageElement): void {
  const c = document.createElement('canvas')
  c.width = 1
  c.height = 1
  const ctx = c.getContext('2d')
  if (!ctx) return
  ctx.drawImage(img, 0, 0, 1, 1)
  ctx.getImageData(0, 0, 1, 1)
}

/** GPU texture → 2D canvas (RGBA8). Uploads with invertY store the image bottom row first. */
async function textureToCanvas(tex: BABYLON.Texture | null): Promise<HTMLCanvasElement> {
  if (!tex) throw new Error('no texture')
  try {
    const { width, height } = tex.getSize()
    if (!(width > 0 && height > 0)) throw new Error('texture has no size')
    const data = await tex.readPixels()
    if (!data) throw new Error('readPixels returned nothing')
    const src = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    if (src.length < width * height * 4) throw new Error('unexpected pixel format')
    const flip = tex.getInternalTexture()?.invertY ?? true
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no 2d context')
    const out = ctx.createImageData(width, height)
    const row = width * 4
    for (let y = 0; y < height; y++) {
      const from = (flip ? height - 1 - y : y) * row
      out.data.set(src.subarray(from, from + row), y * row)
    }
    ctx.putImageData(out, 0, 0)
    return canvas
  } finally {
    tex.dispose()
  }
}

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
