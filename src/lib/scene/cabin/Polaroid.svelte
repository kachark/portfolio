<script lang="ts">
  // PLACEHOLDER polaroid taped to the inside of the glass (to be replaced by
  // the models work).
  // Contract: props `photo?: string` (image URL; none → blank card) and
  // `label: string`. Renders a card of POLAROID_SIZE centred at the origin in
  // the XY plane, facing +Z (the cabin side), with tape. It is backlit by the
  // planet through the glass. No position/tilt of its own: the parent places it.
  import { T } from '@threlte/core';
  import { POLAROID_SIZE } from './layout';

  let { photo, label }: { photo?: string; label: string } = $props();
  void photo;
  void label;
</script>

<T.Mesh>
  <T.PlaneGeometry args={POLAROID_SIZE} />
  <T.MeshStandardMaterial color="#e9e4d8" roughness={0.9} />
</T.Mesh>
