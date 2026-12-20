<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { Color, Data3DTexture, LinearFilter, RedFormat, RepeatWrapping, Vector3 } from 'three';
  import { PLANET_POSITION, PLANET_RADIUS, SUN_DIRECTION } from '../layout';
  import { PLANET_KINDS, rng, type PlanetParams } from './params';
  import fragmentShader from './planet.frag?raw';

  let { params }: { params: PlanetParams } = $props();

  // A small repeating lattice gives seamless, hardware-interpolated noise
  // in object space, including at the poles.
  const random = rng(713);
  const size = 64;
  const noise = new Data3DTexture(
    Uint8Array.from({ length: size ** 3 }, () => random() * 256),
    size,
    size,
    size
  );
  noise.format = RedFormat;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.needsUpdate = true;
  onDestroy(() => noise.dispose());

  const uniforms = $derived.by(() => {
    const roll = rng(params.seed);
    return {
      lattice: { value: noise },
      sun: { value: SUN_DIRECTION },
      origin: { value: PLANET_POSITION },
      radius: { value: PLANET_RADIUS },
      air: { value: new Color(params.atmosphere) },
      kind: { value: PLANET_KINDS.indexOf(params.kind) },
      offset: { value: new Vector3(roll(), roll(), roll()).multiplyScalar(size) },
      tilt: { value: 0.45 + roll() * 0.6 },
      seconds: { value: 0 }
    };
  });
  useTask((dt) => (uniforms.seconds.value += dt));

  const vertexShader = `
    varying vec3 ray;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.);
      ray = world.xyz - cameraPosition;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `;
</script>

<T.Mesh position={PLANET_POSITION.toArray()}>
  <T.SphereGeometry args={[PLANET_RADIUS * 1.05, 80, 56]} />
  <T.ShaderMaterial {uniforms} {vertexShader} {fragmentShader} transparent />
</T.Mesh>
