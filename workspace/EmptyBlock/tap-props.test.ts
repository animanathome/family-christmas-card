import * as BABYLON from '@babylonjs/core'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_FRAMING, sceneToViewFramed, viewFit } from './camera-framing'
import { pickTarget, type AlphaMask, type HitTarget } from './hit-test'
import { CardInput } from './input'
import { LAYERS, type LayerDef } from './scene-layout'
import { tapPropById, tapPropCentre, withTapProps } from './tap-props'

type Frame = NonNullable<HitTarget['frame']>

/** The Block's layer targets (people, Moka, ornaments), front to back, boxes only (no masks yet). */
function layerTargets(frames: Record<string, Frame> = {}): HitTarget[] {
  return [...LAYERS]
    .reverse()
    .filter((d) => d.kind === 'singer' || d.kind === 'ornament' || d.kind === 'dog')
    .map((def) => ({ def, offsetX: 0, offsetY: 0, mask: null, generous: def.kind !== 'singer', frame: frames[def.id] }))
}

function tapTargets(frames: Record<string, Frame> = {}): HitTarget[] {
  const treeGroup = ['treeLight', 'tree', 'ornTrumpet', 'ornHorn', 'ornViolin', 'ornDrum', 'ornXylophone', 'gifts']
  const all: Record<string, Frame> = { ...frames }
  if (frames.tree) for (const id of treeGroup) all[id] = frames.tree
  return withTapProps(layerTargets(all), (id) => all[id])
}

function centre(id: string): { x: number; y: number } {
  return tapPropCentre(tapPropById(id)!)
}

function fullMask(d: LayerDef, solid: 0 | 1): AlphaMask {
  return { width: d.width, height: d.height, solid: new Uint8Array(d.width * d.height).fill(solid) }
}

describe('tap props hit test', () => {
  it('hits a present by its own shape', () => {
    expect(pickTarget(centre('present0'), tapTargets(), 0)?.id).toBe('present0')
  })

  it('hits a round bauble on the tree', () => {
    expect(pickTarget(centre('bauble0'), tapTargets(), 0)?.id).toBe('bauble0')
  })

  it('hits a window pane', () => {
    expect(pickTarget(centre('pane3'), tapTargets(), 0)?.id).toBe('pane3')
  })

  it('a person standing in front of a present wins', () => {
    // present5 (far left gift) sits behind Marlo's rect.
    expect(pickTarget(centre('present5'), tapTargets(), 0)?.id).toBe('marlo')
  })

  it('an instrument ornament in front of a bauble wins', () => {
    expect(pickTarget(centre('bauble6'), tapTargets(), 0)?.id).toBe('ornTrumpet')
  })

  it('the tree hides the window panes behind it, but not the ones beside it', () => {
    const targets = tapTargets()
    const tree = targets.find((t) => t.blocker)!
    tree.mask = fullMask(tree.def, 1)
    expect(pickTarget(centre('pane0'), targets, 0)).toBeNull()
    expect(pickTarget(centre('pane3'), targets, 0)?.id).toBe('pane3')
    tree.mask = fullMask(tree.def, 0)
    expect(pickTarget(centre('pane0'), targets, 0)?.id).toBe('pane0')
  })

  it('presents and baubles follow the tree when it is moved and scaled in edit mode', () => {
    const tree = LAYERS.find((l) => l.id === 'tree')!
    const frame: Frame = { ax: tree.left + tree.width / 2, ay: 730, dx: -200, dy: 100, scale: 1.25 }
    const targets = tapTargets({ tree: frame })
    const moved = (p: { x: number; y: number }) => ({
      x: frame.ax + frame.dx + (p.x - frame.ax) * frame.scale,
      y: frame.ay + frame.dy + (p.y - frame.ay) * frame.scale,
    })
    expect(pickTarget(moved(centre('bauble0')), targets, 0)?.id).toBe('bauble0')
    expect(pickTarget(centre('bauble0'), targets, 0)?.id).not.toBe('bauble0')
    // Panes stay with the room.
    expect(pickTarget(centre('pane3'), targets, 0)?.id).toBe('pane3')
  })

  it('follows the host layer parallax offset', () => {
    const targets = tapTargets()
    const bauble = targets.find((t) => t.def.id === 'bauble0')!
    bauble.offsetX = 40
    const c = centre('bauble0')
    expect(pickTarget({ x: c.x + 40, y: c.y }, targets, 0)?.id).toBe('bauble0')
  })
})

describe('CardInput gate', () => {
  function setup(enabled: boolean) {
    const W = 1344
    const H = 756
    let cb: ((info: { type: number }) => void) | null = null
    const scene = {
      pointerX: 0,
      pointerY: 0,
      onPointerObservable: {
        add: (fn: (info: { type: number }) => void) => {
          cb = fn
          return {}
        },
        remove: () => undefined,
      },
      getEngine: () => ({ getRenderWidth: () => W, getRenderHeight: () => H }),
    }
    const onTap = vi.fn()
    const targets = tapTargets()
    new CardInput(
      scene as unknown as BABYLON.Scene,
      { clientWidth: W, clientHeight: H } as HTMLCanvasElement,
      () => targets,
      () => enabled,
      onTap
    )
    const tapScene = (p: { x: number; y: number }) => {
      const v = sceneToViewFramed(viewFit(W, H, DEFAULT_FRAMING), p.x, p.y)
      scene.pointerX = v.x
      scene.pointerY = v.y
      cb?.({ type: BABYLON.PointerEventTypes.POINTERDOWN })
    }
    return { onTap, tapScene }
  }

  it('routes a play tap on a present to it', () => {
    const { onTap, tapScene } = setup(true)
    tapScene(centre('present1'))
    expect(onTap).toHaveBeenCalledTimes(1)
    expect(onTap.mock.calls[0][0].id).toBe('present1')
  })

  it('does nothing while disabled (edit mode)', () => {
    const { onTap, tapScene } = setup(false)
    tapScene(centre('present1'))
    tapScene(centre('bauble0'))
    tapScene(centre('pane3'))
    expect(onTap).not.toHaveBeenCalled()
  })
})
