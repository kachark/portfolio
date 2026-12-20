<script lang="ts">
  // Scene lighting, shared by the porthole and the lab so models are judged
  // under the real light. Sun from behind → rim-lit silhouettes; a faint fill
  // tinted by the planet's atmosphere stands in for planet-shine.
  import { T } from '@threlte/core';
  import { SUN_DIRECTION } from './layout';

  let { atmosphere = '#7fb2ff' }: { atmosphere?: string } = $props();

  const sun = SUN_DIRECTION.clone().multiplyScalar(100).toArray();
</script>

<T.DirectionalLight position={sun} intensity={3.2} color="#fff4e6" />
<T.HemisphereLight args={['#0a0c10', atmosphere, 0.18]} />
<T.AmbientLight intensity={0.015} />
