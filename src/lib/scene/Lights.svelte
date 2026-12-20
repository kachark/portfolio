<script lang="ts">
  // Scene lighting, shared by the porthole and the lab so models are judged
  // under the real light. Sun from behind → rim-lit silhouettes. Planet-shine,
  // tinted by the atmosphere, comes up from the planet and keeps the shadow
  // side readable against dark space: silhouettes, not holes.
  import { T } from '@threlte/core';
  import Environment from './Environment.svelte';
  import { PLANET_POSITION, SUN_DIRECTION } from './layout';

  let { atmosphere = '#7fb2ff' }: { atmosphere?: string } = $props();

  const sun = SUN_DIRECTION.clone().multiplyScalar(100).toArray();
  const planetShine = PLANET_POSITION.clone().normalize().multiplyScalar(100).toArray();
</script>

<T.DirectionalLight position={sun} intensity={3.2} color="#fff4e6" />
<Environment {atmosphere} />
<T.DirectionalLight position={planetShine} intensity={1.4} color={atmosphere} />
<!-- Faint cool kicker from the viewer's upper left: catches edges facing the window. -->
<T.DirectionalLight position={[-40, 30, 60]} intensity={0.45} color="#b9c8e6" />
<T.HemisphereLight args={['#1a2130', atmosphere, 0.35]} />
<T.AmbientLight intensity={0.03} />
