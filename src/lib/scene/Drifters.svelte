<script lang="ts">
  // Schedules drifting objects: the first appears almost at once, then up to
  // MAX_ACTIVE at a time, cycling through every entry in shuffled order.
  import { useTask, useThrelte } from '@threlte/core';
  import { Vector3 } from 'three';
  import type { Entry } from '$lib/content/types';
  import Drifter, { type Path } from './Drifter.svelte';
  import { CAMERA_FOV, DRIFT_FAR, DRIFT_NEAR } from './layout';

  let { entries, onselect }: { entries: Entry[]; onselect: (slug: string) => void } = $props();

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
    if (queue.length === 0) queue = [...entries].sort(() => Math.random() - 0.5);
    const i = queue.findIndex((e) => !busy.has(e.slug));
    return i < 0 ? undefined : queue.splice(i, 1)[0];
  }

  /** A path that enters at one side of the view and leaves at the other. */
  function makePath(): Path {
    const z = between(DRIFT_FAR, DRIFT_NEAR);
    const aspect = size.current.width / Math.max(1, size.current.height);
    const halfH = Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180) * -z;
    const halfW = halfH * aspect;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const margin = 3;
    const from = new Vector3(-dir * (halfW + margin), between(-0.6, 0.7) * halfH, z);
    const to = new Vector3(dir * (halfW + margin), between(-0.6, 0.7) * halfH, z + between(-2, 2));
    const s = () => between(-0.25, 0.25);
    return { from, to, duration: between(26, 40), spin: new Vector3(s(), s(), s()) };
  }

  useTask((delta) => {
    timer -= delta;
    if (timer > 0 || active.length >= MAX_ACTIVE) return;
    const entry = nextEntry();
    if (entry) active.push({ id: nextId++, entry, path: makePath() });
    timer = between(GAP[0], GAP[1]);
  });

  const remove = (id: number) => (active = active.filter((a) => a.id !== id));
</script>

{#each active as a (a.id)}
  <Drifter entry={a.entry} path={a.path} ondone={() => remove(a.id)} {onselect} />
{/each}
