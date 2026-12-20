<script lang="ts">
  // Everything inside the ship: hull and desk, the hologram manifest, the
  // figurine, the polaroids on the glass, and the arm with its panel.
  import { T } from '@threlte/core';
  import type { Snippet } from 'svelte';
  import type { Entry } from '$lib/content/types';
  import { ship } from '../hover.svelte';
  import Arm from './Arm.svelte';
  import Figurine from './Figurine.svelte';
  import Hologram from './Hologram.svelte';
  import Hull from './Hull.svelte';
  import Polaroid from './Polaroid.svelte';
  import { FIGURINE_POSITION, POLAROIDS } from './layout';

  let {
    entries,
    atmosphere,
    panelOpen,
    panel,
    onselect
  }: {
    entries: Entry[];
    atmosphere: string;
    panelOpen: boolean;
    panel?: Snippet;
    onselect: (slug: string) => void;
  } = $props();

  // Personal objects on the desk and glass open their entries too.
  const places = ['Switzerland', 'London', 'New York', 'Boston'];
  let hoveredPolaroid = $state<number | null>(null);
  const hover =
    (slug: string | null, polaroidIdx: number | null = null) =>
    () => {
      ship.hovered = slug;
      hoveredPolaroid = polaroidIdx;
      document.body.style.cursor = slug ? 'pointer' : '';
    };
</script>

<Hull {atmosphere} />
<Hologram {entries} {onselect} />

<T.Group
  position={FIGURINE_POSITION.toArray()}
  rotation.y={-0.35}
  onpointerenter={hover('music')}
  onpointerleave={hover(null)}
  onclick={() => onselect('music')}
>
  <Figurine />
</T.Group>

{#each POLAROIDS as p, i (i)}
  <T.Group
    position={p.position.toArray()}
    rotation.z={p.tilt}
    onpointerenter={hover('places', i)}
    onpointerleave={hover(null)}
    onclick={() => onselect('places')}
  >
    <Polaroid
      label={places[i] ?? ''}
      {atmosphere}
      hovered={hoveredPolaroid === i || (hoveredPolaroid === null && ship.hovered === 'places')}
    />
  </T.Group>
{/each}

<Arm open={panelOpen} children={panel} />
