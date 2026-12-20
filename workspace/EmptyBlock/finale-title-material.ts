import * as BABYLON from '@babylonjs/core'

/**
 * Finale title material: the static lockup (plaque, outline, gold script, subline) is one texture
 * uploaded once; the shine sweep and the twinkle stars are composited here per pixel from
 * uniforms, so the animation costs no canvas redraw and no texture upload per frame.
 *
 * Compositing matches the old canvas path (source-over in non-premultiplied space):
 *   base → shine (mask alpha × linear gradient 0 / 0.85 / 0, colour #fffff5) → stars (atlas cell × alpha).
 * Canvas px: x right, y down from the canvas top (DynamicTexture invertY puts the top at v = 1).
 * Plain WebGL1 GLSL (iPhone Safari).
 */
export const TWINKLE_COUNT = 6

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main(void) {
  vUV = uv;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
`

const FRAGMENT = `
precision highp float;
varying vec2 vUV;
uniform sampler2D baseSampler;
uniform sampler2D maskSampler;
uniform sampler2D starSampler;
uniform vec2 uCanvas;
uniform float uAlpha;
uniform float uShineOn;
uniform vec2 uShineP0;
uniform vec2 uShineD;
uniform float uCell;
uniform vec4 uTw[${TWINKLE_COUNT}];

vec4 over(vec4 src, vec4 dst) {
  float a = src.a + dst.a * (1.0 - src.a);
  vec3 rgb = a > 0.0 ? (src.rgb * src.a + dst.rgb * dst.a * (1.0 - src.a)) / a : vec3(0.0);
  return vec4(rgb, a);
}

void main(void) {
  vec4 c = texture2D(baseSampler, vUV);
  vec2 p = vec2(vUV.x * uCanvas.x, (1.0 - vUV.y) * uCanvas.y);

  // Shine: gradient t along P0 -> P1 (uShineD = D / |D|^2), stops 0 / 0.85 / 0 at t = 0 / 0.5 / 1.
  float t = dot(p - uShineP0, uShineD);
  float g = 0.85 * max(0.0, 1.0 - abs(2.0 * t - 1.0));
  float sa = texture2D(maskSampler, vUV).a * g * uShineOn;
  c = over(vec4(1.0, 1.0, 245.0 / 255.0, sa), c);

  // Twinkles: cell i of the star atlas, centred on uTw[i].xy, scaled by uTw[i].z, alpha uTw[i].w.
  for (int i = 0; i < ${TWINKLE_COUNT}; i++) {
    vec4 tw = uTw[i];
    vec2 q = (p - tw.xy) / (tw.z * uCell) + 0.5;
    float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
    vec4 s = texture2D(starSampler, vec2((float(i) + clamp(q.x, 0.0, 1.0)) / ${TWINKLE_COUNT}.0, 1.0 - clamp(q.y, 0.0, 1.0)));
    s.a *= tw.w * inside;
    c = over(s, c);
  }

  gl_FragColor = vec4(c.rgb, c.a * uAlpha);
}
`

export function createFinaleTitleMaterial(name: string, scene: BABYLON.Scene): BABYLON.ShaderMaterial {
  const mat = new BABYLON.ShaderMaterial(
    name,
    scene,
    { vertexSource: VERTEX, fragmentSource: FRAGMENT },
    {
      attributes: ['position', 'uv'],
      uniforms: ['worldViewProjection', 'uCanvas', 'uAlpha', 'uShineOn', 'uShineP0', 'uShineD', 'uCell', 'uTw'],
      samplers: ['baseSampler', 'maskSampler', 'starSampler'],
      needAlphaBlending: true,
    }
  )
  mat.backFaceCulling = false
  mat.alphaMode = BABYLON.Constants.ALPHA_COMBINE
  mat.setFloat('uAlpha', 0)
  mat.setFloat('uShineOn', 0)
  mat.setVector2('uShineP0', new BABYLON.Vector2(0, 0))
  mat.setVector2('uShineD', new BABYLON.Vector2(0, 0))
  // Scale 1, alpha 0 until the first frame sets them (a zero scale would divide by zero).
  const tw: number[] = []
  for (let i = 0; i < TWINKLE_COUNT; i++) tw.push(0, 0, 1, 0)
  mat.setArray4('uTw', tw)
  return mat
}
