<script module lang="ts">
  import type { Vector3 } from 'three';

  export interface Path {
    from: Vector3;
    to: Vector3;
    /** Seconds to cross at normal speed. */
    duration: number;
    spin: Vector3;
  }
</script>

<script lang="ts">
  // Moves one object across the porthole along a straight path with a slow
  // tumble. Hover slows it and shows its label; click selects it.
  import { T, useTask } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import { Group } from 'three';
  import type { Entry } from '$lib/content/types';
  import { objects } from './objects/registry';

  let {
    entry,
    path,
    ondone,
    onselect
  }: { entry: Entry; path: Path; ondone: () => void; onselect: (slug: string) => void } = $props();

  const spec = $derived(objects[entry.object]);
  const group = new Group();
  let progress = 0;
  let hovered = $state(false);
  let speed = 1;

  useTask((delta) => {
    speed += ((hovered ? 0.15 : 1) - speed) * Math.min(1, delta * 3);
    progress += (delta * speed) / path.duration;
    group.position.lerpVectors(path.from, path.to, progress);
    const tumble = (spec.spin ?? 1) * delta * speed;
    group.rotation.x += path.spin.x * tumble;
    group.rotation.y += path.spin.y * tumble;
    group.rotation.z += path.spin.z * tumble;
    if (progress >= 1) ondone();
  });

  $effect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => (document.body.style.cursor = '');
  });
</script>

<T is={group}>
  <spec.component />
  <!-- Generous invisible hit target: moving things are hard to click. -->
  <T.Mesh
    onpointerenter={() => (hovered = true)}
    onpointerleave={() => (hovered = false)}
    onclick={() => onselect(entry.slug)}
  >
    <T.SphereGeometry args={[spec.radius * 1.6, 12, 8]} />
    <T.MeshBasicMaterial visible={false} />
  </T.Mesh>
  {#if hovered}
    <HTML center pointerEvents="none">
      <div class="tag">
        <span class="label">{entry.kind}{entry.org ? ` · ${entry.org}` : ''}</span>
        <strong>{entry.title}</strong>
      </div>
    </HTML>
  {/if}
</T>

<style>
  .tag {
    transform: translateY(-4.5rem);
    display: grid;
    gap: 0.15rem;
    padding: 0.45rem 0.7rem;
    white-space: nowrap;
    background: color-mix(in oklab, var(--bg) 75%, transparent);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    backdrop-filter: blur(6px);
  }
  strong {
    font-weight: 500;
    font-size: var(--step--1);
  }
</style>
