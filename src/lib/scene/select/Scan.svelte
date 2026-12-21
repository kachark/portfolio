<script lang="ts">
  // The scan above the arm's projector: the selected object's own component
  // rendered again as a hologram (Fresnel edge, scanlines, a slow sweep, a
  // faint wireframe), turning slowly, with a few callouts. The swarm projects
  // its emblem (its tactical plot is in the reading panel).
  import { T, useTask } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import type { Component } from 'svelte';
  import { Group } from 'three';
  import { prefersReducedMotion } from 'svelte/motion';
  import type { Entry } from '$lib/content/types';
  import Figurine from '../cabin/Figurine.svelte';
  import Polaroid from '../cabin/Polaroid.svelte';
  import { SCAN_RADIUS } from '../cabin/layout';
  import { isObjectId, objects } from '../objects/registry';
  import { markScan } from './context';
  import { hologram } from './holo';
  import { fixes } from './track.svelte';
  import BadgeGlyph from './BadgeGlyph.svelte';
  import SwarmGlyph from './SwarmGlyph.svelte';

  let { entry, color }: { entry: Entry; color: string } = $props();

  markScan();

  // What to project (null: a polaroid, which takes props), how big it is,
  // and where its centre sits.
  const model = $derived.by((): { component: Component | null; radius: number; lift: number } => {
    if (entry.object === 'swarm') return { component: SwarmGlyph, radius: 1.1, lift: 0 };
    if (isObjectId(entry.object)) {
      const spec = objects[entry.object];
      return { component: spec.component, radius: spec.radius, lift: 0 };
    }
    if (entry.object === 'figurine') return { component: Figurine, radius: 0.24, lift: -0.21 };
    if (entry.object === 'badge') return { component: BadgeGlyph, radius: 0.26, lift: 0 };
    return { component: null, radius: 0.26, lift: 0 };
  });

  const holo = $derived(hologram(color, SCAN_RADIUS, prefersReducedMotion.current));
  $effect(() => {
    const made = holo;
    return () => made.dispose();
  });
  const turn = new Group();
  const inner = new Group();
  let time = 0;
  useTask((dt) => {
    time += dt;
    turn.rotation.y += dt * 0.32;
    holo.tick(time, Math.min(1, time / 0.5));
    holo.apply(inner);
  });

  const outside = $derived(isObjectId(entry.object));
  const fix = $derived(fixes.locked?.slug === entry.slug ? fixes.locked : null);
  const callouts = $derived(
    [
      `Class · ${entry.kind}`,
      entry.org ? `Org · ${entry.org}` : entry.period ? `Period · ${entry.period}` : null,
      !outside
        ? 'Aboard'
        : fix?.present
          ? `Rng · ${fix.range.toFixed(1)} km`
          : 'Rng · beyond view'
    ].filter((c): c is string => !!c)
  );
</script>

<T is={turn}>
  <T
    is={inner}
    scale={SCAN_RADIUS / model.radius}
    position.y={model.lift * (SCAN_RADIUS / model.radius)}
  >
    {#if model.component}<model.component />{:else}<Polaroid label="" />{/if}
  </T>
</T>
<!-- Callouts lead off to the left: the reading panel stands on the right. -->
{#each callouts as text, i (i)}
  <HTML position={[-SCAN_RADIUS * 0.82, SCAN_RADIUS * (0.7 - i * 0.62), 0]} pointerEvents="none">
    <p class="callout" style:--data={color}>{text}</p>
  </HTML>
{/each}

<style>
  .callout {
    margin: 0;
    transform: translate(-100%, -50%);
    display: flex;
    flex-direction: row-reverse;
    align-items: center;
    gap: 0.4rem;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: 0.625rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--data);
    text-shadow: 0 0 0.4rem color-mix(in oklab, var(--data) 55%, transparent);
  }
  .callout::before {
    content: '';
    width: 1.4rem;
    height: 1px;
    background: color-mix(in oklab, var(--data) 60%, transparent);
  }
</style>
