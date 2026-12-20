<script lang="ts">
  // PLACEHOLDER guitar figurine (to be replaced by the models work).
  // Contract: renders standing on the desk with its base at the origin, about
  // FIGURINE_HEIGHT tall, front facing +Z (toward the viewer). Lit materials.
  import { T } from '@threlte/core';
  import { FIGURINE_HEIGHT } from './layout';
</script>

<T.Mesh position.y={FIGURINE_HEIGHT / 2}>
  <T.BoxGeometry args={[0.12, FIGURINE_HEIGHT, 0.03]} />
  <T.MeshStandardMaterial color="#3a3d44" roughness={0.4} metalness={0.3} />
</T.Mesh>
