<script lang="ts">
  // Everything inside the canvas: the viewer, the cabin, and what lies
  // beyond the window (light, planet, stars, drifting objects).
  import { useThrelte } from '@threlte/core';
  import { interactivity } from '@threlte/extras';
  import type { Entry } from '$lib/content/types';
  import Cabin from './cabin/Cabin.svelte';
  import CameraRig from './cabin/CameraRig.svelte';
  import Drifters from './Drifters.svelte';
  import Grade from './Grade.svelte';
  import Lights from './Lights.svelte';
  import Planet from './planet/Planet.svelte';
  import Starfield from './planet/Starfield.svelte';
  import { provideFleetColor } from './objects/swarm/fleetColor';
  import type { PlanetParams } from './planet/params';
  import { selection } from './select/selection.svelte';

  let {
    planet,
    entries,
    onselect,
    onrelease,
    selected
  }: {
    planet: PlanetParams;
    entries: Entry[];
    onselect: (slug: string) => void;
    onrelease: () => void;
    selected: string | null;
  } = $props();

  provideFleetColor(() => planet.kind);
  const interaction = interactivity();
  const { renderer } = useThrelte();

  $effect(() => {
    selection.slug = selected;
    if (!selected) selection.command = null;
  });

  // A click on empty space (nothing interactive under the pointer) releases.
  $effect(() => {
    const canvas = renderer.domElement;
    const onclick = () => interaction.hovered.size === 0 && onrelease();
    canvas.addEventListener('click', onclick);
    return () => canvas.removeEventListener('click', onclick);
  });
</script>

<CameraRig focused={!!selected} />
<Grade />

<Lights atmosphere={planet.atmosphere} />
<Starfield />
<Planet params={planet} />
<Drifters kind={planet.kind} {entries} {onselect} />

<Cabin
  {entries}
  designation={planet.designation}
  atmosphere={planet.atmosphere}
  kind={planet.kind}
  {selected}
  {onselect}
/>
