<script lang="ts">
  // The full-window 3D view from the commander's seat.
  import { Canvas } from '@threlte/core';
  import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
  import type { Snippet } from 'svelte';
  import type { Entry } from '$lib/content/types';
  import World from './World.svelte';
  import type { PlanetParams } from './planet/params';

  let props: {
    planet: PlanetParams;
    entries: Entry[];
    onselect: (slug: string) => void;
    onrelease: () => void;
    selected: string | null;
    panel?: Snippet;
  } = $props();
</script>

<div class="ship">
  <Canvas dpr={[1, 2]} toneMapping={ACESFilmicToneMapping} colorSpace={SRGBColorSpace}>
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
