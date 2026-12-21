<script lang="ts">
  // Scene lighting, shared by the porthole and the lab so models are judged
  // under the real light. Sun from behind → rim-lit silhouettes. Planet-shine,
  // tinted by the atmosphere, comes up from the planet and keeps the shadow
  // side readable against dark space: silhouettes, not holes. DL-06: the
  // void's light is cold, the cabin's own is warm.
  import { T } from '@threlte/core';
  import { Color } from 'three';
  import { cabin } from '$lib/theme/tokens';
  import Environment from './Environment.svelte';
  import { PLANET_POSITION, SUN_DIRECTION } from './layout';

  let { atmosphere = '#7fb2ff' }: { atmosphere?: string } = $props();

  /** Unfiltered sunlight: barely warm of white. */
  const SUNLIGHT = '#fff4e6';
  /** The void's ambient from above: a cold, near-black blue. */
  const VOID_SKY = '#1a2130';
  /** The cabin's lamplight spilling out through the glass: sodium, washed pale. */
  const CABIN_SPILL = new Color(cabin.sodium).lerp(new Color(cabin.parchment), 0.45);

  const sun = SUN_DIRECTION.clone().multiplyScalar(100).toArray();
  const planetShine = PLANET_POSITION.clone().normalize().multiplyScalar(100).toArray();
</script>

<T.DirectionalLight position={sun} intensity={3.2} color={SUNLIGHT} />
<Environment {atmosphere} />
<T.DirectionalLight position={planetShine} intensity={1.4} color={atmosphere} />
<!-- Faint kicker from the viewer's upper left, the cabin's own light: catches
     the edges facing the window, inside and out. -->
<T.DirectionalLight position={[-40, 30, 60]} intensity={0.45} color={CABIN_SPILL} />
<T.HemisphereLight args={[VOID_SKY, atmosphere, 0.35]} />
<T.AmbientLight intensity={0.03} />
