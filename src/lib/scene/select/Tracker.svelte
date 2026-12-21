<script lang="ts">
  // Projects the acquired and locked targets to the screen each frame (see
  // track.svelte.ts): their padded box, centre, range, and whether they are
  // behind the viewer. Also notes the first target outside that comes well
  // into view, for the first-visit hint. Draws nothing.
  import { useTask, useThrelte } from '@threlte/core';
  import { Box3, InstancedMesh, Matrix4, Mesh, Vector3, type Camera } from 'three';
  import { selection } from './selection.svelte';
  import { ndcToPx, padBox } from './screen';
  import { fixes, outside, trackable, type Fix, type Trackable } from './track.svelte';

  const { camera, size } = useThrelte();

  /** px between the model and the brackets. */
  const PAD = 10;
  /** px, the smallest box. */
  const MIN = 44;
  /**
   * Where a target counts as well in view, for the first-visit hint: the
   * clear middle of the window (NDC), between the manifest on the left and
   * the badge and arm on the right, so the hint's tag covers neither.
   */
  const SIGHT = { x: 0.4, y: 0.55 };

  // Model bounds in each target's root frame. Rigid models are measured once;
  // instanced fleets (the swarm's craft) move inside the root, so they are
  // re-measured every frame (InstancedMesh bounds cover all instances).
  type Bounds = { local: Box3; instanced: boolean };
  const bounds = new WeakMap<Trackable, Bounds>();
  const toRoot = new Matrix4();
  const part = new Matrix4();
  const box = new Box3();
  const ORIGIN = new Vector3();
  const fallback = new Vector3();

  function measure(t: Trackable, into: Bounds) {
    into.local.makeEmpty();
    into.instanced = false;
    t.root.updateWorldMatrix(true, true);
    toRoot.copy(t.root.matrixWorld).invert();
    t.body.traverse((o) => {
      if (!(o instanceof Mesh) || !o.visible) return;
      let b: Box3 | null;
      if (o instanceof InstancedMesh) {
        into.instanced = true;
        o.computeBoundingBox();
        b = o.boundingBox;
      } else {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        b = o.geometry.boundingBox;
      }
      if (!b || b.isEmpty()) return;
      into.local.union(box.copy(b).applyMatrix4(part.multiplyMatrices(toRoot, o.matrixWorld)));
    });
    if (into.local.isEmpty())
      into.local.setFromCenterAndSize(ORIGIN, fallback.setScalar(t.radius * 1.4));
  }

  function boundsOf(t: Trackable): Bounds {
    let b = bounds.get(t);
    if (!b) {
      b = { local: new Box3(), instanced: false };
      measure(t, b);
      bounds.set(t, b);
    } else if (b.instanced) measure(t, b);
    return b;
  }

  const centre = new Vector3();
  const corner = new Vector3();

  function fixFor(slug: string, prev: Fix | null, cam: Camera, width: number, height: number) {
    const t = trackable(slug);
    if (!t) {
      // Gone (passed by, or not outside yet): keep where it was last seen.
      const last = prev?.slug === slug ? prev : null;
      return last && !last.present
        ? last
        : {
            slug,
            present: false,
            aboard: false,
            centre: last?.centre ?? null,
            behind: last?.behind ?? false,
            box: last?.box ?? { x: 0, y: 0, w: 0, h: 0 },
            range: last?.range ?? 0
          };
    }
    const { local } = boundsOf(t);
    t.root.getWorldPosition(centre);
    // Ranges in tenths, so the readout only changes when its digits do.
    const range = Math.round(centre.distanceTo(cam.position) * 10) / 10;
    centre.project(cam);
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (let k = 0; k < 8; k++) {
      corner
        .set(
          k & 1 ? local.max.x : local.min.x,
          k & 2 ? local.max.y : local.min.y,
          k & 4 ? local.max.z : local.min.z
        )
        .applyMatrix4(t.root.matrixWorld)
        .project(cam);
      x0 = Math.min(x0, corner.x);
      x1 = Math.max(x1, corner.x);
      y0 = Math.min(y0, corner.y);
      y1 = Math.max(y1, corner.y);
    }
    const tl = ndcToPx(x0, y1, width, height);
    const br = ndcToPx(x1, y0, width, height);
    const padded = padBox({ x: tl.x, y: tl.y, w: br.x - tl.x, h: br.y - tl.y }, PAD, MIN);
    const c = ndcToPx(centre.x, centre.y, width, height);
    const next: Fix = {
      slug,
      present: true,
      aboard: !!t.aboard,
      centre: { x: Math.round(c.x), y: Math.round(c.y) },
      behind: centre.z > 1,
      box: {
        x: Math.round(padded.x),
        y: Math.round(padded.y),
        w: Math.round(padded.w),
        h: Math.round(padded.h)
      },
      range
    };
    // Only hand the page a new fix when something it shows has changed.
    return prev && same(prev, next) ? prev : next;
  }

  const same = (a: Fix, b: Fix) =>
    a.slug === b.slug &&
    a.present === b.present &&
    a.behind === b.behind &&
    a.range === b.range &&
    a.centre?.x === b.centre?.x &&
    a.centre?.y === b.centre?.y &&
    a.box.x === b.box.x &&
    a.box.y === b.box.y &&
    a.box.w === b.box.w &&
    a.box.h === b.box.h;

  function sight(cam: Camera) {
    for (const { slug, target } of outside()) {
      target.root.getWorldPosition(centre).project(cam);
      if (centre.z < 1 && Math.abs(centre.x) < SIGHT.x && Math.abs(centre.y) < SIGHT.y) {
        fixes.sighted = slug;
        return;
      }
    }
  }

  useTask(() => {
    const cam = camera.current;
    const { width, height } = size.current;
    const { acquired, locked } = selection;
    const nextLocked = locked ? fixFor(locked, fixes.locked, cam, width, height) : null;
    if (nextLocked !== fixes.locked) fixes.locked = nextLocked;
    // The same target acquired and locked is drawn once, as the lock.
    const nextAcquired =
      acquired && acquired !== locked ? fixFor(acquired, fixes.acquired, cam, width, height) : null;
    if (nextAcquired !== fixes.acquired) fixes.acquired = nextAcquired;
    if (!fixes.sighted) sight(cam);
  });
</script>
