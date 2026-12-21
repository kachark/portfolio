<script lang="ts">
  // The robotic arm: a compact desk-mounted manipulator in the back right
  // corner, against the window frame. It swings a hologram projector out onto
  // the desk; above the projector stands the scan (`scan`). The reading panel
  // is page DOM docked beside it (see routes/+page.svelte).
  import { T, useTask } from '@threlte/core';
  import { onDestroy, type Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { AdditiveBlending, DoubleSide, Group, MeshStandardMaterial, Vector3 } from 'three';
  import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
  import { cabin } from '$lib/theme/tokens';
  import { glow } from '../grade/glow';
  import { ARM_BASE, ARM_STOWED, DESK_Y, PROJECTOR_OPEN, SCAN_RADIUS } from './layout';

  let {
    open,
    color,
    scan
  }: {
    open: boolean;
    /** The projected-data colour (the planet's data colour). */
    color: string;
    scan?: Snippet;
  } = $props();

  /** The linkage is modelled at full size and drawn at this scale. */
  const SIZE = 0.72;
  /** Each link's length, as modelled. */
  const LINK = 1.03;
  /** Seconds to swing out, and to fold away. */
  const OPEN_TIME = 0.9;
  const CLOSE_TIME = 0.7;
  /** Turn of the projector (rad about Y) while stowed. */
  const STOWED_TURN = 0.76;
  /** The projection cone's haze: faint, as it's added in linear light (Grade.svelte). */
  const CONE_OPACITY = 0.008;
  // Wrist mount on the projector's yoke: right of and behind the housing.
  const mountX = 0.2;
  const reach = 0.12;
  const panel = new Group();
  const swivel = new Group();
  const upper = new Group();
  const lower = new Group();
  const wrist = new Vector3();

  function ease(t: number) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function pose(t: number) {
    // Lift clear of the desk before turning the projector. The last few
    // degrees of wrist travel absorb the stop, then return to the hard point.
    const swing = ease(t / 0.94);
    const turn = ease((t - 0.14) / 0.74);
    const settle = ease((t - 0.88) / 0.12);
    panel.position.lerpVectors(ARM_STOWED, PROJECTOR_OPEN.position, swing);
    panel.position.y += 0.1 * Math.sin(Math.PI * swing);
    panel.rotation.y =
      STOWED_TURN + (PROJECTOR_OPEN.rotation.y - STOWED_TURN) * turn - 0.016 * (turn - settle);

    // Solve in the vertical plane through the shoulder and wrist. Equal
    // lengths put the elbow on the perpendicular bisector, always above.
    wrist
      .set(mountX, 0, -reach)
      .applyQuaternion(panel.quaternion)
      .add(panel.position)
      .sub(ARM_BASE);
    swivel.rotation.y = Math.atan2(wrist.z, -wrist.x);
    const pitch = Math.atan2(wrist.y, Math.hypot(wrist.x, wrist.z));
    const bend = Math.acos(Math.min(1, wrist.length() / (2 * LINK * SIZE)));
    upper.rotation.z = -pitch - bend;
    lower.rotation.z = 2 * bend;
  }

  let progress = $state(0);
  pose(0);
  // Runs only while the arm is travelling.
  useTask(
    (dt) => {
      const goal = open ? 1 : 0;
      progress = prefersReducedMotion.current
        ? goal
        : open
          ? Math.min(1, progress + dt / OPEN_TIME)
          : Math.max(0, progress - dt / CLOSE_TIME);
      pose(progress);
    },
    { running: () => progress !== (open ? 1 : 0) }
  );

  // Warm machined finishes (DL-06): gunmetal links, umber gaskets, brass trim.
  // Low metalness keeps the cold sky out of the reflections, so they stay warm.
  function finish(color: string, metalness: number, roughness: number) {
    return new MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive: color,
      emissiveIntensity: 0.14
    });
  }
  const gunmetal = finish(cabin.gunmetal, 0.2, 0.5);
  const steel = finish(cabin.ash, 0.5, 0.34);
  const rubber = finish(cabin.umber, 0.05, 0.72);
  const brass = finish(cabin.brass, 0.55, 0.36);
  const beam = new RoundedBoxGeometry(LINK - 0.12, 0.125, 0.108, 2, 0.026);
  onDestroy(() => {
    for (const material of [gunmetal, steel, rubber, brass]) material.dispose();
    beam.dispose();
  });
  const yoke = Math.hypot(mountX, reach);
  /** Height of the pedestal from the desk top up to the shoulder axis. */
  const pedestal = ARM_BASE.y - DESK_Y;
  // The scan powers up as the arm arrives.
  const power = $derived(Math.max(0, (progress - 0.75) / 0.25));
</script>

{#snippet disc(radius: number, depth: number, z: number, material: MeshStandardMaterial)}
  <T.Mesh position.z={z} rotation.x={Math.PI / 2} {material}>
    <T.CylinderGeometry args={[radius, radius, depth, 48]} />
  </T.Mesh>
{/snippet}

{#snippet motor()}
  {@render disc(0.107, 0.17, 0, brass)}
  {#each [-1, 1] as side (side)}
    <T.Group rotation.y={side === 1 ? 0 : Math.PI}>
      {@render disc(0.099, 0.012, 0.089, gunmetal)}
      {@render disc(0.094, 0.021, 0.105, rubber)}
      {@render disc(0.078, 0.012, 0.117, gunmetal)}
      {@render disc(0.049, 0.004, 0.124, brass)}
      {@render disc(0.043, 0.006, 0.125, gunmetal)}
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
  <T.Group position.x={-LINK / 2} position.z={offset}>
    <T.Mesh geometry={beam} material={gunmetal} />
    {#each [-1, 1] as side (side)}
      <T.Mesh material={rubber} position.z={side * 0.054}>
        <T.BoxGeometry args={[0.57, 0.056, 0.003]} />
      </T.Mesh>
      <T.Mesh material={steel} position={[0, 0.023, side * 0.056]}>
        <T.BoxGeometry args={[0.55, 0.005, 0.002]} />
      </T.Mesh>
      <T.Mesh material={rubber} position={[0, -0.074, side * 0.016]} rotation.z={Math.PI / 2}>
        <T.CylinderGeometry args={[0.013, 0.013, LINK - 0.13, 12]} />
      </T.Mesh>
      <T.Mesh material={steel} position={[side * 0.31, -0.012, 0]}>
        <T.BoxGeometry args={[0.028, 0.16, 0.113]} />
      </T.Mesh>
      <T.Mesh material={brass} position.x={side * 0.278}>
        <T.BoxGeometry args={[0.009, 0.127, 0.11]} />
      </T.Mesh>
    {/each}
  </T.Group>
{/snippet}

<!-- Pedestal: a flanged column bolted to the desk, up to the shoulder. -->
<T.Group position={[ARM_BASE.x, DESK_Y, ARM_BASE.z]}>
  <T.Mesh position.y={0.012} material={gunmetal}>
    <T.CylinderGeometry args={[0.11, 0.12, 0.024, 40]} />
  </T.Mesh>
  {#each [0, 1, 2, 3, 4, 5] as i (i)}
    <T.Mesh
      position={[Math.cos((i * Math.PI) / 3) * 0.095, 0.026, Math.sin((i * Math.PI) / 3) * 0.095]}
      material={brass}
    >
      <T.CylinderGeometry args={[0.008, 0.008, 0.006, 8]} />
    </T.Mesh>
  {/each}
  <T.Mesh position.y={pedestal / 2} material={gunmetal}>
    <T.CylinderGeometry args={[0.05, 0.065, pedestal, 32]} />
  </T.Mesh>
  <T.Mesh position.y={pedestal * 0.62} material={brass}>
    <T.CylinderGeometry args={[0.058, 0.058, 0.012, 32]} />
  </T.Mesh>
</T.Group>

<T.Group position={ARM_BASE.toArray()} scale={SIZE}>
  <T is={swivel}>
    {@render motor()}
    <T is={upper}>
      {@render link(-0.06)}
      <T.Group position.x={-LINK}>
        {@render motor()}
        <T is={lower}>
          {@render link(0.06)}
          <T.Group position.x={-LINK} scale={0.75}>
            {@render motor()}
          </T.Group>
        </T>
      </T.Group>
    </T>
  </T>
</T.Group>

<T is={panel}>
  <!-- Wrist bearing and the yoke out to the projector housing. -->
  <T.Group position.x={mountX}>
    {@render disc(0.06, reach - 0.04, -(reach + 0.04) / 2, steel)}
    {@render disc(0.065, 0.03, -reach + 0.01, gunmetal)}
  </T.Group>
  <T.Mesh
    position={[mountX / 2, -0.012, -reach / 2]}
    rotation.y={Math.atan2(reach, mountX)}
    material={gunmetal}
  >
    <T.BoxGeometry args={[yoke, 0.034, 0.05]} />
  </T.Mesh>

  <!-- Projector housing: a squat drum with a lens facing up. -->
  <T.Mesh material={gunmetal}>
    <T.CylinderGeometry args={[0.078, 0.09, 0.055, 48]} />
  </T.Mesh>
  <T.Mesh position.y={0.03} material={steel}>
    <T.CylinderGeometry args={[0.074, 0.078, 0.008, 48]} />
  </T.Mesh>
  <T.Mesh position.y={0.034} material={rubber}>
    <T.CylinderGeometry args={[0.05, 0.05, 0.006, 40]} />
  </T.Mesh>
  {#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
    <T.Mesh
      position={[Math.cos((i * Math.PI) / 4) * 0.084, 0, Math.sin((i * Math.PI) / 4) * 0.084]}
      material={steel}
    >
      <T.CylinderGeometry args={[0.006, 0.006, 0.058, 6]} />
    </T.Mesh>
  {/each}
  <T.Mesh position.y={0.038} rotation.x={-Math.PI / 2} oncreate={glow}>
    <T.CircleGeometry args={[0.036, 40]} />
    <T.MeshBasicMaterial {color} toneMapped={false} transparent opacity={0.25 + 0.75 * power} />
  </T.Mesh>

  {#if open && power > 0}
    <!-- Projection cone from the lens up to the scan. -->
    <T.Mesh position.y={0.04 + SCAN_RADIUS * 0.45} oncreate={glow}>
      <T.CylinderGeometry args={[SCAN_RADIUS * 0.9, 0.034, SCAN_RADIUS * 0.9, 48, 1, true]} />
      <T.MeshBasicMaterial
        {color}
        transparent
        opacity={CONE_OPACITY * power}
        blending={AdditiveBlending}
        depthWrite={false}
        side={DoubleSide}
        toneMapped={false}
      />
    </T.Mesh>
    <T.Group position.y={0.1 + SCAN_RADIUS} scale={0.6 + 0.4 * power}>
      {@render scan?.()}
    </T.Group>
  {/if}
</T>
