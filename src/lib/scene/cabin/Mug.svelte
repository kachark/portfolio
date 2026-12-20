<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import {
    AdditiveBlending,
    CanvasTexture,
    CatmullRomCurve3,
    Color,
    SRGBColorSpace,
    Vector2,
    Vector3
  } from 'three';
  import { cabin } from '$lib/theme/tokens';

  // Turn the foot, rounded shoulder, rolled lip and inner wall in one piece.
  const radius = 0.081;
  const segments = 80;
  const glazeRoughness = 0.28;
  const coffeeY = 0.155;
  const profile = [
    [0, 0.004],
    [0.055, 0.004],
    [0.057, 0],
    [0.064, 0],
    [0.066, 0.004],
    [0.074, 0.008],
    [0.079, 0.015],
    [radius, 0.025],
    [radius, 0.166],
    [0.082, 0.172],
    [0.081, 0.175],
    [0.078, 0.177],
    [0.075, 0.176],
    [0.073, 0.173],
    [0.073, 0.027],
    [0.068, 0.018],
    [0, 0.018]
  ].map(([r, y]) => new Vector2(r, y));
  const handle = new CatmullRomCurve3([
    new Vector3(0.074, 0.134, 0),
    new Vector3(0.115, 0.135, 0),
    new Vector3(0.134, 0.111, 0),
    new Vector3(0.128, 0.074, 0),
    new Vector3(0.105, 0.051, 0),
    new Vector3(0.074, 0.046, 0)
  ]);

  // A transfer printed around the straight part of the cup. The seam faces aft.
  const print = document.createElement('canvas');
  print.width = 1024;
  print.height = 280;
  const ctx = print.getContext('2d')!;
  ctx.fillStyle = cabin.parchment;
  ctx.fillRect(0, 0, print.width, print.height);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = cabin.cognac;
  ctx.fillRect(0, 26, 2048, 15);
  ctx.fillRect(0, 52, 2048, 5);
  ctx.translate(1024, 302);
  ctx.rotate(-0.43);
  ctx.fillStyle = cabin.umber;
  ctx.beginPath();
  ctx.arc(0, 0, 113, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = cabin.cognac;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.ellipse(0, 0, 181, 49, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = cabin.umber;
  ctx.beginPath();
  ctx.arc(0, 0, 113, Math.PI, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = cabin.signal;
  ctx.beginPath();
  ctx.arc(148, -89, 21, 0, Math.PI * 2);
  ctx.fill();
  // A little ink loss where fingers rub the transfer.
  ctx.fillStyle = cabin.parchment;
  for (const [x, y, r] of [
    [-78, 52, 4],
    [-72, 55, 2],
    [-81, 44, 2],
    [143, 31, 3],
    [137, 33, 1.5]
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  const transfer = new CanvasTexture(print);
  // LatheGeometry assigns equal UV height to each profile segment. Fit the
  // print to the straight wall and clamp its blank margins over the lip and foot.
  transfer.repeat.y = profile.length - 1;
  transfer.offset.y = -profile.findIndex((point) => point.x === radius);
  transfer.colorSpace = SRGBColorSpace;
  transfer.anisotropy = 4;
  onDestroy(() => transfer.dispose());

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const steamHeight = 0.31;
  const uniforms = {
    elapsed: { value: 0 },
    strength: { value: 0.0 },
    tint: { value: new Color(cabin.parchment) }
  };
  useTask((dt) => {
    if (!reduced.matches) uniforms.elapsed.value += Math.min(dt, 0.1);
    uniforms.strength.value = reduced.matches ? 0.12 : 0.34;
  });

  // Face the viewer around the vertical axis, keeping the source on the coffee.
  const vertexShader = `
    varying vec2 st;
    void main() {
      st=uv;
      vec4 center=modelViewMatrix*vec4(0.,position.y,0.,1.);
      vec3 up=normalize(modelViewMatrix[1].xyz);
      vec3 across=normalize(cross(up,-center.xyz));
      center.xyz += across * position.x * length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*center;
    }
  `;
  const fragmentShader = `
    uniform float elapsed, strength;
    uniform vec3 tint;
    varying vec2 st;

    float hash(vec2 p) {
      vec3 q=fract(p.xyx*vec3(0.1031,0.1030,0.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
    }
    void main(){
      float y=st.y;
      // Advect the texture upward while larger eddies pull the filaments apart.
      vec2 flow=vec2(st.x*4.,y*5.-elapsed*0.72);
      float eddy=noise(flow*0.67)-0.5;
      float curl=sin(y*9.-elapsed*1.16)*(.035+.105*y);
      float x=st.x-.5-curl-eddy*(.13+.44*y);
      float width=.047+.105*y;
      float strand=x/width;
      float echo=(x+.12*cos(y*6.-elapsed*.81))/(width*.7);
      float mist=exp(-strand*strand)+.52*exp(-echo*echo);
      float density=.24+.76*noise(flow*2.+eddy);
      float fade=smoothstep(0.,.11,y)*(1.-smoothstep(.18,.97,y));
      gl_FragColor=vec4(tint, strength*mist*density*fade);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;
</script>

<T.Mesh rotation.y={Math.PI}>
  <T.LatheGeometry args={[profile, segments]} />
  <T.MeshStandardMaterial map={transfer} roughness={glazeRoughness} />
</T.Mesh>
<T.Mesh>
  <T.TubeGeometry args={[handle, 36, 0.012, 16, false]} />
  <T.MeshStandardMaterial color={cabin.parchment} roughness={glazeRoughness} />
</T.Mesh>
<T.Mesh position.y={coffeeY} rotation.x={-Math.PI / 2}>
  <T.CircleGeometry args={[0.073, segments]} />
  <T.MeshStandardMaterial color={cabin.soot} roughness={0.15} />
</T.Mesh>
<T.Mesh position.y={coffeeY} rotation.x={Math.PI / 2}>
  <T.TorusGeometry args={[0.071, 0.0018, 8, segments]} />
  <T.MeshStandardMaterial color={cabin.cognac} roughness={0.22} />
</T.Mesh>
<T.Mesh position.y={coffeeY + steamHeight / 2}>
  <T.PlaneGeometry args={[0.23, steamHeight]} />
  <T.ShaderMaterial
    {uniforms}
    {vertexShader}
    {fragmentShader}
    transparent
    depthWrite={false}
    blending={AdditiveBlending}
  />
</T.Mesh>
