import * as BABYLON from '@babylonjs/core'
import { describe, expect, it } from 'vitest'

import { ClipFrameUploader, type UploadVideo } from './clip-frame-upload'
import type { LayerView } from './scene-layout'
import { GardenSnow } from './snow'

function sceneCounts(scene: BABYLON.Scene) {
  return {
    meshes: scene.meshes.length,
    materials: scene.materials.map((m) => m.name).join(','),
    textures: scene.textures.length,
    beforeRender: scene.onBeforeRenderObservable.observers.length,
  }
}

/** A video stand-in that records listeners and pending frame callbacks. */
function fakeVideo() {
  const listeners = new Map<string, Set<() => void>>()
  const callbacks = new Map<number, () => void>()
  let next = 1
  const video: UploadVideo & { currentTime: number; paused: boolean; seeking: boolean } = {
    paused: false,
    seeking: false,
    currentTime: 0,
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(fn)
    },
    removeEventListener: (type, fn) => listeners.get(type)?.delete(fn),
    requestVideoFrameCallback: (cb) => {
      callbacks.set(next, cb)
      return next++
    },
    cancelVideoFrameCallback: (h) => callbacks.delete(h),
  }
  const listenerCount = () => [...listeners.values()].reduce((n, s) => n + s.size, 0)
  const presentFrame = () => {
    const pending = [...callbacks.entries()]
    callbacks.clear()
    for (const [, cb] of pending) cb()
  }
  const emit = (type: string) => listeners.get(type)?.forEach((fn) => fn())
  return { video, listenerCount, pendingCallbacks: () => callbacks.size, presentFrame, emit }
}

describe('reset cleanup', () => {
  it('garden snow leaves no mesh, material, texture or observer behind over repeated create/dispose', () => {
    const scene = new BABYLON.Scene(new BABYLON.NullEngine())
    const gardenMesh = BABYLON.MeshBuilder.CreatePlane('garden', { size: 10 }, scene)
    const garden = { mesh: gardenMesh } as unknown as LayerView
    // Babylon creates the shared default material lazily; it is not the snow's.
    void scene.defaultMaterial
    const fresh = sceneCounts(scene)
    for (let run = 0; run < 3; run++) {
      const snow = new GardenSnow(scene, garden)
      snow.update(0.016)
      expect(sceneCounts(scene).meshes).toBe(fresh.meshes + 1)
      snow.dispose()
      expect(sceneCounts(scene)).toEqual(fresh)
    }
  })

  it('a disposed clip uploader drops its video listeners and frame callback and never uploads again', () => {
    const f = fakeVideo()
    let uploads = 0
    const uploader = new ClipFrameUploader(f.video, () => {
      uploads++
      return true
    })
    expect(f.listenerCount()).toBeGreaterThan(0)
    expect(f.pendingCallbacks()).toBe(1)
    uploader.tick(true) // first frame
    f.presentFrame() // re-arms the callback
    uploader.tick(true)
    expect(uploads).toBe(2)

    uploader.dispose()
    expect(f.listenerCount()).toBe(0)
    expect(f.pendingCallbacks()).toBe(0)
    f.emit('seeked')
    f.video.currentTime = 5
    uploader.tick(true)
    expect(uploads).toBe(2)
  })

  it('uploads only new frames, and keeps a pending frame until the plane is drawn', () => {
    const f = fakeVideo()
    let uploads = 0
    let t = 0
    const uploader = new ClipFrameUploader(
      f.video,
      () => {
        uploads++
        return true
      },
      0,
      () => t
    )
    uploader.tick(true)
    expect(uploads).toBe(1) // first frame
    for (let i = 0; i < 4; i++) {
      t += 8
      f.video.currentTime += 0.008
      uploader.tick(true)
    }
    expect(uploads).toBe(1) // rendered frames without a new video frame upload nothing
    f.presentFrame()
    uploader.tick(true)
    expect(uploads).toBe(2)
    // A seek while hidden: uploaded on the first frame the plane is drawn again.
    f.emit('seeked')
    uploader.tick(false)
    expect(uploads).toBe(2)
    uploader.tick(true)
    expect(uploads).toBe(3)
    uploader.dispose()
  })
})
