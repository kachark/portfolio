<script lang="ts">
  // The final grade, like a film's: one composer, one effect pass. Glow
  // sources bloom (half resolution), AgX tone-maps the HDR frame, then a
  // gentle vignette and the film stock (split toning, grain). HTML in the
  // scene (the manifest, labels) sits above the canvas and stays crisp.
  import { useTask, useThrelte } from '@threlte/core';
  import {
    EffectComposer,
    EffectPass,
    RenderPass,
    ToneMappingEffect,
    ToneMappingMode,
    VignetteEffect
  } from 'postprocessing';
  import { onMount } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { HalfFloatType } from 'three';
  import { cabin } from '$lib/theme/tokens';
  import { FilmEffect } from './grade/FilmEffect';
  import { GlowBloomEffect } from './grade/GlowBloomEffect';

  const { scene, renderer, camera, size, dpr, autoRender, renderStage } = useThrelte();

  /** Glow: a soft halo that never swallows the shape that casts it. */
  const BLOOM = { intensity: 1.1, radius: 0.72, resolutionScale: 0.5 };
  /** Corners fall off by about a stop: framing, not a tunnel. */
  const VIGNETTE = { offset: 0.32, darkness: 0.42 };
  /** The void's cold: the starfield's blue-white. */
  const STARLIGHT = '#d4e3ff';
  /**
   * A warm room in a cold void: the room's warmth settles in the shadows, the void's
   * cold in the highlights. Small amounts: a hue bias, never a colour cast.
   */
  const FILM = {
    shadows: cabin.cognac,
    highlights: STARLIGHT,
    toning: 0.14,
    grain: 0.035,
    // AgX is honest but flat: give back the punch of a print stock.
    contrast: 1.12,
    saturation: 1.1
  };
  /**
   * MSAA samples for the composer's buffers (they replace the canvas's own).
   * Dense displays already resolve fine edges, and 4x half-float at 2x DPR
   * costs a lot of memory for little: they get fewer.
   */
  const SAMPLES = 4;
  const SAMPLES_HIDPI = 2;

  const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType });

  // Effects bind to a camera, so the passes are rebuilt if the camera changes.
  // The EffectPass merges its effects into one shader, in this order.
  let film = $state.raw<FilmEffect>();
  $effect(() => {
    const view = $camera;
    const stock = new FilmEffect(FILM);
    composer.addPass(new RenderPass(scene, view));
    composer.addPass(
      new EffectPass(
        view,
        new GlowBloomEffect(scene, view, BLOOM),
        new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
        new VignetteEffect(VIGNETTE),
        stock
      )
    );
    film = stock;
    return () => {
      // An EffectPass disposes its effects with it.
      for (const pass of composer.passes) pass.dispose();
      composer.removeAllPasses();
    };
  });

  $effect(() => {
    if (film) film.still = prefersReducedMotion.current;
  });

  $effect(() => {
    // The composer clamps samples to what the GPU supports.
    composer.multisampling = $dpr > 1 ? SAMPLES_HIDPI : SAMPLES;
    // It sizes its buffers by the pixel ratio, read from the renderer.
    composer.setSize($size.width, $size.height);
  });

  // The composer draws the frame instead of Threlte's default render.
  onMount(() => {
    const before = autoRender.current;
    autoRender.set(false);
    return () => {
      autoRender.set(before);
      composer.dispose();
    };
  });

  useTask((delta) => composer.render(delta), { stage: renderStage, autoInvalidate: false });
</script>
