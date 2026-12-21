<script lang="ts">
  // Unmarked low-observable faceted orbital spacecraft: original compact
  // lifting-body spaceplane with blunted carbon-carbon thermal nose cap,
  // stubby delta strakes, twin outward-canted orbital fins, aft propulsion
  // bulkhead (main + twin vernier nozzles), forward/aft RCS pods, and a
  // subtle additive cyan-blue exhaust glow so it reads cleanly at distance.
  // Forward along +X, dorsal up +Y. No lights of its own.
  import { T, useTask } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { AdditiveBlending, Color, DoubleSide, ShaderMaterial } from 'three';
  import { glow } from '../grade/glow';
  import {
    createEngineGlowTexture,
    createRamTextures,
    createVehicleGeometries
  } from './vehicleGeometry';

  const geos = createVehicleGeometries();
  const ramTex = createRamTextures(31);
  const glowTex = createEngineGlowTexture();

  // Soft Fresnel-faded additive exhaust plume shader (no hard cone edges)
  const makePlumeMaterial = (baseOpacity: number) =>
    new ShaderMaterial({
      uniforms: {
        uColorInner: { value: new Color('#cfeaff') },
        uColorOuter: { value: new Color('#4da8ff') },
        uOpacity: { value: baseOpacity }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float axial = pow(max(0.0, 1.0 - vUv.y), 2.35);
          float rim = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.55);
          float alpha = axial * rim * uOpacity;
          vec3 col = mix(uColorOuter, uColorInner, pow(max(0.0, 1.0 - vUv.y), 1.6));
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide
    });

  const mainPlumeMat = makePlumeMaterial(0.55);
  const auxPlumeMat = makePlumeMaterial(0.36);

  // Ultra-subtle breathing shimmer on engine glow
  let t = 0;
  useTask((delta) => {
    t += delta;
    const pulse = 0.92 + Math.sin(t * 2.8) * 0.08;
    mainPlumeMat.uniforms.uOpacity.value = 0.55 * pulse;
    auxPlumeMat.uniforms.uOpacity.value = 0.36 * pulse;
  });

  onDestroy(() => {
    geos.dispose();
    ramTex.dispose();
    glowTex.dispose();
    mainPlumeMat.dispose();
    auxPlumeMat.dispose();
  });

  // Aft corner RCS thruster pod positions on armored bulkhead
  const aftRcsPods: [number, number, number][] = [
    [-0.78, 0.14, 0.29],
    [-0.78, 0.14, -0.29],
    [-0.78, -0.13, 0.27],
    [-0.78, -0.13, -0.27]
  ];
</script>

<!-- Primary faceted orbital airframe (TPS ceramic tile / RAM slate coating) -->
<T.Mesh geometry={geos.hull}>
  <T.MeshPhysicalMaterial
    color="#ffffff"
    map={ramTex.map}
    bumpMap={ramTex.bumpMap}
    bumpScale={0.008}
    roughnessMap={ramTex.roughnessMap}
    roughness={0.82}
    metalness={0.18}
    clearcoat={0.34}
    clearcoatRoughness={0.28}
  />
</T.Mesh>

<!-- Blunted dark carbon-carbon thermal stagnation nose cap -->
<T.Mesh geometry={geos.noseCap}>
  <T.MeshStandardMaterial color="#2a2930" roughness={0.42} metalness={0.58} />
</T.Mesh>

<!-- Beveled carbon-carbon edge trim caps catching razor rim light -->
<T.Mesh geometry={geos.edgeTrim}>
  <T.MeshStandardMaterial color="#8f99a8" roughness={0.25} metalness={0.62} />
</T.Mesh>

<!-- Flush dorsal payload-bay door facet panels (slight satin contrast) -->
<T.Mesh geometry={geos.bayPanels}>
  <T.MeshStandardMaterial color="#48505e" roughness={0.34} metalness={0.52} />
</T.Mesh>

<!-- Single flush unmarked optical / star-tracker facet window -->
<T.Mesh geometry={geos.sensorWindow}>
  <T.MeshPhysicalMaterial
    color="#10151e"
    roughness={0.06}
    metalness={0.32}
    clearcoat={1}
    clearcoatRoughness={0.04}
  />
</T.Mesh>

<!-- Forward nose RCS cheek blisters -->
{#each [-1, 1] as side (side)}
  <T.Group position={[0.74, -0.015, side * 0.245]}>
    <T.Mesh>
      <T.BoxGeometry args={[0.11, 0.055, 0.042]} />
      <T.MeshStandardMaterial color="#3c434f" roughness={0.38} metalness={0.62} />
    </T.Mesh>
    <!-- Lateral & dorsal attitude jets -->
    <T.Mesh position={[0, 0, side * 0.025]} rotation={[side * (Math.PI / 2), 0, 0]}>
      <T.ConeGeometry args={[0.011, 0.026, 10]} />
      <T.MeshStandardMaterial color="#707886" roughness={0.3} metalness={0.76} />
    </T.Mesh>
    <T.Mesh position={[0.015, 0.032, side * 0.008]}>
      <T.ConeGeometry args={[0.009, 0.022, 10]} />
      <T.MeshStandardMaterial color="#707886" roughness={0.3} metalness={0.76} />
    </T.Mesh>
  </T.Group>
{/each}

<!-- Aft bulkhead corner RCS thruster quad pods -->
{#each aftRcsPods as [px, py, pz], i (i)}
  <T.Group position={[px, py, pz]}>
    <T.Mesh>
      <T.BoxGeometry args={[0.09, 0.056, 0.056]} />
      <T.MeshStandardMaterial color="#3e4552" roughness={0.38} metalness={0.66} />
    </T.Mesh>
    <T.Mesh position={[-0.055, 0, Math.sign(pz) * 0.018]} rotation={[0, 0, Math.PI / 2]}>
      <T.ConeGeometry args={[0.013, 0.032, 12]} />
      <T.MeshStandardMaterial color="#788190" roughness={0.28} metalness={0.78} />
    </T.Mesh>
    <T.Mesh
      position={[-0.03, Math.sign(py) * 0.036, Math.sign(pz) * 0.008]}
      rotation={[0, 0, Math.sign(py) > 0 ? 0 : Math.PI]}
    >
      <T.ConeGeometry args={[0.011, 0.026, 12]} />
      <T.MeshStandardMaterial color="#788190" roughness={0.28} metalness={0.78} />
    </T.Mesh>
  </T.Group>
{/each}

<!-- Main Central Orbital Maneuvering Engine (OME) Nozzle + Subtle Glow -->
<T.Group position={[-0.8, -0.015, 0]}>
  <T.Mesh geometry={geos.mainNozzle}>
    <T.MeshStandardMaterial color="#403f49" roughness={0.34} metalness={0.72} />
  </T.Mesh>
  <!-- Circumferential stiffening band -->
  <T.Mesh position={[-0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
    <T.CylinderGeometry args={[0.095, 0.095, 0.01, 32, 1, true]} />
    <T.MeshStandardMaterial color="#7c808e" roughness={0.28} metalness={0.78} />
  </T.Mesh>
  <!-- Subtle emissive inner throat core -->
  <T.Mesh position={[-0.06, 0, 0]} rotation={[0, -Math.PI / 2, 0]} oncreate={glow}>
    <T.CircleGeometry args={[0.056, 24]} />
    <T.MeshStandardMaterial
      color="#9cd8ff"
      emissive="#64beff"
      emissiveIntensity={1.6}
      roughness={0.2}
      toneMapped={false}
    />
  </T.Mesh>
  <!-- Faint additive volumetric plume -->
  <T.Mesh
    geometry={geos.mainPlume}
    position={[-0.19, 0, 0]}
    material={mainPlumeMat}
    oncreate={glow}
  />
  <!-- Soft radial exit glow halo (visible cleanly from behind / far away) -->
  <T.Mesh position={[-0.22, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
    <T.PlaneGeometry args={[0.48, 0.48]} />
    <T.MeshBasicMaterial
      map={glowTex}
      transparent
      opacity={0.42}
      depthWrite={false}
      blending={AdditiveBlending}
      side={DoubleSide}
    />
  </T.Mesh>
</T.Group>

<!-- Twin Flanking Orbital-Insertion / Vernier Nozzles + Faint Glow -->
{#each [-1, 1] as side (side)}
  <T.Group position={[-0.8, -0.02, side * 0.215]}>
    <T.Mesh geometry={geos.auxNozzle}>
      <T.MeshStandardMaterial color="#3c3b45" roughness={0.35} metalness={0.72} />
    </T.Mesh>
    <T.Mesh position={[-0.045, 0, 0]} rotation={[0, -Math.PI / 2, 0]} oncreate={glow}>
      <T.CircleGeometry args={[0.026, 18]} />
      <T.MeshStandardMaterial
        color="#a4dbff"
        emissive="#5ab6ff"
        emissiveIntensity={1.35}
        roughness={0.2}
        toneMapped={false}
      />
    </T.Mesh>
    <T.Mesh
      geometry={geos.auxPlume}
      position={[-0.135, 0, 0]}
      material={auxPlumeMat}
      oncreate={glow}
    />
    <T.Mesh position={[-0.15, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
      <T.PlaneGeometry args={[0.24, 0.24]} />
      <T.MeshBasicMaterial
        map={glowTex}
        transparent
        opacity={0.28}
        depthWrite={false}
        blending={AdditiveBlending}
        side={DoubleSide}
      />
    </T.Mesh>
  </T.Group>
{/each}
