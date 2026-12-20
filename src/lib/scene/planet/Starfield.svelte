<script lang="ts">
  import { T } from '@threlte/core';
  import { BufferGeometry, Float32BufferAttribute } from 'three';
  import { rng } from './params';

  // The camera is fixed. Distribute stars over its square field of view,
  // concentrating the faintest stars in a diffuse diagonal band.
  const roll = rng(419);
  const positions = [];
  const magnitudes = [];
  for (let i = 0; i < 2200; i++) {
    const x = roll() - 0.5;
    const y = i < 900 ? roll() - 0.5 : 0.17 + 0.46 * x + (roll() + roll() + roll() - 1.5) * 0.14;
    positions.push(x * 380, y * 380, -500);
    magnitudes.push(Math.pow(roll(), 5) * (i < 900 ? 1 : 0.25));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('magnitude', new Float32BufferAttribute(magnitudes, 1));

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
