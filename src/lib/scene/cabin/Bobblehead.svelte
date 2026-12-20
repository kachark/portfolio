<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core';
  import { interactivity } from '@threlte/extras';
  import { onDestroy, untrack } from 'svelte';
  import {
    CanvasTexture,
    CatmullRomCurve3,
    Color,
    Group,
    InstancedMesh,
    MeshStandardMaterial,
    Object3D,
    Shape,
    SphereGeometry,
    SRGBColorSpace,
    Vector3
  } from 'three';
  import { cabin } from '$lib/theme/tokens';
  import { createPoodleHead } from '../objects/poodle';
  import { FIGURINE_HEIGHT } from './layout';

  let { standalone = false }: { standalone?: boolean } = $props();
  // World supplies the event context everywhere except the lab.
  const inLab = untrack(() => standalone);
  if (inLab) interactivity();
  // OrbitControls traverses a much larger radius than the cabin camera.
  const response = inLab ? 0.55 : 9;
  const { camera } = useThrelte();
  const { head, dispose } = createPoodleHead();
  const pivot = new Group();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const previous = new Vector3();
  let initialized = false;
  let nod = 0,
    sway = 0,
    pitchRate = 0,
    rollRate = 0;

  function tap(event: { stopPropagation(): void }) {
    event.stopPropagation();
    pitchRate = reduced.matches ? 0.18 : 4.3;
    rollRate = reduced.matches ? -0.1 : -2.8;
  }

  useTask((dt) => {
    const pos = camera.current.position;
    const gentle = reduced.matches;
    // Integrate a velocity-dependent force over the camera displacement.
    if (initialized && !gentle) {
      pitchRate += response * (previous.z - pos.z + pos.y - previous.y);
      rollRate += response * (pos.x - previous.x);
    }
    previous.copy(pos);
    initialized = true;

    // Semi-implicit Euler with bounded steps even after a suspended tab.
    const duration = Math.min(dt, 0.1);
    const steps = Math.max(1, Math.ceil(duration * 120));
    const h = duration / steps;
    const damping = gentle ? 12 : 3.8;
    const limit = gentle ? 0.2 : 5;
    for (let i = 0; i < steps; i++) {
      pitchRate -= (180 * nod + damping * pitchRate) * h;
      rollRate -= (130 * sway + damping * rollRate) * h;
      pitchRate = Math.max(-limit, Math.min(limit, pitchRate));
      rollRate = Math.max(-limit, Math.min(limit, rollRate));
      nod += pitchRate * h;
      sway += rollRate * h;
    }
    pivot.rotation.set(nod, 0, sway);
  });

  const spring = new CatmullRomCurve3(
    Array.from({ length: 101 }, (_, i) => {
      const angle = (i * Math.PI) / 10;
      return new Vector3(Math.cos(angle) * 0.042, i * 0.00155, Math.sin(angle) * 0.042);
    })
  );

  // Haunches tucked behind the straight forelegs, with clipped ankles and a pom tail.
  type XYZ = [number, number, number];
  const parts: [XYZ, XYZ, string, XYZ?][] = [
    [[0, 0.2, -0.035], [0.119, 0.162, 0.138], '#552b18', [0.28, 0, 0]],
    [[0, 0.267, 0.03], [0.123, 0.105, 0.105], '#70391e'],
    [[-0.105, 0.116, -0.151], [0.12, 0.026, 0.028], '#4a2a1c', [0, 0, -0.34]],
    [[-0.215, 0.16, -0.152], [0.061, 0.064, 0.061], '#854627']
  ];
  for (const side of [-1, 1]) {
    parts.push(
      [[side * 0.117, 0.151, -0.055], [0.076, 0.094, 0.11], '#69371d'],
      [[side * 0.139, 0.087, 0.025], [0.048, 0.031, 0.083], '#552b18'],
      [[side * 0.06, 0.186, 0.094], [0.039, 0.116, 0.039], '#5a3523'],
      [[side * 0.06, 0.129, 0.102], [0.052, 0.047, 0.052], '#814327'],
      [[side * 0.06, 0.084, 0.133], [0.05, 0.03, 0.066], '#6b4430']
    );
    for (const toe of [-1, 0, 1])
      parts.push([[side * 0.06 + toe * 0.025, 0.078, 0.18], [0.019, 0.019, 0.026], '#78462b']);
  }
  const body = new InstancedMesh(
    new SphereGeometry(1, 20, 14),
    new MeshStandardMaterial({ roughness: 0.92, emissive: '#1f0e06' }),
    parts.length
  );
  const transform = new Object3D();
  parts.forEach(([position, scale, color, tilt], i) => {
    transform.position.set(...position);
    transform.scale.set(...scale);
    transform.rotation.set(...(tilt ?? ([0, 0, 0] as XYZ)));
    transform.updateMatrix();
    body.setMatrixAt(i, transform.matrix);
    body.setColorAt(i, new Color(color));
  });

  const plate = new Shape();
  plate.moveTo(-0.23, -0.21);
  plate.lineTo(0.23, -0.21);
  plate.lineTo(0.27, -0.17);
  plate.lineTo(0.27, 0.17);
  plate.lineTo(0.23, 0.21);
  plate.lineTo(-0.23, 0.21);
  plate.lineTo(-0.27, 0.17);
  plate.lineTo(-0.27, -0.17);
  plate.closePath();

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 112;
  const ink = canvas.getContext('2d')!;
  ink.fillStyle = cabin.umber;
  ink.fillRect(0, 0, 1024, 112);
  ink.strokeStyle = cabin.brass;
  ink.lineWidth = 3;
  ink.strokeRect(6, 6, 1012, 100);
  ink.fillStyle = cabin.parchment;
  ink.font = 'bold 80px ui-monospace, monospace';
  ink.textAlign = 'center';
  ink.fillText('CREW · FIRST MATE', 512, 84);
  const label = new CanvasTexture(canvas);
  label.colorSpace = SRGBColorSpace;
  label.anisotropy = 4;
  onDestroy(() => {
    dispose();
    label.dispose();
    body.dispose();
    body.geometry.dispose();
    body.material.dispose();
  });
</script>

<T.Group scale={FIGURINE_HEIGHT} onclick={tap}>
  <T.Mesh rotation.x={-Math.PI / 2} position.y={0.006}>
    <T.ExtrudeGeometry
      args={[plate, { depth: 0.046, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }]}
    />
    <T.MeshStandardMaterial color={cabin.seam} metalness={0.55} roughness={0.4} />
  </T.Mesh>
  <T.Mesh position={[0, 0.029, 0.217]}>
    <T.PlaneGeometry args={[0.45, 0.046]} />
    <T.MeshBasicMaterial map={label} toneMapped={false} />
  </T.Mesh>
  <T is={body} />
  <T.Mesh position={[0, 0.344, 0.023]}>
    <T.CylinderGeometry args={[0.094, 0.103, 0.037, 40]} />
    <T.MeshStandardMaterial color={cabin.signal} roughness={0.52} />
  </T.Mesh>
  <T.Mesh position={[0, 0.337, 0.111]} rotation.y={Math.PI / 2}>
    <T.TorusGeometry args={[0.021, 0.0045, 8, 24]} />
    <T.MeshStandardMaterial color={cabin.brass} metalness={0.45} />
  </T.Mesh>
  <T.Mesh position={[0, 0.306, 0.134]} rotation.x={Math.PI / 2 - 0.35}>
    <T.CylinderGeometry args={[0.032, 0.032, 0.009, 24]} />
    <T.MeshStandardMaterial
      color={cabin.brass}
      emissive="#39270e"
      metalness={0.45}
      roughness={0.35}
    />
  </T.Mesh>
  <T is={pivot} position.y={0.35}>
    <T.Mesh>
      <T.TubeGeometry args={[spring, 150, 0.007, 8, false]} />
      <T.MeshStandardMaterial color="#e6ded1" metalness={0.6} roughness={0.3} />
    </T.Mesh>
    <T is={head} position.y={0.35} scale={0.88} rotation.x={-0.2} rotation.z={-0.07} />
  </T>
</T.Group>
