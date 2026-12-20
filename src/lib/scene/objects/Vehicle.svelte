<script lang="ts">
  // Unmarked low-observable faceted aerospace vehicle: original diamond-spear
  // lifting body with swept chine breaks, dorsal inlet cowls, twin outward-
  // canted diamond stabilizers, and recessed aft exhaust troughs.
  // Forward along +X. No lights of its own; no animations.
  import { T } from '@threlte/core';
  import { createRamTextures, createVehicleGeometries } from './vehicleGeometry';

  const geos = createVehicleGeometries();
  const ramTex = createRamTextures(31);

  $effect(() => {
    return () => {
      geos.dispose();
      ramTex.dispose();
    };
  });
</script>

<!-- Primary faceted radar-absorbent airframe (color white so RAM map isn't double-darkened) -->
<T.Mesh geometry={geos.hull}>
  <T.MeshPhysicalMaterial
    color="#ffffff"
    map={ramTex.map}
    bumpMap={ramTex.bumpMap}
    bumpScale={0.005}
    roughnessMap={ramTex.roughnessMap}
    roughness={0.78}
    metalness={0.44}
    clearcoat={0.42}
    clearcoatRoughness={0.26}
  />
</T.Mesh>

<!-- Beveled carbon-carbon leading, trailing, and ridge trim catching sharp rim light -->
<T.Mesh geometry={geos.edgeTrim}>
  <T.MeshStandardMaterial color="#8c95a4" roughness={0.25} metalness={0.62} />
</T.Mesh>

<!-- Recessed matte-black dorsal intake apertures -->
<T.Mesh geometry={geos.intakeCavities}>
  <T.MeshStandardMaterial color="#050608" roughness={0.95} metalness={0.05} />
</T.Mesh>

<!-- Recessed aft exhaust troughs (cold, dark, unmarked) -->
<T.Mesh geometry={geos.exhaustTroughs}>
  <T.MeshStandardMaterial color="#07080b" roughness={0.92} metalness={0.12} />
</T.Mesh>

<!-- Ceramic-titanium aft exhaust heat-shield plates -->
<T.Mesh geometry={geos.exhaustLips}>
  <T.MeshStandardMaterial color="#6e7684" roughness={0.28} metalness={0.72} />
</T.Mesh>

<!-- Single flush ventral EO/IRST obsidian facet window -->
<T.Mesh geometry={geos.sensorWindow}>
  <T.MeshPhysicalMaterial
    color="#11151d"
    roughness={0.06}
    metalness={0.3}
    clearcoat={1}
    clearcoatRoughness={0.04}
  />
</T.Mesh>
