<script lang="ts">
  // Everything inside the ship: hull, seat and dash, the hologram manifest, the
  // figurine, the polaroids on the glass, and the arm with its projector: the
  // selected entry's scan stands on it.
  import { T } from '@threlte/core';
  import { useCursor } from '@threlte/extras';
  import type { Entry } from '$lib/content/types';
  import type { PlanetKind } from '../planet/params';
  import { dataColor } from '$lib/theme/tokens';
  import { ship } from '../hover.svelte';
  import Scan from '../select/Scan.svelte';
  import Badge from './Badge.svelte';
  import Chair from './Chair.svelte';
  import Dash from './Dash.svelte';
  import Arm from './Arm.svelte';
  import Bobblehead from './Bobblehead.svelte';
  import Figurine from './Figurine.svelte';
  import Hologram from './Hologram.svelte';
  import Hull from './Hull.svelte';
  import Mug from './Mug.svelte';
  import Polaroid from './Polaroid.svelte';
  import { BOBBLEHEAD_POSITION, FIGURINE_POSITION, MUG_POSITION, POLAROIDS } from './layout';

  let {
    designation,
    entries,
    atmosphere,
    kind,
    selected,
    onselect
  }: {
    designation: string;
    entries: Entry[];
    atmosphere: string;
    kind: PlanetKind;
    selected: string | null;
    onselect: (slug: string) => void;
  } = $props();

  const color = $derived(dataColor[kind]);
  // Keep the last entry while the arm retracts, so the scan doesn't blank first.
  let shown = $state<Entry | null>(null);
  $effect(() => {
    const entry = entries.find((e) => e.slug === selected);
    if (entry) shown = entry;
  });

  // The polaroids on the glass open the places entry.
  const PLACES = 'places';
  const cursors = POLAROIDS.map(() => useCursor());
  let hoveredPolaroid = $state<number | null>(null);
  function enter(i: number) {
    hoveredPolaroid = i;
    ship.hovered = PLACES;
    cursors[i].onPointerEnter();
  }
  function leave(i: number) {
    if (hoveredPolaroid === i) hoveredPolaroid = null;
    if (ship.hovered === PLACES && hoveredPolaroid === null) ship.hovered = null;
    cursors[i].onPointerLeave();
  }
</script>

<Hull {atmosphere} />
<Chair />
<Dash {designation} />
<Badge {onselect} armOpen={!!selected} />
<Hologram {entries} {color} {onselect} />

<!-- Decoration only: not selectable. -->
<T.Group position={MUG_POSITION.toArray()} rotation.y={0.48}>
  <Mug />
</T.Group>
<T.Group position={BOBBLEHEAD_POSITION.toArray()} rotation.y={0.31}>
  <Bobblehead />
</T.Group>
<T.Group position={FIGURINE_POSITION.toArray()} rotation.y={-0.35}>
  <Figurine />
</T.Group>

{#each POLAROIDS as p, i (i)}
  <T.Group
    position={p.position.toArray()}
    rotation.z={p.tilt}
    onpointerenter={() => enter(i)}
    onpointerleave={() => leave(i)}
    onclick={() => onselect(PLACES)}
  >
    <Polaroid
      label={p.label}
      tape={p.tape}
      {atmosphere}
      hovered={hoveredPolaroid === i || (hoveredPolaroid === null && ship.hovered === PLACES)}
    />
  </T.Group>
{/each}

{#snippet scan()}
  {#if shown}
    {#key shown.slug}<Scan entry={shown} {color} />{/key}
  {/if}
{/snippet}

<Arm open={!!selected} {color} {scan} />
