import { describe, expect, it } from 'vitest'

import { pickTarget, type AlphaMask, type HitTarget } from './hit-test'
import { LAYERS, SCENE_OVERSCALE, viewToScene, type LayerDef } from './scene-layout'

const def = (id: string): LayerDef => LAYERS.find((l) => l.id === id)!

function emptyMask(d: LayerDef): AlphaMask {
  return { width: d.width, height: d.height, solid: new Uint8Array(d.width * d.height) }
}

function target(id: string, opts: Partial<HitTarget> = {}): HitTarget {
  const d = def(id)
  return { def: d, offsetX: 0, offsetY: 0, mask: null, generous: d.kind !== 'singer', ...opts }
}

describe('pickTarget', () => {
  it('lets a tap on a transparent pixel of a front layer fall through to the one behind', () => {
    const marlo = target('marlo', { mask: emptyMask(def('marlo')) })
    const xylo = target('ornXylophone')
    expect(pickTarget({ x: 700, y: 470 }, [marlo, xylo], 0)?.id).toBe('ornXylophone')
  })

  it('front layer wins on a solid pixel', () => {
    const marlo = target('marlo')
    const xylo = target('ornXylophone')
    expect(pickTarget({ x: 700, y: 470 }, [marlo, xylo], 0)?.id).toBe('marlo')
  })

  it('accepts a near miss on a small ornament through its generous box', () => {
    const violin = target('ornViolin', { mask: emptyMask(def('ornViolin')) })
    // 20 px right of the 49 px wide violin.
    expect(pickTarget({ x: 857, y: 230 }, [violin], 85)?.id).toBe('ornViolin')
    expect(pickTarget({ x: 857, y: 230 }, [violin], 0)).toBeNull()
  })

  it('follows the parallax shift of each layer', () => {
    const moka = target('moka', { offsetX: 8 })
    expect(pickTarget({ x: 1157 + 116 + 4, y: 700 }, [moka], 0)?.id).toBe('moka')
  })

  it('hits a layer at its edit-mode position and scale, not its default rect', () => {
    // Manu's feet (1047, 762), moved 300 px left and doubled.
    const frame = { ax: 1047, ay: 762, dx: -300, dy: 0, scale: 2 }
    const manu = target('manu', { frame })
    // Old spot: empty now.
    expect(pickTarget({ x: 1047, y: 500 }, [manu], 0)).toBeNull()
    // New feet at x 747; at 2× the body reaches 2·544 px up, so y 100 is still Manu.
    expect(pickTarget({ x: 747, y: 100 }, [manu], 0)?.id).toBe('manu')
    // Half-width is 2·117 = 234 px: just inside the doubled right edge, outside the old one.
    expect(pickTarget({ x: 747 + 230, y: 600 }, [manu], 0)?.id).toBe('manu')
    expect(pickTarget({ x: 747 + 240, y: 600 }, [manu], 0)).toBeNull()
  })
})

describe('viewToScene', () => {
  it('maps the viewport centre to the scene centre and rejects the letterbox', () => {
    const c = viewToScene(1000, 375, 2000, 750)!
    expect(c.x).toBeCloseTo(672)
    expect(c.y).toBeCloseTo(378)
    // 2000×750 is wider than 16:9, so the far left is letterbox.
    expect(viewToScene(10, 375, 2000, 750)).toBeNull()
  })

  it('undoes the overscale', () => {
    const p = viewToScene(0, 0, 1344, 756)!
    expect(p.x).toBeCloseTo(672 - 672 / SCENE_OVERSCALE)
  })
})
