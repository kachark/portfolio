<script lang="ts">
  // The swarm's scan: not the fleet itself (that lives outside and answers the
  // tactical plot in the reading panel) but its emblem, a tilted orbit ring
  // with the craft spaced along it, large and small. Unit radius; Scan.svelte
  // re-skins it as a hologram.
  import { T } from '@threlte/core';
  import { COUNT } from '../objects/swarm/scenario';

  /** Every third craft is a larger carrier class. */
  const pips = Array.from({ length: COUNT }, (_, i) => {
    const a = (i / COUNT) * Math.PI * 2;
    return { x: Math.cos(a), z: Math.sin(a), r: i % 3 === 0 ? 0.11 : 0.07 };
  });
</script>

<!-- Tipped well toward the viewer so the ring reads as a ring while it turns. -->
<T.Group rotation.x={1.05} rotation.z={-0.2}>
  <T.Mesh rotation.x={Math.PI / 2}>
    <T.TorusGeometry args={[1, 0.012, 6, 96]} />
    <T.MeshBasicMaterial />
  </T.Mesh>
  {#each pips as p, i (i)}
    <T.Mesh position={[p.x, 0, p.z]}>
      <T.OctahedronGeometry args={[p.r, 0]} />
      <T.MeshBasicMaterial />
    </T.Mesh>
  {/each}
</T.Group>
