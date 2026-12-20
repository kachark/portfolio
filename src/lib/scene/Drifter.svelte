<script module lang="ts">
  import type { Curve, Vector3 } from 'three';

  export interface Path {
    /** Route through the scene, sampled by arc length. */
    curve: Curve<Vector3>;
    /** Seconds to travel it at normal speed. */
    duration: number;
    /** Tumble rates (rad/s) for drifting objects; ignored when `orient` is set. */
    spin: Vector3;
    /** Point the object's +X along its direction of travel (flying objects). */
    orient?: boolean;
    /** Uniform scale, e.g. to keep a distant flyer legible. Default 1. */
    scale?: number;
  }
</script>

<script lang="ts">
  // Moves one object along its path: drifting objects tumble slowly, flying
  // ones keep their nose along the direction of travel and bank into turns.
  // Hover slows it and shows its label; click selects it.
  import { T, useTask } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import { Group, Quaternion, Vector3 as V3 } from 'three';
  import type { Entry, ObjectId } from '$lib/content/types';
  import { ship } from './hover.svelte';
  import { objects } from './objects/registry';

  import { SwarmOrbit } from './objects/swarm/orbit';
  import OrbitLine from './objects/swarm/OrbitLine.svelte';

  let {
    orbitColor,
    entry,
    path,
    ondone,
    onselect
  }: {
    orbitColor: string;
    entry: Entry;
    path: Path;
    ondone: () => void;
    onselect: (slug: string) => void;
  } = $props();

  const spec = $derived(objects[entry.object as ObjectId]);
  const group = new Group();
  let progress = 0;
  let pointed = $state(false);
  // Hovered here, or its row in the hologram manifest.
  const hovered = $derived(pointed || ship.hovered === entry.slug);
  let speed = 1;
  // Hit target grows with distance so far-off flyers stay clickable.
  let reach = $state(1);

  const FORWARD = new V3(1, 0, 0);
  const tangent = new V3();
  const ahead = new V3();
  const heading = new Quaternion();
  const bank = new Quaternion();

  useTask((delta) => {
    speed += ((hovered ? 0.15 : 1) - speed) * Math.min(1, delta * 3);
    progress = Math.min(1, progress + (delta * speed) / path.duration);
    path.curve.getPointAt(progress, group.position);

    if (path.orient) {
      path.curve.getTangentAt(progress, tangent);
      path.curve.getTangentAt(Math.min(1, progress + 0.02), ahead);
      heading.setFromUnitVectors(FORWARD, tangent);
      // Roll into the turn: sideways change of heading, seen from above.
      const turn = tangent.x * ahead.z - tangent.z * ahead.x;
      bank.setFromAxisAngle(FORWARD, Math.max(-0.6, Math.min(0.6, turn * 25)));
      group.quaternion.slerp(heading.multiply(bank), Math.min(1, delta * 4));
    } else {
      const tumble = (spec.spin ?? 1) * delta * speed;
      group.rotation.x += path.spin.x * tumble;
      group.rotation.y += path.spin.y * tumble;
      group.rotation.z += path.spin.z * tumble;
    }

    const scale =
      path.curve instanceof SwarmOrbit ? path.curve.scaleAt(group.position.z) : (path.scale ?? 1);
    group.scale.setScalar(scale);
    reach = Math.max(1, -group.position.z / 12) / scale;
    if (progress >= 1) ondone();
  });

  $effect(() => {
    document.body.style.cursor = pointed ? 'pointer' : '';
    return () => (document.body.style.cursor = '');
  });
</script>

{#if path.curve instanceof SwarmOrbit}
  {#key path.curve}
    <OrbitLine orbit={path.curve} position={group.position} color={orbitColor} />
  {/key}
{/if}
<T is={group}>
  <spec.component />
  <!-- Generous invisible hit target: moving things are hard to click. -->
  <T.Mesh
    onpointerenter={() => ((pointed = true), (ship.hovered = entry.slug))}
    onpointerleave={() => ((pointed = false), (ship.hovered = null))}
    onclick={() => onselect(entry.slug)}
  >
    <T.SphereGeometry args={[spec.radius * 1.6 * reach, 12, 8]} />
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
