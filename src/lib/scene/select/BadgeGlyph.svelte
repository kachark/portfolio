<script lang="ts">
  // What the scan projects for the About entry: the crew ID card as a
  // silhouette (card, clip, photo window and name bars), so the hologram's
  // edge light and scanlines read it as the badge on the lanyard. Built at
  // the real badge's size (cabin/layout BADGE_*); Scan scales it to fit.
  import { T } from '@threlte/core';
  import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
  import { BADGE_HEIGHT, BADGE_WIDTH } from '../cabin/layout';

  /** Card thickness, and how far the raised parts stand off its face. */
  const DEPTH = 0.02;
  const RAISE = 0.006;
  const PHOTO = { w: BADGE_WIDTH * 0.72, h: BADGE_HEIGHT * 0.52, y: BADGE_HEIGHT * 0.08 };
  const BARS = [
    { w: BADGE_WIDTH * 0.8, y: -BADGE_HEIGHT * 0.27 },
    { w: BADGE_WIDTH * 0.55, y: -BADGE_HEIGHT * 0.36 }
  ];
</script>

<T.Mesh>
  <T is={RoundedBoxGeometry} args={[BADGE_WIDTH, BADGE_HEIGHT, DEPTH, 2, 0.012]} />
  <T.MeshStandardMaterial />
</T.Mesh>
<T.Mesh position={[0, BADGE_HEIGHT / 2 + 0.012, 0]}>
  <T is={RoundedBoxGeometry} args={[0.082, 0.038, 0.032, 2, 0.007]} />
  <T.MeshStandardMaterial />
</T.Mesh>
<T.Mesh position={[-BADGE_WIDTH * 0.06, PHOTO.y, DEPTH / 2 + RAISE / 2]}>
  <T.BoxGeometry args={[PHOTO.w, PHOTO.h, RAISE]} />
  <T.MeshStandardMaterial />
</T.Mesh>
{#each BARS as bar, i (i)}
  <T.Mesh
    position={[-(BADGE_WIDTH - bar.w) / 2 + BADGE_WIDTH * 0.06, bar.y, DEPTH / 2 + RAISE / 2]}
  >
    <T.BoxGeometry args={[bar.w, BADGE_HEIGHT * 0.045, RAISE]} />
    <T.MeshStandardMaterial />
  </T.Mesh>
{/each}
