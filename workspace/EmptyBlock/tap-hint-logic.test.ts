import { describe, expect, it } from 'vitest'

import type { HitTarget } from './hit-test'
import { LAYERS } from './scene-layout'
import {
  FIRST_IDLE_S,
  MOTION_TIMELINE,
  REDUCED_TIMELINE,
  REPEAT_IDLE_S,
  TapHintLogic,
  chooseHintTarget,
  hintDuration,
  hintPose,
  layerUVToScene,
  type HintContext,
} from './tap-hint-logic'

const ON: HintContext = { lightsOn: true, editing: false, paused: false, singing: [] }
const first = () => 0

/** Step in 0.1 s ticks; returns the first time a hint became active (or null). */
function runUntilHint(logic: TapHintLogic, seconds: number, ctx: HintContext = ON): number | null {
  for (let i = 1; i <= Math.round(seconds * 10); i++) {
    if (logic.update(0.1, ctx, false, first)) return i / 10
  }
  return null
}

function finishHint(logic: TapHintLogic): void {
  for (let i = 0; i < 100 && logic.active; i++) logic.update(0.1, ON, false, first)
}

describe('TapHintLogic timers', () => {
  it('waits for the lights, then shows the first hint after ~8 s', () => {
    const logic = new TapHintLogic()
    expect(runUntilHint(logic, 30, { ...ON, lightsOn: false })).toBeNull()
    expect(Math.abs(runUntilHint(logic, 30)! - FIRST_IDLE_S)).toBeLessThanOrEqual(0.11)
  })

  it('runs the whole timeline, then repeats after 12 s with a different character', () => {
    const logic = new TapHintLogic()
    runUntilHint(logic, 10)
    const firstTarget = logic.active!.target
    finishHint(logic)
    expect(logic.active).toBeNull()
    expect(Math.abs(runUntilHint(logic, 30)! - REPEAT_IDLE_S)).toBeLessThanOrEqual(0.11)
    expect(logic.active!.target).not.toBe(firstTarget)
  })

  it('any tap hides it at once; a character tap restarts the 12 s idle period', () => {
    const logic = new TapHintLogic()
    runUntilHint(logic, 10)
    logic.noteAnyTap()
    expect(logic.active).toBeNull()
    expect(runUntilHint(logic, 6)).toBeNull()
    logic.noteCharacterTap('manu')
    expect(runUntilHint(logic, 11.5)).toBeNull()
    expect(runUntilHint(logic, 1)).not.toBeNull()
  })

  it('never shows in edit mode or while someone sings, and hides an active hint there', () => {
    const logic = new TapHintLogic()
    expect(runUntilHint(logic, 30, { ...ON, editing: true })).toBeNull()
    expect(runUntilHint(logic, 30, { ...ON, singing: ['lani'] })).toBeNull()
    runUntilHint(logic, 10)
    expect(logic.update(0.1, { ...ON, editing: true }, false)).toBeNull()
    expect(logic.active).toBeNull()
    // Leaving edit mode starts a fresh idle period.
    expect(logic.idleSeconds).toBe(0)
  })

  it('freezes while paused', () => {
    const logic = new TapHintLogic()
    runUntilHint(logic, 10)
    const t = logic.active!.t
    logic.update(5, { ...ON, paused: true }, false)
    expect(logic.active!.t).toBe(t)
  })

  it('stops for good after 3 different characters were tapped', () => {
    const logic = new TapHintLogic()
    logic.noteCharacterTap('manu')
    logic.noteCharacterTap('manu')
    logic.noteCharacterTap('moka')
    expect(logic.done).toBe(false)
    expect(runUntilHint(logic, 13)).not.toBeNull()
    logic.noteCharacterTap('lani')
    expect(logic.done).toBe(true)
    expect(logic.active).toBeNull()
    expect(runUntilHint(logic, 120)).toBeNull()
  })
})

describe('chooseHintTarget', () => {
  it('prefers characters that have not been tapped', () => {
    const tapped = new Set(['manu', 'ambre', 'lani', 'marlo'])
    expect(chooseHintTarget(tapped, [], null, () => 0.99)).toBe('moka')
  })

  it('falls back to any character, avoiding the previous target and singers', () => {
    const tapped = new Set(['manu', 'ambre', 'lani', 'marlo', 'moka'])
    for (let r = 0; r < 1; r += 0.1) {
      const id = chooseHintTarget(tapped, ['ambre'], 'lani', () => r)
      expect(id).not.toBeNull()
      expect(['ambre', 'lani']).not.toContain(id)
    }
  })

  it('skips characters that are off screen, null when none are left', () => {
    expect(chooseHintTarget(new Set(), [], null, first, (id) => id === 'marlo')).toBe('marlo')
    expect(chooseHintTarget(new Set(), [], null, first, () => false)).toBeNull()
  })
})

describe('hintPose', () => {
  it('glides from the edge to the target, presses, and fades out', () => {
    const tl = MOTION_TIMELINE
    expect(hintPose(0, false).travel).toBe(0)
    expect(hintPose(0, false).alpha).toBe(0)
    const pressMid = tl.appear + tl.glide + tl.press / 2
    expect(hintPose(pressMid, false).travel).toBe(1)
    expect(hintPose(pressMid, false).scale).toBeLessThan(0.9)
    expect(hintPose(pressMid + 0.2, false).ripple).not.toBeNull()
    expect(hintPose(hintDuration(tl), false).alpha).toBe(0)
  })

  it('reduced motion: sits on the target, pulses once, no ripple', () => {
    const tl = REDUCED_TIMELINE
    expect(hintPose(0, true).travel).toBe(1)
    const pulse = hintPose(tl.appear + tl.press / 2, true)
    expect(pulse.scale).toBeGreaterThan(1.05)
    expect(pulse.ripple).toBeNull()
  })
})

describe('layerUVToScene', () => {
  const manu = LAYERS.find((l) => l.id === 'manu')!
  const base: HitTarget = { def: manu, offsetX: 4, offsetY: -2, mask: null, generous: false }

  it('adds the parallax offset to the layer point', () => {
    expect(layerUVToScene(base, 0.5, 0.5)).toEqual({ x: manu.left + 4 + manu.width / 2, y: manu.top - 2 + manu.height / 2 })
  })

  it('follows the edit-mode move, scale and flip', () => {
    const t: HitTarget = {
      ...base,
      offsetX: 0,
      offsetY: 0,
      frame: { ax: 1000, ay: 700, dx: -50, dy: 10, scale: 2, cx: 1040, flipX: true },
    }
    // Left edge of the image mirrors around cx=1040, then scales ×2 around ax and shifts by dx.
    const p = layerUVToScene(t, 0, 0)
    expect(p.x).toBeCloseTo(1000 - 50 + (2 * 1040 - manu.left - 1000) * 2)
    expect(p.y).toBeCloseTo(700 + 10 + (manu.top - 700) * 2)
  })
})
