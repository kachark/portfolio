<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import { Group, MeshStandardMaterial, Vector3 } from 'three';
  import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
  import type { Snippet } from 'svelte';
  import { on } from 'svelte/events';
  import { ARM_BASE, PANEL_OPEN, PANEL_SIZE, SCREEN_SCALE } from './layout';

  let {
    open,
    children,
    onsettled
  }: { open: boolean; children?: Snippet; onsettled?: (open: boolean) => void } = $props();

  const [width, height] = PANEL_SIZE;
  const length = 1.03;
  const mountX = 0.26;
  const reach = 0.18;
  const stowed = ARM_BASE.clone().add(new Vector3(-0.46, 0.03, 0.6));
  const panel = new Group();
  const swivel = new Group();
  const upper = new Group();
  const lower = new Group();
  const wrist = new Vector3();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function ease(t: number) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function pose(t: number) {
    // Lift clear of the cradle before turning the display. The last few
    // degrees of wrist travel absorb the stop, then return to the hard point.
    const swing = ease(t / 0.94);
    const turn = ease((t - 0.14) / 0.74);
    const settle = ease((t - 0.88) / 0.12);
    panel.position.lerpVectors(stowed, PANEL_OPEN.position, swing);
    panel.position.y += 0.12 * Math.sin(Math.PI * swing);
    panel.rotation.y = 0.76 + (PANEL_OPEN.rotation.y - 0.76) * turn - 0.016 * (turn - settle);

    // Solve in the vertical plane through the shoulder and wrist. Equal
    // lengths put the elbow on the perpendicular bisector, always above.
    wrist
      .set(mountX, 0, -reach)
      .applyQuaternion(panel.quaternion)
      .add(panel.position)
      .sub(ARM_BASE);
    swivel.rotation.y = Math.atan2(wrist.z, -wrist.x);
    const pitch = Math.atan2(wrist.y, Math.hypot(wrist.x, wrist.z));
    const bend = Math.acos(Math.min(1, wrist.length() / (2 * length)));
    upper.rotation.z = -pitch - bend;
    lower.rotation.z = 2 * bend;
  }

  let progress = 0;
  let ready = $state(false);
  pose(0);
  useTask((dt) => {
    const goal = open ? 1 : 0;
    if (progress === goal) return;
    progress = reduced.matches
      ? goal
      : open
        ? Math.min(1, progress + dt / 0.9)
        : Math.max(0, progress - dt / 0.7);
    pose(progress);
    ready = progress === 1;
    if (progress === goal) onsettled?.(open);
  });

  // Keep Threlte from raycasting screen input against cabin objects.
  // on() runs delegated child handlers before stopping propagation.
  function isolateScreen(node: HTMLElement) {
    const events = [
      'pointerdown',
      'pointermove',
      'pointerup',
      'click',
      'dblclick',
      'contextmenu'
    ] as const;
    const cleanups = events.map((event) => on(node, event, (e) => e.stopPropagation()));
    return () => cleanups.forEach((cleanup) => cleanup());
  }

  function finish(color: string, metalness = 0.68, roughness = 0.36) {
    return new MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive: color,
      emissiveIntensity: 0.065
    });
  }
  const graphite = finish('#636f7e');
  const steel = finish('#a1acb7', 0.78, 0.28);
  const rubber = finish('#252936', 0.13, 0.68);
  const bronze = finish('#bc804a');
  const glass = finish('#0c141f', 0.38, 0.18);
  const beam = new RoundedBoxGeometry(length - 0.12, 0.125, 0.108, 2, 0.026);
  const shell = new RoundedBoxGeometry(width + 0.096, height + 0.096, 0.055, 3, 0.022);
  const bezel = new RoundedBoxGeometry(width + 0.081, height + 0.081, 0.019, 3, 0.009);
</script>

{#snippet disc(radius: number, depth: number, z: number, material: MeshStandardMaterial)}
  <T.Mesh position.z={z} rotation.x={Math.PI / 2} {material}>
    <T.CylinderGeometry args={[radius, radius, depth, 48]} />
  </T.Mesh>
{/snippet}

{#snippet motor()}
  {@render disc(0.107, 0.17, 0, graphite)}
  {#each [-1, 1] as side (side)}
    <T.Group rotation.y={side === 1 ? 0 : Math.PI}>
      {@render disc(0.099, 0.012, 0.089, steel)}
      {@render disc(0.094, 0.021, 0.105, rubber)}
      {@render disc(0.078, 0.012, 0.117, graphite)}
      {@render disc(0.049, 0.004, 0.124, bronze)}
      {@render disc(0.043, 0.006, 0.125, graphite)}
      {#each [0, 1, 2, 3, 4, 5] as i (i)}
        <T.Group rotation.z={(i * Math.PI) / 3}>
          <T.Mesh position={[0.064, 0, 0.124]} rotation.x={Math.PI / 2} material={steel}>
            <T.CylinderGeometry args={[0.006, 0.006, 0.004, 6]} />
          </T.Mesh>
        </T.Group>
      {/each}
    </T.Group>
  {/each}
{/snippet}

{#snippet link(offset: number)}
  <T.Group position.x={-length / 2} position.z={offset}>
    <T.Mesh geometry={beam} material={graphite} />
    {#each [-1, 1] as side (side)}
      <T.Mesh material={rubber} position.z={side * 0.054}>
        <T.BoxGeometry args={[0.57, 0.056, 0.003]} />
      </T.Mesh>
      <T.Mesh material={steel} position={[0, 0.023, side * 0.056]}>
        <T.BoxGeometry args={[0.55, 0.005, 0.002]} />
      </T.Mesh>
      <T.Mesh material={rubber} position={[0, -0.074, side * 0.016]} rotation.z={Math.PI / 2}>
        <T.CylinderGeometry args={[0.013, 0.013, length - 0.13, 12]} />
      </T.Mesh>
      <T.Mesh material={steel} position={[side * 0.31, -0.012, 0]}>
        <T.BoxGeometry args={[0.028, 0.16, 0.113]} />
      </T.Mesh>
      <T.Mesh material={bronze} position.x={side * 0.278}>
        <T.BoxGeometry args={[0.009, 0.127, 0.11]} />
      </T.Mesh>
    {/each}
  </T.Group>
{/snippet}

<T.Group position={ARM_BASE.toArray()}>
  <!-- Bridge from the inside lip of the window to the shoulder bearing. -->
  <T.Mesh position={[0.16, 0, -0.15]} material={graphite}>
    <T.BoxGeometry args={[0.49, 0.28, 0.2]} />
  </T.Mesh>
  <T.Mesh position={[0.19, 0, -0.05]} material={rubber}>
    <T.BoxGeometry args={[0.34, 0.21, 0.012]} />
  </T.Mesh>
  <T is={swivel}>
    {@render motor()}
    <T is={upper}>
      {@render link(-0.06)}
      <T.Group position.x={-length}>
        {@render motor()}
        <T is={lower}>
          {@render link(0.06)}
          <T.Group position.x={-length} scale={0.75}>
            {@render motor()}
          </T.Group>
        </T>
      </T.Group>
    </T>
  </T>
</T.Group>

<T is={panel}>
  <T.Group position.x={mountX}>
    {@render disc(0.06, reach - 0.07, -(reach + 0.07) / 2, steel)}
    {@render disc(0.128, 0.04, -0.085, graphite)}
  </T.Group>
  <T.Mesh geometry={shell} material={graphite} position.z={-0.041} />
  <T.Mesh geometry={bezel} material={rubber} position.z={-0.01} />
  <T.Mesh material={glass}>
    <T.PlaneGeometry args={[width, height]} />
  </T.Mesh>
  {#each [-1, 1] as side (side)}
    {#each [-1, 1] as end (end)}
      <T.Group position={[side * (width / 2 + 0.021), end * (height / 2 + 0.021), 0]}>
        {@render disc(0.008, 0.003, 0, steel)}
        {@render disc(0.004, 0.002, 0.001, rubber)}
      </T.Group>
    {/each}
  {/each}
  <T.Mesh position={[width / 2 - 0.026, -height / 2 - 0.02, 0]}>
    <T.BoxGeometry args={[0.033, 0.005, 0.003]} />
    <T.MeshBasicMaterial color="#82eadc" toneMapped={false} />
  </T.Mesh>
  {#if open && ready && children}
    <HTML transform scale={SCREEN_SCALE} position.z={0.001} pointerEvents="auto">
      <div {@attach isolateScreen}>{@render children()}</div>
    </HTML>
  {/if}
</T>
