import { BlendFunction, BloomEffect, EffectAttribute } from 'postprocessing';
import {
  Color,
  DepthTexture,
  type Camera,
  type Scene,
  type Texture,
  type WebGLRenderer,
  WebGLRenderTarget
} from 'three';
import { GLOW_LAYER } from './glow';

export interface GlowBloomOptions {
  intensity: number;
  /** Mipmap blur spread, 0..1. */
  radius: number;
  /** Bloom resolution relative to the frame. */
  resolutionScale: number;
}

const BLACK = new Color(0);

/**
 * Bloom fed only by objects on GLOW_LAYER, rather than by a luminance
 * threshold over the whole frame (which would bloom the sunlit planet too).
 *
 * Each frame it redraws just the glow objects, with their own materials, into
 * a target that borrows the composer's depth buffer: whatever the full scene
 * put in front of them (the planet, the hull, the arm) still hides them. This
 * is why it isn't postprocessing's SelectiveBloomEffect, whose depth-equality
 * mask drops anything that doesn't write depth: every additive hologram and
 * plume here.
 */
export class GlowBloomEffect extends BloomEffect {
  private readonly glowTarget = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly clearColor = new Color();

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
    { intensity, radius, resolutionScale }: GlowBloomOptions
  ) {
    super({
      blendFunction: BlendFunction.ADD,
      mipmapBlur: true,
      intensity,
      radius,
      resolutionScale
    });
    // The input is already only light sources: no threshold to apply.
    this.luminancePass.enabled = false;
    // Requesting depth makes the composer keep a depth texture for us to borrow.
    this.setAttributes(this.getAttributes() | EffectAttribute.DEPTH);
    this.glowTarget.texture.name = 'GlowBloom.Sources';
  }

  override setDepthTexture(depthTexture: Texture) {
    if (depthTexture instanceof DepthTexture) this.glowTarget.depthTexture = depthTexture;
  }

  override update(renderer: WebGLRenderer, _inputBuffer: WebGLRenderTarget, deltaTime?: number) {
    const { scene, camera } = this;
    const layers = camera.layers.mask;
    const background = scene.background;
    const autoClear = renderer.autoClear;
    const clearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColor);

    camera.layers.set(GLOW_LAYER);
    scene.background = null;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.glowTarget);
    renderer.setClearColor(BLACK, 0);
    // Colour only: the borrowed depth is the occlusion we draw against.
    renderer.clear(true, false, false);
    renderer.render(scene, camera);

    renderer.setClearColor(this.clearColor, clearAlpha);
    renderer.autoClear = autoClear;
    scene.background = background;
    camera.layers.mask = layers;

    super.update(renderer, this.glowTarget, deltaTime);
  }

  override setSize(width: number, height: number) {
    super.setSize(width, height);
    // Must match the borrowed depth texture exactly.
    this.glowTarget.setSize(width, height);
  }

  override initialize(renderer: WebGLRenderer, alpha: boolean, frameBufferType: number) {
    super.initialize(renderer, alpha, frameBufferType);
    // HDR sources (lava-hot plumes) keep their range into the blur.
    this.glowTarget.texture.type = this.texture.type;
  }

  override dispose() {
    // The depth texture belongs to the composer.
    this.glowTarget.depthTexture = null;
    this.glowTarget.dispose();
    super.dispose();
  }
}
