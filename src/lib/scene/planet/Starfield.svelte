<script lang="ts">
  import { T } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
  import { rng } from './params';

  // Stars on a sphere around the viewer, so the sky is full however wide the
  // window is or wherever the camera turns. Most are spread evenly; the rest
  // form a faint band along a great circle that crosses the view diagonally.
  const roll = rng(419);
  const RADIUS = 900;
  const gauss = () => roll() + roll() + roll() - 1.5; // sd 0.5
  const forward = new Vector3(0, 0, -1);
  const along = new Vector3(1, 0.46, 0).normalize();
  const normal = new Vector3().crossVectors(forward, along).normalize();
  const positions: number[] = [];
  const magnitudes: number[] = [];
  const p = new Vector3();
  for (let i = 0; i < 16000; i++) {
    const field = i < 9000;
    if (field) {
      const z = roll() * 2 - 1;
      const a = roll() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      p.set(r * Math.cos(a), r * Math.sin(a), z);
    } else {
      const a = roll() * Math.PI * 2;
      p.copy(forward)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(along, Math.sin(a))
        .addScaledVector(normal, -0.13 + gauss() * 0.11)
        .normalize();
    }
    positions.push(p.x * RADIUS, p.y * RADIUS, p.z * RADIUS);
    magnitudes.push(Math.pow(roll(), 5) * (field ? 1 : 0.25));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('magnitude', new Float32BufferAttribute(magnitudes, 1));
  onDestroy(() => geometry.dispose());

  const vertexShader = `
    attribute float magnitude;
    varying float brightness;
    void main() {
      brightness = magnitude;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      gl_PointSize = 3. + 5. * brightness;
    }
  `;
  const fragmentShader = `
    varying float brightness;
    void main() {
      vec2 p = gl_PointCoord - .5;
      float r = dot(p,p);
      float light = exp(-48.*r) + .13*exp(-12.*r);
      gl_FragColor = vec4(.83,.89,1., light * (.16 + .79*brightness));
    }
  `;
</script>

<T.Points {geometry}>
  <T.ShaderMaterial {vertexShader} {fragmentShader} transparent depthWrite={false} />
</T.Points>
