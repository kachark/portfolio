<script lang="ts">
  // Schedules drifting objects: the first appears almost at once, then up to
  // MAX_ACTIVE at a time, cycling through every entry in shuffled order.
  import { useTask, useThrelte } from '@threlte/core';
  import { CubicBezierCurve3, LineCurve3, Vector3 } from 'three';
  import type { Entry, ObjectId } from '$lib/content/types';
  import Drifter, { type Path } from './Drifter.svelte';
  import { DRIFT_FAR, DRIFT_NEAR, fovForAspect } from './layout';
  import { objects } from './objects/registry';

  import { swarmPath, type Limb } from './objects/swarm/orbit';
  import type { PlanetKind } from './planet/params';
  import { dataColor } from '$lib/theme/tokens';

  let {
    entries,
    onselect,
    kind
  }: { kind: PlanetKind; entries: Entry[]; onselect: (slug: string) => void } = $props();

  const MAX_ACTIVE = 3;
  const FIRST_DELAY = 1.2;
  const GAP = [5, 11]; // seconds between spawns

  const { size } = useThrelte();

  type Active = { id: number; entry: Entry; path: Path };
  let active = $state<Active[]>([]);
  let queue: Entry[] = [];
  let nextId = 0;
  let timer = FIRST_DELAY;

  const between = (a: number, b: number) => a + Math.random() * (b - a);

  function nextEntry(): Entry | undefined {
    const busy = new Set(active.map((a) => a.entry.slug));
    if (queue.length === 0)
      queue = entries.filter((e) => e.object in objects).sort(() => Math.random() - 0.5);
    const i = queue.findIndex((e) => !busy.has(e.slug));
    return i < 0 ? undefined : queue.splice(i, 1)[0];
  }

  const aspect = () => size.current.width / Math.max(1, size.current.height);
  const halfHeightAt = (z: number) => Math.tan(((fovForAspect(aspect()) / 2) * Math.PI) / 180) * -z;
  const spinRates = () =>
    new Vector3(between(-0.25, 0.25), between(-0.25, 0.25), between(-0.25, 0.25));

  /** A drift: enters at one side of the view and leaves at the other, tumbling. */
  function driftPath(band: [number, number] = [DRIFT_NEAR, DRIFT_FAR]): Path {
    const z = between(band[1], band[0]);
    const halfH = halfHeightAt(z);
    const halfW = halfH * aspect();
    const dir = Math.random() < 0.5 ? 1 : -1;
    const margin = 3;
    const from = new Vector3(-dir * (halfW + margin), between(-0.6, 0.7) * halfH, z);
    const to = new Vector3(dir * (halfW + margin), between(-0.6, 0.7) * halfH, z + between(-2, 2));
    return { curve: new LineCurve3(from, to), duration: between(26, 40), spin: spinRates() };
  }

  /**
   * A flight: a purposeful route relative to the planet. The camera is at the
   * origin looking down -Z; the planet's limb sits low in the view.
   */
  function flightPath(): Path {
    const side = Math.random() < 0.5 ? 1 : -1;
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const routes: (() => Path)[] = [
      // Outbound: from behind the viewer, past the window, away toward the planet's horizon.
      () => ({
        curve: new CubicBezierCurve3(
          v(side * 5, -2, 6),
          v(side * 3, -1.5, -8),
          v(side * between(-4, 8), between(-4, 2), -50),
          v(side * between(-10, 14), between(-4, -1), -150)
        ),
        duration: between(16, 22),
        spin: new Vector3(),
        orient: true
      }),
      // Ascent: rises from beyond the planet's limb and passes the window outbound.
      () => ({
        curve: new CubicBezierCurve3(
          v(side * between(-6, 12), -6, -150),
          v(side * 6, between(-2, 2), -60),
          v(side * 7, between(1, 3), -14),
          v(side * 9, 3, 6)
        ),
        duration: between(18, 24),
        spin: new Vector3(),
        orient: true
      }),
      // Crossing: a long pass far beyond the planet, partly eclipsed by it.
      () => {
        const z = between(-130, -110);
        const w = halfHeightAt(z) * aspect() + 10;
        return {
          curve: new LineCurve3(v(-side * w, between(-6, 4), z), v(side * w, between(-10, 6), z)),
          duration: between(30, 38),
          spin: new Vector3(),
          orient: true,
          scale: 3
        };
      }
    ];
    return routes[Math.floor(Math.random() * routes.length)]();
  }

  let lastLimb: Limb | undefined;

  function nextOrbit() {
    const path = swarmPath(Math.random, lastLimb);
    lastLimb = path.curve.limb;
    return path;
  }

  const specOf = (entry: Entry) => objects[entry.object as ObjectId];
  const makePath = (entry: Entry) =>
    entry.object === 'swarm'
      ? nextOrbit()
      : specOf(entry).motion === 'flight'
        ? flightPath()
        : driftPath(specOf(entry).depth);

  useTask((delta) => {
    timer -= delta;
    if (timer > 0 || active.length >= MAX_ACTIVE) return;
    const entry = nextEntry();
    if (entry) active.push({ id: nextId++, entry, path: makePath(entry) });
    timer = between(GAP[0], GAP[1]);
  });

  const remove = (id: number) => (active = active.filter((a) => a.id !== id));
</script>

{#each active as a (a.id)}
  <Drifter
    orbitColor={dataColor[kind]}
    entry={a.entry}
    path={a.path}
    ondone={() => remove(a.id)}
    {onselect}
  />
{/each}
