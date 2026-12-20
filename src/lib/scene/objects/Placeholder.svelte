<script lang="ts">
  // Stand-in until a real model exists for an object.
  import { T } from '@threlte/core';
</script>

<T.Mesh>
  <T.IcosahedronGeometry args={[0.8, 0]} />
  <T.MeshStandardMaterial color="#202226" roughness={0.6} metalness={0.4} flatShading />
</T.Mesh>
