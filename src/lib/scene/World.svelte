<script lang="ts">
  // Everything inside the canvas: the viewer, the cabin, and what lies
  // beyond the window (light, planet, stars, drifting objects).
  import { interactivity } from '@threlte/extras';
  import type { Snippet } from 'svelte';
  import type { Entry } from '$lib/content/types';
  import Cabin from './cabin/Cabin.svelte';
  import CameraRig from './cabin/CameraRig.svelte';
  import Drifters from './Drifters.svelte';
  import Lights from './Lights.svelte';
  import Planet from './planet/Planet.svelte';
  import Starfield from './planet/Starfield.svelte';
  import { provideFleetColor } from './objects/swarm/fleetColor';
  import type { PlanetParams } from './planet/params';

  let {
    planet,
    entries,
    onselect,
    panelOpen,
    panel
  }: {
    planet: PlanetParams;
    entries: Entry[];
    onselect: (slug: string) => void;
    panelOpen: boolean;
    panel?: Snippet;
  } = $props();

  provideFleetColor(() => planet.kind);
  interactivity();
</script>

<CameraRig focused={panelOpen} />

<Lights atmosphere={planet.atmosphere} />
<Starfield />
<Planet params={planet} />
<Drifters kind={planet.kind} {entries} {onselect} />

<Cabin {entries} atmosphere={planet.atmosphere} {panelOpen} {panel} {onselect} />
