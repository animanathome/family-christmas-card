import * as BABYLON from '@babylonjs/core'

/**
 * Unlit material for a stacked-alpha video: colour in the top half of the frame, alpha as grey in
 * the bottom half (white = opaque). Plain WebGL1-compatible GLSL so it runs on iPhone Safari.
 *
 * Anti-aliasing: video textures have no mipmaps, so a clip drawn smaller than its source shimmers
 * and stair-steps on fine detail (hair). The fragment shader takes 4 rotated-grid taps spread over
 * the pixel's texel footprint (fwidth; at least one texel, so a magnified clip only softens a little)
 * and averages them premultiplied by alpha, which also avoids dark codec fringes on soft edges.
 *
 * STACKED_ALPHA_FLIP_V: 0 when texture v = 1 is the top of the video frame, 1 when v = 0 is.
 */
export const STACKED_ALPHA_FLIP_V = 0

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

// The #extension line is stripped by Babylon on WebGL2 (derivatives are core there).
const FRAGMENT = `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 vUV;
uniform sampler2D videoSampler;
uniform float uAlpha;
uniform float uBrightness;
uniform float uFlip;
uniform float uHalfTexel;
uniform vec2 uTexel;

vec4 tapAt(vec2 cUV, vec2 aUV, vec2 o, vec2 cR, vec2 aR) {
  vec2 c = vec2(cUV.x + o.x, clamp(cUV.y + o.y, cR.x, cR.y));
  vec2 a = vec2(aUV.x + o.x, clamp(aUV.y + o.y, aR.x, aR.y));
  // Lift the codec's near-black floor so transparent areas are fully clear.
  float al = clamp((texture2D(videoSampler, a).g - 0.03) / 0.94, 0.0, 1.0);
  return vec4(texture2D(videoSampler, c).rgb * al, al);
}

void main(void) {
  vec2 cUV;
  vec2 aUV;
  vec2 cR;
  vec2 aR;
  if (uFlip < 0.5) {
    cUV = vec2(vUV.x, 0.5 + 0.5 * vUV.y);
    aUV = vec2(vUV.x, 0.5 * vUV.y);
    cR = vec2(0.5 + uHalfTexel, 1.0);
    aR = vec2(0.0, 0.5 - uHalfTexel);
  } else {
    cUV = vec2(vUV.x, 0.5 * (1.0 - vUV.y));
    aUV = vec2(vUV.x, 0.5 + 0.5 * (1.0 - vUV.y));
    cR = vec2(0.0, 0.5 - uHalfTexel);
    aR = vec2(0.5 + uHalfTexel, 1.0);
  }
  // Pixel footprint in texture UV, never below one texel.
  vec2 px = max(fwidth(cUV), uTexel);
  vec4 s = tapAt(cUV, aUV, px * vec2(0.125, 0.375), cR, aR)
         + tapAt(cUV, aUV, px * vec2(-0.375, 0.125), cR, aR)
         + tapAt(cUV, aUV, px * vec2(0.375, -0.125), cR, aR)
         + tapAt(cUV, aUV, px * vec2(-0.125, -0.375), cR, aR);
  float a = s.a * 0.25;
  vec3 rgb = s.a > 0.0001 ? s.rgb / s.a : vec3(0.0);
  gl_FragColor = vec4(rgb * uBrightness, a * uAlpha);
}
`

export function createStackedAlphaMaterial(name: string, scene: BABYLON.Scene): BABYLON.ShaderMaterial {
  const mat = new BABYLON.ShaderMaterial(
    name,
    scene,
    { vertexSource: VERTEX, fragmentSource: FRAGMENT },
    {
      attributes: ['position', 'uv'],
      uniforms: ['worldViewProjection', 'uAlpha', 'uBrightness', 'uFlip', 'uHalfTexel', 'uTexel'],
      samplers: ['videoSampler'],
      needAlphaBlending: true,
    }
  )
  mat.backFaceCulling = false
  mat.alphaMode = BABYLON.Constants.ALPHA_COMBINE
  mat.setFloat('uAlpha', 1)
  mat.setFloat('uBrightness', 1)
  mat.setFloat('uFlip', STACKED_ALPHA_FLIP_V)
  mat.setFloat('uHalfTexel', 0.001)
  mat.setVector2('uTexel', new BABYLON.Vector2(1 / 1024, 1 / 2048))
  return mat
}
