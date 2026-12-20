import {
  SCENE_H,
  SCENE_W,
  towardCameraZ
} from "./chunk-ZOAACUYC.js";
import {
  __publicField
} from "./chunk-DBLL2X5H.js";

// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/snow.ts
import * as BABYLON from "@babylonjs/core";
var SNOW_BANDS = [
  { diameter: 2.5, fall: 16, alpha: 0.8, share: 0.45, sway: 5 },
  { diameter: 3.5, fall: 28, alpha: 0.95, share: 0.35, sway: 9 },
  { diameter: 5, fall: 42, alpha: 1, share: 0.2, sway: 14 }
];
function snowSpriteScenePx(diameter, jitter) {
  return diameter * 2 * jitter;
}
var BANDS = SNOW_BANDS;
var SNOW_FLAKE_COUNT = 700;
var SNOW_SIZE_JITTER = { min: 0.8, max: 1.2 };
var WIND = 7;
var SNOW_REDUCED_COUNT_SCALE = 0.55;
var REDUCED_SPEED_SCALE = 0.5;
function snowFlakeCount(reduced) {
  return Math.round(SNOW_FLAKE_COUNT * (reduced ? SNOW_REDUCED_COUNT_SCALE : 1));
}
function snowBandCounts(count) {
  let start = 0;
  return BANDS.map((b, i) => {
    const n = i === BANDS.length - 1 ? count - start : Math.round(count * b.share);
    start += n;
    return n;
  });
}
var VERTEX = `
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
`;
var FRAGMENT = `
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
`;
var GardenSnow = class {
  constructor(scene, garden) {
    __publicField(this, "material");
    __publicField(this, "mesh");
    __publicField(this, "speedScale");
    __publicField(this, "time", 0);
    const reduced = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const count = snowFlakeCount(reduced);
    this.speedScale = reduced ? REDUCED_SPEED_SCALE : 1;
    this.material = new BABYLON.ShaderMaterial(
      "gardenSnowMat",
      scene,
      { vertexSource: VERTEX, fragmentSource: FRAGMENT },
      {
        attributes: ["position", "uv", "flakeA", "flakeB", "flakeC"],
        uniforms: ["worldViewProjection", "uTime", "uSpeedScale", "uWind", "uScene"],
        needAlphaBlending: true
      }
    );
    this.material.backFaceCulling = false;
    this.material.alphaMode = BABYLON.Constants.ALPHA_COMBINE;
    this.material.setFloat("uTime", 0);
    this.material.setFloat("uSpeedScale", this.speedScale);
    this.material.setFloat("uWind", WIND);
    this.material.setVector2("uScene", new BABYLON.Vector2(SCENE_W, SCENE_H));
    this.mesh = new BABYLON.Mesh("gardenSnow", scene);
    const quads = buildFlakeQuads(count);
    this.mesh.setVerticesData(BABYLON.VertexBuffer.PositionKind, quads.positions, false, 3);
    this.mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, quads.uvs, false, 2);
    this.mesh.setIndices(quads.indices);
    this.mesh.setVerticesData("flakeA", quads.flakeA, false, 4);
    this.mesh.setVerticesData("flakeB", quads.flakeB, false, 4);
    this.mesh.setVerticesData("flakeC", quads.flakeC, false, 2);
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.parent = garden.mesh;
    this.mesh.position.set(0, 0, 0.25 * towardCameraZ(scene));
    this.mesh.alphaIndex = garden.mesh.alphaIndex + 0.5;
  }
  update(dt) {
    if (dt <= 0) return;
    this.time += dt;
    this.material.setFloat("uTime", this.time);
  }
  dispose() {
    this.mesh.dispose();
    this.material.dispose();
  }
};
function buildFlakeQuads(count) {
  const positions = new Float32Array(count * 12);
  const uvs = new Float32Array(count * 8);
  const indices = new Uint32Array(count * 6);
  const flakeA = new Float32Array(count * 16);
  const flakeB = new Float32Array(count * 16);
  const flakeC = new Float32Array(count * 8);
  const corners = [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5];
  const cornerUv = [0, 0, 1, 0, 1, 1, 0, 1];
  const perBand = snowBandCounts(count);
  const j = SNOW_SIZE_JITTER;
  let i = 0;
  for (let b = 0; b < BANDS.length; b++) {
    const band = BANDS[b];
    for (let n = 0; n < perBand[b]; n++, i++) {
      const size = snowSpriteScenePx(band.diameter, j.min + Math.random() * (j.max - j.min));
      const a = [Math.random() * SCENE_W, Math.random() * SCENE_H, Math.random() * Math.PI * 2, 0.35 + Math.random() * 0.5];
      const s = [size, band.fall, band.sway, band.diameter + band.sway];
      for (let c = 0; c < 4; c++) {
        const v = i * 4 + c;
        positions[v * 3] = corners[c * 2];
        positions[v * 3 + 1] = corners[c * 2 + 1];
        positions[v * 3 + 2] = 0;
        uvs[v * 2] = cornerUv[c * 2];
        uvs[v * 2 + 1] = cornerUv[c * 2 + 1];
        for (let k = 0; k < 4; k++) {
          flakeA[v * 4 + k] = a[k];
          flakeB[v * 4 + k] = s[k];
        }
        flakeC[v * 2] = band.alpha;
        flakeC[v * 2 + 1] = 0;
      }
      const base = i * 4;
      indices.set([base, base + 1, base + 2, base, base + 2, base + 3], i * 6);
    }
  }
  return { positions, uvs, indices, flakeA, flakeB, flakeC };
}

export {
  SNOW_BANDS,
  snowSpriteScenePx,
  SNOW_FLAKE_COUNT,
  SNOW_SIZE_JITTER,
  SNOW_REDUCED_COUNT_SCALE,
  snowFlakeCount,
  snowBandCounts,
  GardenSnow,
  buildFlakeQuads
};
