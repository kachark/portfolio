<script lang="ts">
  // Placeholder planet. To be replaced by the procedural planet shader.
  import { T } from '@threlte/core';
  import { PLANET_POSITION, PLANET_RADIUS } from '../layout';
  import type { PlanetParams } from './params';

  let { params }: { params: PlanetParams } = $props();
</script>

<T.Mesh position={PLANET_POSITION.toArray()}>
  <T.SphereGeometry args={[PLANET_RADIUS, 96, 64]} />
  <T.MeshStandardMaterial color={params.atmosphere} roughness={1} />
</T.Mesh>
