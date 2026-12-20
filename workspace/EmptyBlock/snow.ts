import * as BABYLON from '@babylonjs/core'

import { SCENE_H, SCENE_W, towardCameraZ, type LayerView } from './scene-layout'

/**
 * Three depth bands, far → near: smaller, slower and fainter at the back. `diameter` is the
 * flake's soft-edge width in scene px (the sprite is drawn at exactly 2 × diameter, so the
 * visible size scales linearly with it). Half the previous on-screen sprites (10 / 14 / 20 px).
 */
export const SNOW_BANDS = [
  { diameter: 2.5, fall: 16, alpha: 0.8, share: 0.45, sway: 5 },
  { diameter: 3.5, fall: 28, alpha: 0.95, share: 0.35, sway: 9 },
  { diameter: 5, fall: 42, alpha: 1, share: 0.2, sway: 14 },
] as const

/** Drawn sprite extent in scene px for a band diameter and a jitter factor. */
export function snowSpriteScenePx(diameter: number, jitter: number): number {
  return diameter * 2 * jitter
}
const BANDS = SNOW_BANDS
/** Only the window / French-door panes show the garden, so the full-scene plane needs many flakes. */
export const SNOW_FLAKE_COUNT = 700
/** Per-flake size jitter around its band's diameter (a little variety inside each band). */
export const SNOW_SIZE_JITTER = { min: 0.8, max: 1.2 } as const
/** Steady sideways wind, scene px/s (each band scales it by its fall speed). */
const WIND = 7
/** prefers-reduced-motion: fewer and slower. */
export const SNOW_REDUCED_COUNT_SCALE = 0.55
const REDUCED_SPEED_SCALE = 0.5

/** Flake count for the normal / reduced-motion case. */
export function snowFlakeCount(reduced: boolean): number {
  return Math.round(SNOW_FLAKE_COUNT * (reduced ? SNOW_REDUCED_COUNT_SCALE : 1))
}

/** Flakes per band (the last band takes the rounding remainder). */
export function snowBandCounts(count: number): number[] {
  let start = 0
  return BANDS.map((b, i) => {
    const n = i === BANDS.length - 1 ? count - start : Math.round(count * b.share)
    start += n
    return n
  })
}

/**
 * Flake motion, evaluated on the GPU from static per-flake data and one time uniform (same rules
 * the old canvas pass integrated per frame): fall at the band speed, drift with the wind, wrap to
 * a fresh column above the top, sway sideways. Scene px with y down, mapped to the plane's local
 * space (origin at the scene centre, y up). Flakes are clipped to the scene rect like the canvas.
 */
const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 flakeA;
attribute vec4 flakeB;
attribute vec2 flakeC;
uniform mat4 worldViewProjection;
uniform float uTime;
uniform float uSpeedScale;
uniform float uWind;
uniform vec2 uScene;
varying vec2 vUV;
varying vec2 vLocal;
varying float vAlpha;
void main(void) {
  float x0 = flakeA.x;
  float y0 = flakeA.y;
  float phase = flakeA.z;
  float freq = flakeA.w;
  float size = flakeB.x;
  float fall = flakeB.y;
  float sway = flakeB.z;
  float margin = flakeB.w;
  float speed = fall * uSpeedScale;
  float period = uScene.y + 2.0 * margin;
  float travel = y0 + margin + speed * uTime;
  float cycle = floor(travel / period);
  float y = travel - cycle * period - margin;
  float col = cycle < 0.5 ? 0.0 : fract(sin(cycle * 12.9898 + phase * 78.233) * 43758.5453) * uScene.x;
  float spanX = uScene.x + 2.0 * margin;
  float x = mod(x0 + col + uWind * (speed / 42.0) * uTime + margin, spanX) - margin;
  float t = uTime * uSpeedScale;
  float sx = x + sin(t * freq * 6.28318530718 * 0.25 + phase) * sway;
  vec2 local = vec2(sx - 0.5 * uScene.x, 0.5 * uScene.y - y) + position.xy * size;
  vUV = uv;
  vLocal = local;
  vAlpha = flakeC.x;
  gl_Position = worldViewProjection * vec4(local, 0.0, 1.0);
}
`

/** Soft round flake: the old baked sprite's radial gradient (alpha → 0.9 alpha at 55 % → 0). */
const FRAGMENT = `
precision highp float;
varying vec2 vUV;
varying vec2 vLocal;
varying float vAlpha;
uniform vec2 uScene;
void main(void) {
  if (abs(vLocal.x) > 0.5 * uScene.x || abs(vLocal.y) > 0.5 * uScene.y) discard;
  float r = length(vUV - 0.5) * 2.0;
  float a = r < 0.55 ? mix(1.0, 0.9, r / 0.55) : mix(0.9, 0.0, clamp((r - 0.55) / 0.45, 0.0, 1.0));
  gl_FragColor = vec4(1.0, 1.0, 1.0, a * vAlpha);
}
`

/**
 * Falling snow between the garden and the room glass: one mesh of 700 flake quads, child of the
 * garden mesh (so it shares the garden's — and the room's — parallax). Each flake's start, band
 * and jitter are baked into static vertex buffers once; per frame only the time uniform changes,
 * so there is no canvas redraw and no texture upload. Driven from Block.update(), so it freezes
 * while the card is paused; the Block skips it while the preload screen is black.
 */
export class GardenSnow {
  private readonly material: BABYLON.ShaderMaterial
  private readonly mesh: BABYLON.Mesh
  private readonly speedScale: number
  private time = 0

  constructor(scene: BABYLON.Scene, garden: LayerView) {
    const reduced =
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    const count = snowFlakeCount(reduced)
    this.speedScale = reduced ? REDUCED_SPEED_SCALE : 1

    this.material = new BABYLON.ShaderMaterial(
      'gardenSnowMat',
      scene,
      { vertexSource: VERTEX, fragmentSource: FRAGMENT },
      {
        attributes: ['position', 'uv', 'flakeA', 'flakeB', 'flakeC'],
        uniforms: ['worldViewProjection', 'uTime', 'uSpeedScale', 'uWind', 'uScene'],
        needAlphaBlending: true,
      }
    )
    this.material.backFaceCulling = false
    this.material.alphaMode = BABYLON.Constants.ALPHA_COMBINE
    this.material.setFloat('uTime', 0)
    this.material.setFloat('uSpeedScale', this.speedScale)
    this.material.setFloat('uWind', WIND)
    this.material.setVector2('uScene', new BABYLON.Vector2(SCENE_W, SCENE_H))

    this.mesh = new BABYLON.Mesh('gardenSnow', scene)
    const quads = buildFlakeQuads(count)
    this.mesh.setVerticesData(BABYLON.VertexBuffer.PositionKind, quads.positions, false, 3)
    this.mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, quads.uvs, false, 2)
    this.mesh.setIndices(quads.indices)
    this.mesh.setVerticesData('flakeA', quads.flakeA, false, 4)
    this.mesh.setVerticesData('flakeB', quads.flakeB, false, 4)
    this.mesh.setVerticesData('flakeC', quads.flakeC, false, 2)
    this.mesh.material = this.material
    this.mesh.isPickable = false
    // Flakes move in the vertex shader: the static bounds would cull them wrongly.
    this.mesh.alwaysSelectAsActiveMesh = true
    // Garden is full-scene, centred on its origin: same rect, a hair toward the camera, before the room.
    this.mesh.parent = garden.mesh
    this.mesh.position.set(0, 0, 0.25 * towardCameraZ(scene))
    this.mesh.alphaIndex = garden.mesh.alphaIndex + 0.5
  }

  update(dt: number): void {
    if (dt <= 0) return
    this.time += dt
    this.material.setFloat('uTime', this.time)
  }

  dispose(): void {
    this.mesh.dispose()
    this.material.dispose()
  }
}

/**
 * One quad per flake (4 vertices, corners ±0.5), with the flake's data repeated on each corner:
 * flakeA = start x, start y (scene px), sway phase, sway frequency; flakeB = drawn size, fall
 * speed, sway, wrap margin; flakeC.x = band alpha. Same random draws as the old canvas flakes.
 */
export function buildFlakeQuads(count: number): {
  positions: Float32Array
  uvs: Float32Array
  indices: Uint32Array
  flakeA: Float32Array
  flakeB: Float32Array
  flakeC: Float32Array
} {
  const positions = new Float32Array(count * 12)
  const uvs = new Float32Array(count * 8)
  const indices = new Uint32Array(count * 6)
  const flakeA = new Float32Array(count * 16)
  const flakeB = new Float32Array(count * 16)
  const flakeC = new Float32Array(count * 8)
  const corners = [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]
  const cornerUv = [0, 0, 1, 0, 1, 1, 0, 1]
  const perBand = snowBandCounts(count)
  const j = SNOW_SIZE_JITTER
  let i = 0
  for (let b = 0; b < BANDS.length; b++) {
    const band = BANDS[b]
    for (let n = 0; n < perBand[b]; n++, i++) {
      const size = snowSpriteScenePx(band.diameter, j.min + Math.random() * (j.max - j.min))
      const a = [Math.random() * SCENE_W, Math.random() * SCENE_H, Math.random() * Math.PI * 2, 0.35 + Math.random() * 0.5]
      const s = [size, band.fall, band.sway, band.diameter + band.sway]
      for (let c = 0; c < 4; c++) {
        const v = i * 4 + c
        positions[v * 3] = corners[c * 2]
        positions[v * 3 + 1] = corners[c * 2 + 1]
        positions[v * 3 + 2] = 0
        uvs[v * 2] = cornerUv[c * 2]
        uvs[v * 2 + 1] = cornerUv[c * 2 + 1]
        for (let k = 0; k < 4; k++) {
          flakeA[v * 4 + k] = a[k]
          flakeB[v * 4 + k] = s[k]
        }
        flakeC[v * 2] = band.alpha
        flakeC[v * 2 + 1] = 0
      }
      const base = i * 4
      indices.set([base, base + 1, base + 2, base, base + 2, base + 3], i * 6)
    }
  }
  return { positions, uvs, indices, flakeA, flakeB, flakeC }
}
