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
     * Station: the fraction of the route where a selected object that has not
     * yet passed it comes to a stop in clear view and waits (a hailed object,
     * or the swarm on its orbit). Past it, a selected object pauses in place.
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
  import { HTML, useCursor, type IntersectionEvent } from '@threlte/extras';
  import { prefersReducedMotion } from 'svelte/motion';
  import { Group, Mesh, Quaternion, Vector3 as V3 } from 'three';
  import type { DriftingEntry } from '$lib/content/types';
  import { ship } from './hover.svelte';
  import { objects } from './objects/registry';
  import LockBox from './select/LockBox.svelte';
  import { designation, selection } from './select/selection.svelte';
  import { SwarmOrbit } from './objects/swarm/orbit';
  import OrbitLine from './objects/swarm/OrbitLine.svelte';

  let {
    orbitColor,
    entry,
    path,
    ondone,
    onselect,
    onhail
  }: {
    /** Colour of the swarm's orbit line (the planet's data colour). */
    orbitColor: string;
    entry: DriftingEntry;
    path: Path;
    ondone: () => void;
    onselect: (slug: string) => void;
    /** Selected while out of view: ask to be flown in. */
    onhail?: () => void;
  } = $props();

  const spec = $derived(objects[entry.object]);
  const group = new Group();
  const body = new Group();
  /** Invisible hit target, a unit sphere scaled each frame (see HIT_PAD). */
  const hit = new Mesh();
  const { camera } = useThrelte();
  let progress = 0;
  let pointed = $state(false);
  const selected = $derived(selection.slug === entry.slug);
  // The lock holds once the object is in view: at once if it already was when
  // selected, otherwise when it reaches its station.
  let acquired = $state(false);
  const locked = $derived(selected && acquired);
  // Hovered here, or its row in the hologram manifest.
  const hovered = $derived(!selected && (pointed || ship.hovered === entry.slug));
  let wasSelected = false;
  /** |NDC| beyond which an object counts as out of view. */
  const VIEW_EDGE = 0.9;
  /** How quickly (1/s) a selected object closes on its station. */
  const STATION_RATE = 1.4;
  const ndc = new V3();
  let speed = 1;
  /** Hit target radius over the object's own: moving things are hard to click. */
  const HIT_PAD = 1.6;
  /** Depth over which the hit target keeps a constant on-screen size. */
  const HIT_FAR = 12;
  /** Under reduced motion, objects cross the window at this fraction of their speed. */
  const CALM_PACE = 0.4;
  const cursor = useCursor();

  const FORWARD = new V3(1, 0, 0);
  const tangent = new V3();
  const ahead = new V3();
  const heading = new Quaternion();
  const bank = new Quaternion();

  useTask((delta) => {
    if (selected !== wasSelected) {
      ndc.copy(group.position).project(camera.current);
      const inView = ndc.z < 1 && Math.abs(ndc.x) < VIEW_EDGE && Math.abs(ndc.y) < VIEW_EDGE;
      acquired = selected && inView;
      // Out of view with nowhere to stop in view: ask to be flown in.
      if (selected && !inView && (path.stop === undefined || progress >= path.stop)) onhail?.();
      wasSelected = selected;
    }

    const pace = prefersReducedMotion.current ? CALM_PACE : 1;
    const stopping = selected && path.stop !== undefined && progress < path.stop;
    if (stopping) {
      // Come about quickly and ease to a stop at the station point.
      const left = path.stop! - progress;
      progress += Math.min(left, left * (1 - Math.exp(-delta * STATION_RATE)) + delta * 0.002);
      speed = 0;
      if (path.stop! - progress < 0.002) acquired = true;
    } else {
      speed += ((selected ? 0 : hovered ? 0.15 : 1) - speed) * Math.min(1, delta * 3);
      progress = Math.min(1, progress + (delta * speed * pace) / path.duration);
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
      const tumble = (spec.spin ?? 1) * delta * pace * (stopping ? 0.4 : speed);
      group.rotation.x += path.spin.x * tumble;
      group.rotation.y += path.spin.y * tumble;
      group.rotation.z += path.spin.z * tumble;
    }

    const scale =
      path.curve instanceof SwarmOrbit ? path.curve.scaleAt(group.position.z) : (path.scale ?? 1);
    group.scale.setScalar(scale);
    // Grow the target with distance so far-off flyers stay clickable.
    const reach = Math.max(1, -group.position.z / HIT_FAR) / scale;
    hit.scale.setScalar(spec.radius * HIT_PAD * reach);
    if (progress >= 1 && !selected) ondone();
  });

  function enter() {
    pointed = true;
    ship.hovered = entry.slug;
    cursor.onPointerEnter();
  }
  function leave() {
    pointed = false;
    // Another object or a manifest row may own the hover by now.
    if (ship.hovered === entry.slug) ship.hovered = null;
    cursor.onPointerLeave();
  }
</script>

{#if path.curve instanceof SwarmOrbit}
  {#key path.curve}
    <OrbitLine orbit={path.curve} position={group.position} color={orbitColor} />
  {/key}
{/if}
<T is={group}>
  <T is={body}><spec.component /></T>
  <T
    is={hit}
    onpointerenter={enter}
    onpointerleave={leave}
    onclick={(e: IntersectionEvent<MouseEvent>) => (e.stopPropagation(), onselect(entry.slug))}
  >
    <T.SphereGeometry args={[1, 12, 8]} />
    <T.MeshBasicMaterial visible={false} />
  </T>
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
