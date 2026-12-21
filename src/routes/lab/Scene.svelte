<script lang="ts">
  // The lab's canvas contents: one object, item or planet under the real
  // scene lights, with orbit controls. Pointer events like the cabin's.
  import { T } from '@threlte/core';
  import { interactivity, OrbitControls, Stars } from '@threlte/extras';
  import type { ObjectId } from '$lib/content/types';
  import Lights from '$lib/scene/Lights.svelte';
  import { objects } from '$lib/scene/objects/registry';
  import Planet from '$lib/scene/planet/Planet.svelte';
  import type { PlanetParams } from '$lib/scene/planet/params';
  import { dataColor } from '$lib/theme/tokens';
  import Arm from '$lib/scene/cabin/Arm.svelte';
  import Bobblehead from '$lib/scene/cabin/Bobblehead.svelte';
  import Figurine from '$lib/scene/cabin/Figurine.svelte';
  import Mug from '$lib/scene/cabin/Mug.svelte';
  import Polaroid from '$lib/scene/cabin/Polaroid.svelte';
  import { ARM_BASE, BOBBLEHEAD_SCALE, FIGURINE_HEIGHT } from '$lib/scene/cabin/layout';

  let {
    objectId,
    item,
    planet,
    showPlanet,
    armOpen
  }: {
    objectId: ObjectId | null;
    item: string | null;
    planet: PlanetParams;
    showPlanet: boolean;
    armOpen: boolean;
  } = $props();

  interactivity();

  const spec = $derived(objectId ? objects[objectId] : undefined);
  /** Bobblehead framing: magnified to fill the view, standing on the floor of it. */
  const BOBBLE_ZOOM = 2.46 / (FIGURINE_HEIGHT * BOBBLEHEAD_SCALE);
  const BOBBLE_FLOOR = -1.39;
  /** Mug framing: magnified to fill the view. */
  const MUG_ZOOM = 6;
  const MUG_FLOOR = -1.28;
  /** Orbit controls sweep a far larger radius than the cabin's head sway. */
  const BOBBLE_RESPONSE = 0.55;
</script>

<T.PerspectiveCamera makeDefault fov={40} position={showPlanet ? [0, 0, 0.01] : [0, 0.6, 5]}>
  <OrbitControls enableDamping />
</T.PerspectiveCamera>
<Lights atmosphere={planet.atmosphere} />
<Stars radius={400} depth={200} count={2000} factor={6} saturation={0} fade />
{#if showPlanet}<Planet params={planet} />{/if}
{#if spec}<spec.component />{/if}
{#if item === 'mug'}
  <T.Group scale={MUG_ZOOM} position.y={MUG_FLOOR} rotation.y={-0.22}>
    <Mug />
  </T.Group>
{/if}
{#if item === 'bobblehead'}
  <T.Group scale={BOBBLE_ZOOM} position.y={BOBBLE_FLOOR}>
    <Bobblehead response={BOBBLE_RESPONSE} />
  </T.Group>
{/if}
{#if item === 'figurine'}<Figurine />{/if}
{#if item === 'polaroid'}<Polaroid label="Boston" />{/if}
{#if item === 'arm'}
  <T.Group position={ARM_BASE.clone().negate().toArray()}>
    <Arm open={armOpen} color={dataColor[planet.kind]} />
  </T.Group>
{/if}
