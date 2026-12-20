import * as BABYLON from '@babylonjs/core'
import { describe, expect, it } from 'vitest'

import {
  CardLayout,
  MAX_SCALE,
  editGroup,
  fromGroupLocal,
  groupCentreX,
  groupRect,
  mergeOverrides,
  migrateSavedLayout,
  sanitizeOverrides,
  serializeSavedLayout,
  toGroupLocal,
} from './card-layout'
import { pickTarget, type HitTarget } from './hit-test'
import { LAYERS } from './scene-layout'

describe('layout overrides', () => {
  it('saved edits win over content.json per element; untouched elements keep the baked layout', () => {
    const content = sanitizeOverrides({ manu: { x: 10, y: 0, scale: 1 }, tree: { x: 0, y: 0, scale: 1.2 } })
    const saved = sanitizeOverrides({ manu: { x: -50, y: 5, scale: 0.9 } })
    expect(mergeOverrides(content, saved)).toEqual({
      manu: { x: -50, y: 5, scale: 0.9, flipX: false },
      tree: { x: 0, y: 0, scale: 1.2, flipX: false },
    })
  })

  it('drops unknown elements and repairs bad values from hand-edited JSON', () => {
    const o = sanitizeOverrides({ santa: { x: 1 }, moka: { x: 'a', y: 3, scale: 99, flipX: 'yes' } })
    expect(o).toEqual({ moka: { x: 0, y: 3, scale: MAX_SCALE, flipX: false } })
  })

  it('an old save loses only its camera; a current save round-trips camera and parallax', () => {
    const old = migrateSavedLayout({ camera: { x: 20, y: 0, zoom: 1.5 }, moka: { x: 51, y: 0, scale: 1 } })
    expect(old).toEqual({ moka: { x: 51, y: 0, scale: 1, flipX: false } })
    const current = {
      camera: { x: 20, y: 0, zoom: 1.5 },
      moka: { x: 51, y: 0, scale: 1, flipX: false },
      parallax: 0.8,
    }
    expect(migrateSavedLayout(JSON.parse(serializeSavedLayout(current)))).toEqual(current)
    // Parallax is clamped to 0..1.5.
    expect(sanitizeOverrides({ parallax: 9 }).parallax).toBe(1.5)
    expect(sanitizeOverrides({ parallax: -1 }).parallax).toBe(0)
  })

  it('frame visibility: gold on / holly off by default, per-frame merge, saved edits win, round trip', () => {
    expect(sanitizeOverrides({ frames: { gold: 'no', santa: true } }).frames).toBeUndefined()
    expect(sanitizeOverrides({ showFrame: false }).frames).toBeUndefined() // legacy flag ignored
    const merged = mergeOverrides(
      sanitizeOverrides({ frames: { holly: true, gold: true } }),
      sanitizeOverrides({ frames: { gold: false } })
    )
    expect(merged.frames).toEqual({ holly: true, gold: false })
    const saved = { frames: { holly: true } }
    expect(migrateSavedLayout(JSON.parse(serializeSavedLayout(saved))).frames).toEqual({ holly: true })
    const scene = new BABYLON.Scene(new BABYLON.NullEngine())
    const layout = new CardLayout(scene, new BABYLON.TransformNode('r', scene))
    expect(layout.frameVisibility()).toEqual({ holly: false, gold: true })
    layout.setContentOverrides({ frames: { holly: true } })
    expect(layout.frameVisibility()).toEqual({ holly: true, gold: true })
    layout.setFrameVisible('gold', false)
    expect(layout.frameVisibility()).toEqual({ holly: true, gold: false })
    layout.resetSaved()
    expect(layout.frameVisibility()).toEqual({ holly: true, gold: true }) // back to content.json
  })

  it('old layouts with meterStyle load without it (the meter is gone)', () => {
    const old = { v: 3, meterStyle: 'a', guides: false, moka: { x: 5, y: 0, scale: 1, flipX: false } }
    const out = migrateSavedLayout(old)
    expect('meterStyle' in out).toBe(false)
    expect(out.guides).toBe(false)
    expect(out.moka).toEqual({ x: 5, y: 0, scale: 1, flipX: false })
    expect(serializeSavedLayout(out)).not.toContain('meterStyle')
  })

  it('flipX saves and loads, defaults to false for layouts saved before it existed', () => {
    const saved = { moka: { x: 12, y: 0, scale: 1.1, flipX: true }, tree: { x: 0, y: 0, scale: 1, flipX: false } }
    const json = serializeSavedLayout(saved)
    expect(JSON.parse(json).moka.flipX).toBe(true) // Copy layout / player save carry it
    expect(migrateSavedLayout(JSON.parse(json))).toEqual(saved)
    // A pre-flip save (no flipX key, current or older version) loads unflipped.
    expect(migrateSavedLayout({ v: 2, manu: { x: 3, y: 4, scale: 1 } }).manu?.flipX).toBe(false)
    expect(migrateSavedLayout({ manu: { x: 3, y: 4, scale: 1 } }).manu?.flipX).toBe(false)
    // The title never flips (no mirror-writing), even from hand-edited JSON.
    expect(sanitizeOverrides({ title: { x: 0, y: 0, scale: 1, flipX: true } }).title?.flipX).toBe(false)
  })

  it('the title is a layout element: its save round-trips and its outline follows move / scale', () => {
    const saved = { title: { x: -30, y: 12, scale: 0.8, flipX: false } }
    expect(migrateSavedLayout(JSON.parse(serializeSavedLayout(saved)))).toEqual(saved)
    const g = editGroup('title')
    const r0 = groupRect(g, { ax: g.anchor.x, ay: g.anchor.y, dx: 0, dy: 0, scale: 1 })
    expect(r0.width).toBeGreaterThan(100)
    const r = groupRect(g, { ax: g.anchor.x, ay: g.anchor.y, dx: -30, dy: 12, scale: 0.8 })
    expect(r.width).toBeCloseTo(r0.width * 0.8)
    // Scaled about its centre, then moved.
    expect(r.left + r.width / 2).toBeCloseTo(r0.left + r0.width / 2 - 30)
    expect(r.top + r.height / 2).toBeCloseTo(r0.top + r0.height / 2 + 12)
  })

  it('group local / scene conversions invert each other, flipped or not', () => {
    for (const flipX of [false, true]) {
      const f = { ax: 752, ay: 730, dx: 40, dy: -12, scale: 1.3, cx: 760, flipX }
      const p = toGroupLocal(fromGroupLocal({ x: 600, y: 200 }, f), f)
      expect(p.x).toBeCloseTo(600)
      expect(p.y).toBeCloseTo(200)
    }
  })

  it('a flipped group mirrors around its own centre: the outline box stays in place', () => {
    const g = editGroup('tree')
    const base = { ax: g.anchor.x, ay: g.anchor.y, dx: 25, dy: 0, scale: 1.2, cx: groupCentreX(g) }
    const r0 = groupRect(g, { ...base, flipX: false })
    const r1 = groupRect(g, { ...base, flipX: true })
    expect(r1.left).toBeCloseTo(r0.left)
    expect(r1.width).toBeCloseTo(r0.width)
    expect(r1.top).toBeCloseTo(r0.top)
  })

  it('hit tests a flipped layer against its mirrored image', () => {
    const def = LAYERS.find((l) => l.id === 'moka')!
    // Mask solid only in the left quarter of the image.
    const solid = new Uint8Array(def.width * def.height)
    for (let y = 0; y < def.height; y++) for (let x = 0; x < def.width / 4; x++) solid[y * def.width + x] = 1
    const cx = def.left + def.width / 2
    const frame = { ax: cx, ay: def.top + def.height, dx: 0, dy: 0, scale: 1, cx, flipX: false }
    const t: HitTarget = { def, offsetX: 0, offsetY: 0, mask: { width: def.width, height: def.height, solid }, generous: false, frame }
    const leftPt = { x: def.left + 5, y: def.top + def.height / 2 }
    const rightPt = { x: def.left + def.width - 5, y: def.top + def.height / 2 }
    expect(pickTarget(leftPt, [t], 0)?.id).toBe('moka')
    expect(pickTarget(rightPt, [t], 0)).toBeNull()
    frame.flipX = true
    expect(pickTarget(leftPt, [t], 0)).toBeNull()
    expect(pickTarget(rightPt, [t], 0)?.id).toBe('moka')
  })
})

describe('flipped group in the scene', () => {
  it('a clip plane under a flipped element draws mirrored, centred where it was', () => {
    const engine = new BABYLON.NullEngine()
    const scene = new BABYLON.Scene(engine)
    const root = new BABYLON.TransformNode('cardRoot', scene)
    const layout = new CardLayout(scene, root)
    // Moka's layer mesh, then a clip plane child (as singer-clips / moka-clips build it).
    const body = new BABYLON.TransformNode('moka', scene)
    body.parent = layout.parentFor('moka')
    const def = LAYERS.find((l) => l.id === 'moka')!
    body.position.set(def.left + def.width / 2 - 672, 378 - (def.top + def.height / 2), 0)
    const clip = new BABYLON.TransformNode('clip', scene)
    clip.parent = body
    clip.position.set(10, 0, 0)

    const worldOf = (local: BABYLON.Vector3) => {
      clip.computeWorldMatrix(true)
      return BABYLON.Vector3.TransformCoordinates(local, clip.getWorldMatrix())
    }
    const left0 = worldOf(new BABYLON.Vector3(-50, 0, 0))
    const right0 = worldOf(new BABYLON.Vector3(50, 0, 0))
    expect(right0.x).toBeGreaterThan(left0.x)

    layout.toggleFlip('moka')
    expect(layout.get('moka').flipX).toBe(true)
    layout.nodes.get('moka')!.computeWorldMatrix(true)
    body.computeWorldMatrix(true)
    const left1 = worldOf(new BABYLON.Vector3(-50, 0, 0))
    const right1 = worldOf(new BABYLON.Vector3(50, 0, 0))
    // Mirrored: the clip's local right edge now lands on the left.
    expect(right1.x).toBeLessThan(left1.x)
    expect(clip.getWorldMatrix().determinant()).toBeLessThan(0)
    // Mirrored around Moka's own centre: her centre x stays put, the clip's offset swaps side.
    const mokaCentre = def.left + def.width / 2 - 672
    expect((left1.x + right1.x) / 2 - mokaCentre).toBeCloseTo(-((left0.x + right0.x) / 2 - mokaCentre))

    // The title never flips; Reset layout clears the flip.
    layout.toggleFlip('title')
    expect(layout.get('title').flipX).toBe(false)
    layout.resetSaved()
    expect(layout.get('moka').flipX).toBe(false)
    expect(layout.nodes.get('moka')!.scaling.x).toBeGreaterThan(0)
    scene.dispose()
    engine.dispose()
  })
})
