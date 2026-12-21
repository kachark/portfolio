<script lang="ts">
  // The real planet and starfield, seen from the real porthole camera
  // position, framed to fit the whole disc. Loaded only when WebGL2 exists.
  import { Canvas, T } from '@threlte/core';
  import { ACESFilmicToneMapping } from 'three';
  import { PLANET_POSITION, PLANET_RADIUS } from '$lib/scene/layout';
  import Planet from '$lib/scene/planet/Planet.svelte';
  import Starfield from '$lib/scene/planet/Starfield.svelte';
  import type { PlanetParams } from '$lib/scene/planet/params';

  let { planet }: { planet: PlanetParams } = $props();

  /** Breathing room around the disc and its atmosphere, as a factor on the FOV. */
  const MARGIN = 1.18;
  const ATMOSPHERE = 1.05; // Planet.svelte's shell radius over PLANET_RADIUS
  const fov =
    ((2 * Math.asin((PLANET_RADIUS * ATMOSPHERE) / PLANET_POSITION.length()) * 180) / Math.PI) *
    MARGIN;
  const FAR = 2000; // beyond the starfield sphere
</script>

<Canvas toneMapping={ACESFilmicToneMapping}>
  <T.PerspectiveCamera
    makeDefault
    {fov}
    far={FAR}
    oncreate={(camera) => camera.lookAt(PLANET_POSITION)}
  />
  <Starfield />
  <Planet params={planet} />
</Canvas>
