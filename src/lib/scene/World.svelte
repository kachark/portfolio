<script lang="ts">
  // Everything inside the canvas: camera, light, planet, stars, drifters.
  import { T } from '@threlte/core';
  import { interactivity, Stars } from '@threlte/extras';
  import type { Entry } from '$lib/content/types';
  import Drifters from './Drifters.svelte';
  import Lights from './Lights.svelte';
  import { CAMERA_FOV } from './layout';
  import Planet from './planet/Planet.svelte';
  import type { PlanetParams } from './planet/params';

  let {
    planet,
    entries,
    onselect
  }: { planet: PlanetParams; entries: Entry[]; onselect: (slug: string) => void } = $props();

  interactivity();
</script>

<T.PerspectiveCamera makeDefault fov={CAMERA_FOV} near={0.1} far={2000} position={[0, 0, 0]} />

<Lights atmosphere={planet.atmosphere} />
<Stars radius={400} depth={200} count={3000} factor={6} saturation={0} fade />
<Planet params={planet} />
<Drifters {entries} {onselect} />
