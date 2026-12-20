<script lang="ts">
  // The window: a circular aperture in a dark bulkhead with the canvas behind
  // it, and the planet readout etched along the rim.
  import { Canvas } from '@threlte/core';
  import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
  import type { Entry } from '$lib/content/types';
  import World from './World.svelte';
  import type { PlanetParams } from './planet/params';

  let {
    planet,
    entries,
    onselect
  }: { planet: PlanetParams; entries: Entry[]; onselect: (slug: string) => void } = $props();
</script>

<div class="porthole">
  <div class="glass">
    <Canvas
      dpr={[1, 2]}
      toneMapping={ACESFilmicToneMapping}
      colorSpace={SRGBColorSpace}
      renderMode="always"
    >
      <World {planet} {entries} {onselect} />
    </Canvas>
  </div>
  <div class="rim" aria-hidden="true"></div>
</div>

<style>
  .porthole {
    position: relative;
    width: min(88vmin, 56rem);
    aspect-ratio: 1;
  }
  .glass {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    overflow: hidden;
    background: #000;
    /* Faint reflection on the glass. */
    box-shadow: inset 0 0 6rem rgb(0 0 0 / 0.9);
  }
  .glass::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    border-radius: 50%;
    background:
      radial-gradient(120% 80% at 30% 15%, rgb(255 255 255 / 0.05), transparent 45%),
      radial-gradient(circle at 50% 50%, transparent 62%, rgb(0 0 0 / 0.65) 100%);
  }
  .rim {
    position: absolute;
    inset: -2.2%;
    border-radius: 50%;
    pointer-events: none;
    background: conic-gradient(from 210deg, #1c1f24, #2b2f36, #16181c, #25292f, #1c1f24);
    -webkit-mask: radial-gradient(closest-side, transparent 95.6%, #000 96%);
    mask: radial-gradient(closest-side, transparent 95.6%, #000 96%);
    box-shadow:
      0 0 0 1px #0b0c0f,
      0 2rem 6rem rgb(0 0 0 / 0.7);
  }
</style>
