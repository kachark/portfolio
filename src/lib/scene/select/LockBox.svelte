<script lang="ts">
  // Target lock: orange corner brackets around the real object outside, fitted
  // each frame to its projected bounds, with a mono designation and live range.
  // They blink twice on lock, then hold (instant under reduced motion).
  import { useTask, useThrelte } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import { Box3, InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from 'three';
  import { cabin } from '$lib/theme/tokens';
  import { selection } from './selection.svelte';

  let {
    root,
    body,
    radius,
    label
  }: {
    /** The object's moving root (its origin is the box anchor). */
    root: Object3D;
    /** The rendered model inside it, measured for a tight fit. */
    body: Object3D;
    radius: number;
    label: string;
  } = $props();

  const { camera, size } = useThrelte();
  const PAD = 10; // px between the model and the brackets
  const MIN = 44; // px, smallest box

  // Model bounds in the root's frame. Rigid models are measured once at lock;
  // instanced fleets (the swarm's craft) move inside the root, so they are
  // re-measured every frame (InstancedMesh bounds cover all instances).
  const local = new Box3();
  const toRoot = new Matrix4();
  const part = new Matrix4();
  const bounds = new Box3();
  const origin = new Vector3();
  const fallbackSize = new Vector3();
  /** Measure the model; true if it holds instanced parts (bounds that move). */
  function measure(): boolean {
    let instanced = false;
    local.makeEmpty();
    root.updateWorldMatrix(true, true);
    toRoot.copy(root.matrixWorld).invert();
    body.traverse((o) => {
      if (!(o instanceof Mesh) || !o.visible) return;
      let box: Box3 | null;
      if (o instanceof InstancedMesh) {
        instanced = true;
        o.computeBoundingBox();
        box = o.boundingBox;
      } else {
        o.geometry.computeBoundingBox();
        box = o.geometry.boundingBox;
      }
      if (!box || box.isEmpty()) return;
      local.union(bounds.copy(box).applyMatrix4(part.multiplyMatrices(toRoot, o.matrixWorld)));
    });
    if (local.isEmpty()) local.setFromCenterAndSize(origin, fallbackSize.setScalar(radius * 1.4));
    return instanced;
  }
  const fleet = measure();

  const corner = new Vector3();
  const centre = new Vector3();
  let box = $state({ x: 0, y: 0, w: 0, h: 0, shown: false });
  let range = $state(0);
  $effect(() => () => (selection.range = null));

  useTask(() => {
    if (fleet) measure();
    const cam = camera.current;
    const { width, height } = size.current;
    root.getWorldPosition(centre);
    // Ranges in tenths, so the readout only updates when its digits change.
    const tenths = Math.round(centre.distanceTo(cam.position) * 10) / 10;
    if (tenths !== range) range = selection.range = tenths;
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
        .applyMatrix4(root.matrixWorld)
        .project(cam);
      x0 = Math.min(x0, corner.x);
      x1 = Math.max(x1, corner.x);
      y0 = Math.min(y0, corner.y);
      y1 = Math.max(y1, corner.y);
    }
    // NDC → px relative to the projected origin (where <HTML> puts its div).
    const px = (v: number) => (v * width) / 2;
    const py = (v: number) => (-v * height) / 2;
    let x = px(x0 - centre.x) - PAD;
    let w = px(x1 - x0) + 2 * PAD;
    let y = py(y1 - centre.y) - PAD;
    let h = py(y0 - y1) + 2 * PAD;
    if (w < MIN) {
      x -= (MIN - w) / 2;
      w = MIN;
    }
    if (h < MIN) {
      y -= (MIN - h) / 2;
      h = MIN;
    }
    const shown = centre.z < 1 && Math.abs(centre.x) < 1.1 && Math.abs(centre.y) < 1.1;
    const r = (v: number) => Math.round(v);
    if (r(x) !== box.x || r(y) !== box.y || r(w) !== box.w || r(h) !== box.h || shown !== box.shown)
      box = { x: r(x), y: r(y), w: r(w), h: r(h), shown };
  });
</script>

<HTML pointerEvents="none" zIndexRange={[5, 0]}>
  <div
    class={['lock', { shown: box.shown }]}
    style:--c={cabin.signal}
    style:left="{box.x}px"
    style:top="{box.y}px"
    style:width="{box.w}px"
    style:height="{box.h}px"
    aria-hidden="true"
  >
    <i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i>
    <p>{label} · RNG {range.toFixed(1)} KM</p>
  </div>
</HTML>

<style>
  .lock {
    --arm: clamp(10px, 24%, 22px);
    --stroke: 2.5px;
    position: absolute;
    visibility: hidden;
    animation: lock 0.62s steps(1, end) both;
  }
  .lock.shown {
    visibility: visible;
  }
  i {
    position: absolute;
    width: var(--arm);
    height: var(--arm);
    border: 0 solid var(--c);
    /* A dark keyline under the glow keeps the brackets legible on the lit limb. */
    filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.9))
      drop-shadow(0 0 4px color-mix(in oklab, var(--c) 55%, transparent));
  }
  .tl {
    left: 0;
    top: 0;
    border-width: var(--stroke) 0 0 var(--stroke);
  }
  .tr {
    right: 0;
    top: 0;
    border-width: var(--stroke) var(--stroke) 0 0;
  }
  .bl {
    left: 0;
    bottom: 0;
    border-width: 0 0 var(--stroke) var(--stroke);
  }
  .br {
    right: 0;
    bottom: 0;
    border-width: 0 var(--stroke) var(--stroke) 0;
  }
  p {
    position: absolute;
    bottom: calc(100% + 8px);
    left: 0;
    margin: 0;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1;
    letter-spacing: 0.1em;
    padding: 0.3rem 0.5rem;
    color: var(--c);
    background: rgb(0 0 0 / 0.78);
    border-left: var(--stroke) solid var(--c);
    font-variant-numeric: tabular-nums;
    -webkit-font-smoothing: subpixel-antialiased;
  }
  /* Two blinks, then hold. */
  @keyframes lock {
    0% {
      opacity: 1;
    }
    20% {
      opacity: 0;
    }
    40% {
      opacity: 1;
    }
    60% {
      opacity: 0;
    }
    80% {
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .lock {
      animation: none;
    }
  }
</style>
