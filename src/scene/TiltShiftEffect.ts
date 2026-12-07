import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'
import { Uniform, Vector2 } from 'three'

/**
 * Tilt-shift: a sharp horizontal band through the cube, blurring progressively above and below it. The blur
 * keeps to a soft round about the cube, so the rest of the page (the pixel field) stays crisp. As the cube first
 * appears, a blur all over it (the veil) clears to that. Variable-radius golden-angle disk blur, single pass.
 */
const fragment = /* glsl */ `
  uniform vec2 uCentre;
  uniform vec2 uSize;
  uniform float uBand;
  uniform float uRamp;
  uniform float uMaxBlur;
  uniform vec2 uRound;
  uniform float uVeil;

  float blurAmount(vec2 uv) {
    // in the cube's own sizes, from its middle
    vec2 p = (uv - uCentre) / uSize;
    float d = max(abs(p.y) - uBand, 0.0);
    float a = smoothstep(0.0, uRamp, d);
    float lens = a * a * (1.0 - smoothstep(uRound.x, uRound.x + uRound.y, length(p))) * uMaxBlur;
    // (the veil reaches a little past the cube, so its blurred edge isn't cut off)
    return max(lens, uVeil * (1.0 - smoothstep(0.75, 1.3, length(p))));
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    float r = blurAmount(uv);
    if (r < 0.4) {
      outputColor = inputColor;
      return;
    }
    vec4 acc = vec4(0.0);
    float wsum = 0.0;
    const int TAPS = 32;
    for (int i = 0; i < TAPS; i++) {
      float fi = float(i) + 0.5;
      float rr = sqrt(fi / float(TAPS));
      float a = fi * 2.39996323;
      vec2 off = vec2(cos(a), sin(a)) * rr * r * texelSize;
      float w = 1.0 - rr * 0.4;
      acc += texture2D(inputBuffer, uv + off) * w;
      wsum += w;
    }
    outputColor = acc / wsum;
  }
`

export class TiltShiftEffect extends Effect {
  constructor() {
    super('TiltShiftEffect', fragment, {
      attributes: EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, Uniform>([
        ['uCentre', new Uniform(new Vector2(0.5, 0.5))],
        ['uSize', new Uniform(new Vector2(0.2, 0.2))],
        ['uBand', new Uniform(0.1)],
        ['uRamp', new Uniform(0.8)],
        ['uMaxBlur', new Uniform(10)],
        ['uRound', new Uniform(new Vector2(0.6, 0.5))],
        ['uVeil', new Uniform(0)],
      ]),
    })
  }

  /** the cube's middle and size in uv space (y up), the band, ramp and round in the cube's sizes, the blur in
   *  device px, and the veil's (device px) */
  set(centre: [number, number], size: [number, number], band: number, ramp: number, blur: number, round: [number, number], veil = 0) {
    const u = this.uniforms
    ;(u.get('uCentre')!.value as Vector2).set(...centre)
    ;(u.get('uSize')!.value as Vector2).set(...size)
    u.get('uBand')!.value = band
    u.get('uRamp')!.value = ramp
    u.get('uMaxBlur')!.value = blur
    ;(u.get('uRound')!.value as Vector2).set(...round)
    u.get('uVeil')!.value = veil
  }
}
