import { Effect } from 'postprocessing';
import { Color, SRGBColorSpace, Uniform, Vector3 } from 'three';

export interface FilmOptions {
  /** Hue pushed into the shadows. */
  shadows: string;
  /** Hue pushed into the highlights. */
  highlights: string;
  /** How far toward each hue, 0..1. */
  toning: number;
  /** Grain amplitude in display values, strongest in the midtones. */
  grain: number;
  /**
   * Contrast as a power about a fixed pivot: above 1 deepens shadows and
   * lifts highlights back after AgX's gentle shoulder, black stays black.
   */
  contrast: number;
  /** Chroma relative to the tone-mapped frame (1 = unchanged). */
  saturation: number;
}

// Runs after tone mapping: `inputColor` is display-referred but still linear
// (the pass encodes to sRGB at the very end). The grade works on gamma-encoded
// values, where equal steps look equal, as a colourist's controls do.
const fragmentShader = /* glsl */ `
uniform vec3 shadows;
uniform vec3 highlights;
uniform float toning;
uniform float grain;
uniform float contrast;
uniform float saturation;
uniform float seed;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const float GAMMA = 2.2;
// Encoded value the contrast curve turns about: a little under mid-grey.
const float PIVOT = 0.4;

// Integer hash (Hugo Elias / Inigo Quilez): uniform white noise without
// the banding that sin-based hashes show at high frame counts.
float hash(uvec3 x) {
  const uint k = 1103515245u;
  x = ((x >> 8u) ^ x.yzx) * k;
  x = ((x >> 8u) ^ x.yzx) * k;
  x = ((x >> 8u) ^ x.yzx) * k;
  return float(x.x) / float(0xffffffffu);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 color = pow(max(inputColor.rgb, 0.0), vec3(1.0 / GAMMA));
  color = PIVOT * pow(color / PIVOT, vec3(contrast));
  float luma = dot(color, LUMA);
  color = max(mix(vec3(luma), color, saturation), 0.0);

  // Split toning as a colourist does it: tint by luminance band, then restore
  // the luminance, so the grade shifts hue without lifting or crushing.
  vec3 tint = mix(shadows, highlights, smoothstep(0.1, 0.7, luma));
  vec3 toned = mix(color, color * tint, toning);
  toned *= luma / max(dot(toned, LUMA), 1e-4);

  // Film grain rides the midtones: pure black and clipped white stay clean.
  float n = hash(uvec3(gl_FragCoord.xy, seed)) - 0.5;
  toned += n * grain * 4.0 * luma * (1.0 - luma);

  outputColor = vec4(pow(clamp(toned, 0.0, 1.0), vec3(GAMMA)), inputColor.a);
}
`;

/**
 * The film stock: a contrast and saturation trim, warm-shadow / cool-highlight
 * split toning and grain, as one effect so the EffectPass folds it into the
 * same shader as tone mapping.
 * Grain is re-seeded each frame; `still` freezes it (reduced motion).
 */
export class FilmEffect extends Effect {
  /** When true the grain pattern stops changing between frames. */
  still = false;

  constructor({ shadows, highlights, toning, grain, contrast, saturation }: FilmOptions) {
    super('FilmEffect', fragmentShader, {
      uniforms: new Map<string, Uniform>([
        ['shadows', new Uniform(tintOf(shadows))],
        ['highlights', new Uniform(tintOf(highlights))],
        ['toning', new Uniform(toning)],
        ['grain', new Uniform(grain)],
        ['contrast', new Uniform(contrast)],
        ['saturation', new Uniform(saturation)],
        ['seed', new Uniform(0)]
      ])
    });
  }

  override update() {
    if (this.still) return;
    const seed = this.uniforms.get('seed');
    if (seed) seed.value = (seed.value + 1) % SEED_PERIOD;
  }
}

/** Frames before the grain pattern repeats; far beyond what an eye can catch. */
const SEED_PERIOD = 1 << 16;

/**
 * A hue as a multiplier with unit luminance, so toning only shifts colour.
 * sRGB-encoded, the space the shader grades in.
 */
function tintOf(hex: string) {
  const { r, g, b } = new Color(hex).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return new Vector3(r, g, b).divideScalar(luma);
}
