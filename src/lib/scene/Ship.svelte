<script lang="ts">
  // The full-window 3D view from the commander's seat.
  import { Canvas } from '@threlte/core';
  import { NoToneMapping, SRGBColorSpace, WebGLRenderer } from 'three';
  import type { Entry } from '$lib/content/types';
  import World from './World.svelte';
  import type { PlanetParams } from './planet/params';

  let props: {
    planet: PlanetParams;
    entries: Entry[];
    onselect: (slug: string) => void;
    onrelease: () => void;
    selected: string | null;
  } = $props();

  // The grade (Grade.svelte) renders through its own multisampled HDR buffers
  // and tone-maps in post: the canvas needs no antialiasing, depth or stencil.
  const createRenderer = (canvas: HTMLCanvasElement) =>
    new WebGLRenderer({
      canvas,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance'
    });
</script>

<div class="ship">
  <Canvas dpr={[1, 2]} {createRenderer} toneMapping={NoToneMapping} colorSpace={SRGBColorSpace}>
    <World {...props} />
  </Canvas>
</div>

<style>
  .ship {
    position: fixed;
    inset: 0;
    background: #000;
  }
</style>
