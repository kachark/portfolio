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
    /**
     * A hailed object (called up from the manifest): the fraction of the route
     * where it comes to a stop in view and waits while selected.
     */
    stop?: number;
  }
</script>

<script lang="ts">
  // Moves one object along its path: drifting objects tumble slowly, flying
  // ones keep their nose along the direction of travel and bank into turns.
  // Hover slows it and shows its label; click selects it. Selected, it
  // station-keeps (drift or flight pauses) inside a target lock.
  import { T, useTask, useThrelte } from '@threlte/core';
  import { HTML, type IntersectionEvent } from '@threlte/extras';
  import { Group, Quaternion, Vector3 as V3 } from 'three';
  import type { Entry, ObjectId } from '$lib/content/types';
  import { ship } from './hover.svelte';
  import { objects } from './objects/registry';
  import LockBox from './select/LockBox.svelte';
  import { designation, selection } from './select/selection.svelte';

  let {
    entry,
    path,
    ondone,
    onselect,
    onhail
  }: {
    entry: Entry;
    path: Path;
    ondone: () => void;
    onselect: (slug: string) => void;
    /** Selected while out of view: ask to be flown in. */
    onhail?: () => void;
  } = $props();

  const spec = $derived(objects[entry.object as ObjectId]);
  const group = new Group();
  const body = new Group();
  const { camera } = useThrelte();
  let progress = 0;
  let pointed = $state(false);
  const selected = $derived(selection.slug === entry.slug);
  // A hailed object locks once it has come to its stop.
  let arrived = $state(false);
  const locked = $derived(selected && (path.stop === undefined || arrived));
  // Hovered here, or its row in the hologram manifest.
  const hovered = $derived(!selected && (pointed || ship.hovered === entry.slug));
  let wasSelected = false;
  const ndc = new V3();
  let speed = 1;
  // Hit target grows with distance so far-off flyers stay clickable.
  let reach = $state(1);

  const FORWARD = new V3(1, 0, 0);
  const tangent = new V3();
  const ahead = new V3();
  const heading = new Quaternion();
  const bank = new Quaternion();
  $effect(() => void group.scale.setScalar(path.scale ?? 1));

  useTask((delta) => {
    if (selected && !wasSelected && path.stop === undefined) {
      ndc.copy(group.position).project(camera.current);
      if (ndc.z > 1 || Math.abs(ndc.x) > 0.9 || Math.abs(ndc.y) > 0.9) onhail?.();
    }
    wasSelected = selected;

    const stopping = selected && path.stop !== undefined && progress < path.stop;
    if (stopping) {
      // Hailed: fly in quickly and ease to a stop at the station point.
      const left = path.stop! - progress;
      progress += Math.min(left, left * (1 - Math.exp(-delta * 1.4)) + delta * 0.002);
      speed = 0;
      if (path.stop! - progress < 0.002) arrived = true;
    } else {
      speed += ((selected ? 0 : hovered ? 0.15 : 1) - speed) * Math.min(1, delta * 3);
      progress = Math.min(1, progress + (delta * speed) / path.duration);
    }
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
      const tumble = (spec.spin ?? 1) * delta * (stopping ? 0.4 : speed);
      group.rotation.x += path.spin.x * tumble;
      group.rotation.y += path.spin.y * tumble;
      group.rotation.z += path.spin.z * tumble;
    }

    reach = Math.max(1, -group.position.z / 12) / (path.scale ?? 1);
    if (progress >= 1 && !selected) ondone();
  });

  $effect(() => {
    document.body.style.cursor = pointed ? 'pointer' : '';
    return () => (document.body.style.cursor = '');
  });
</script>

<T is={group}>
  <T is={body}><spec.component /></T>
  <!-- Generous invisible hit target: moving things are hard to click. -->
  <T.Mesh
    onpointerenter={() => ((pointed = true), (ship.hovered = entry.slug))}
    onpointerleave={() => ((pointed = false), (ship.hovered = null))}
    onclick={(e: IntersectionEvent<MouseEvent>) => (e.stopPropagation(), onselect(entry.slug))}
  >
    <T.SphereGeometry args={[spec.radius * 1.6 * reach, 12, 8]} />
    <T.MeshBasicMaterial visible={false} />
  </T.Mesh>
  {#if locked}
    <LockBox
      root={group}
      {body}
      radius={spec.radius}
      label={designation(entry.order, entry.object)}
    />
  {/if}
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
