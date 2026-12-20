<script lang="ts">
  // The scan above the arm's projector: the selected object's own component
  // rendered again as a hologram (Fresnel edge, scanlines, a slow sweep, a
  // faint wireframe), turning slowly, with a few callouts. For the swarm the
  // scan is its tactical plot instead.
  import { T, useTask } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import type { Component } from 'svelte';
  import { Group } from 'three';
  import type { Entry, ObjectId } from '$lib/content/types';
  import Figurine from '../cabin/Figurine.svelte';
  import Polaroid from '../cabin/Polaroid.svelte';
  import { SCAN_RADIUS } from '../cabin/layout';
  import { objects } from '../objects/registry';
  import { isolatePointer } from '../cabin/isolate';
  import { markScan } from './context';
  import { hologram } from './holo';
  import { selection } from './selection.svelte';
  import TacticalPlot from './TacticalPlot.svelte';

  let { entry, color }: { entry: Entry; color: string } = $props();

  markScan();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // What to project, how big it is, and where its centre sits.
  const model = $derived.by((): { component: Component; radius: number; lift: number } => {
    if (entry.object === 'figurine') return { component: Figurine, radius: 0.24, lift: -0.21 };
    if (entry.object === 'polaroids') return { component: Figurine, radius: 0.26, lift: 0 };
    const spec = objects[entry.object as ObjectId];
    return { component: spec.component, radius: spec.radius, lift: 0 };
  });
  const isPlot = $derived(entry.object === 'swarm');

  const holo = $derived(hologram(color, SCAN_RADIUS, reduced));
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

  const outside = $derived(entry.object in objects);
  const callouts = $derived(
    [
      `Class · ${entry.kind}`,
      entry.org ? `Org · ${entry.org}` : entry.period ? `Period · ${entry.period}` : null,
      outside && selection.range !== null
        ? `Rng · ${selection.range.toFixed(1)} km`
        : outside
          ? 'Rng · acquiring'
          : 'Aboard'
    ].filter((c): c is string => !!c)
  );
</script>

{#if isPlot}
  <HTML center position={[-0.05, 0.02, 0]} pointerEvents="auto">
    <div {@attach isolatePointer}><TacticalPlot {color} /></div>
  </HTML>
{:else}
  <T is={turn}>
    <T
      is={inner}
      scale={SCAN_RADIUS / model.radius}
      position.y={model.lift * (SCAN_RADIUS / model.radius)}
    >
      {#if entry.object === 'polaroids'}<Polaroid label="" />{:else}<model.component />{/if}
    </T>
  </T>
  {#each callouts as text, i (i)}
    <HTML position={[SCAN_RADIUS * 0.82, SCAN_RADIUS * (0.7 - i * 0.62), 0]} pointerEvents="none">
      <p class="callout" style:--data={color}>{text}</p>
    </HTML>
  {/each}
{/if}

<style>
  .callout {
    margin: 0;
    transform: translateY(-50%);
    display: flex;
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
