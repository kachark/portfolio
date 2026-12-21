<script lang="ts">
  // Everything inside the ship: hull, seat and dash, the hologram manifest, the
  // figurine, the polaroids on the glass, and the arm with its projector: the
  // locked entry's scan stands on it. The figurine and the polaroids are
  // targets like the objects outside: hover acquires, a press locks.
  import { T } from '@threlte/core';
  import { useCursor, type IntersectionEvent } from '@threlte/extras';
  import { MediaQuery } from 'svelte/reactivity';
  import { Group } from 'three';
  import type { Entry } from '$lib/content/types';
  import { COMPACT_QUERY } from '$lib/hud/layout';
  import type { PlanetKind } from '../planet/params';
  import { dataColor } from '$lib/theme/tokens';
  import Scan from '../select/Scan.svelte';
  import { acquire, press, selection, unacquire } from '../select/selection.svelte';
  import { track } from '../select/track.svelte';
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
  // On phones the reading sheet covers where the scan would stand.
  const compact = new MediaQuery(COMPACT_QUERY);

  /** Pointer handlers that make a cabin item the target for its entry. */
  function target(slug: string | undefined) {
    const cursor = useCursor();
    return {
      enter() {
        if (!slug) return;
        acquire(slug);
        cursor.onPointerEnter();
      },
      leave() {
        if (!slug) return;
        unacquire(slug);
        cursor.onPointerLeave();
      },
      press(e: IntersectionEvent<MouseEvent>) {
        if (!slug) return;
        e.stopPropagation();
        press(slug, onselect);
      }
    };
  }

  const slugOf = (object: Entry['object']) => entries.find((e) => e.object === object)?.slug;
  const places = slugOf('polaroids');
  const music = slugOf('figurine');

  // The figurine stands for the music entry.
  const figurine = new Group();
  const figurineTarget = target(music);
  $effect(() => {
    if (music) return track(music, { root: figurine, body: figurine, radius: 0.24, aboard: true });
  });

  // The polaroids open the places entry; the reticle frames the one last
  // pointed at (the first, when the entry is chosen from the manifest).
  const polaroids = POLAROIDS.map(() => new Group());
  let framed = $state(0);
  let pointed = $state<number | null>(null);
  const polaroidTarget = target(places);
  $effect(() => {
    const card = polaroids[framed];
    if (places) return track(places, { root: card, body: card, radius: 0.3, aboard: true });
  });
  const lit = (i: number) =>
    pointed === i ||
    (pointed === null && (selection.acquired === places || selection.locked === places));
</script>

<Hull {atmosphere} />
<Chair />
<Dash {designation} />
<Badge {onselect} armOpen={!!selected} />
<Hologram {entries} {color} {onselect} />

<!-- Decoration only: not targets. -->
<T.Group position={MUG_POSITION.toArray()} rotation.y={0.48}>
  <Mug />
</T.Group>
<T.Group position={BOBBLEHEAD_POSITION.toArray()} rotation.y={0.31}>
  <Bobblehead />
</T.Group>
<T
  is={figurine}
  position={FIGURINE_POSITION.toArray()}
  rotation.y={-0.35}
  onpointerenter={figurineTarget.enter}
  onpointerleave={figurineTarget.leave}
  onclick={figurineTarget.press}
>
  <Figurine />
</T>

{#each POLAROIDS as p, i (i)}
  <T
    is={polaroids[i]}
    position={p.position.toArray()}
    rotation.z={p.tilt}
    onpointerenter={() => {
      pointed = framed = i;
      polaroidTarget.enter();
    }}
    onpointerleave={() => {
      if (pointed === i) pointed = null;
      polaroidTarget.leave();
    }}
    onclick={polaroidTarget.press}
  >
    <Polaroid label={p.label} tape={p.tape} {atmosphere} hovered={lit(i)} />
  </T>
{/each}


{#snippet scan()}
  {#if shown && !compact.current}
    {#key shown.slug}<Scan entry={shown} {color} />{/key}
  {/if}
{/snippet}

<Arm open={!!selected && !compact.current} {color} {scan} />
