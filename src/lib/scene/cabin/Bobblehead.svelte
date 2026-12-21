<script module lang="ts">
  /**
   * How strongly the head answers the camera's movement (per scene unit of
   * camera travel), tuned for the cabin's head-sway rig.
   */
  export const CABIN_RESPONSE = 9;
</script>

<script lang="ts">
  // The first mate as a vinyl bobblehead on the desk: the head springs on its
  // coil when the camera moves and when it is tapped.
  import { T, useTask, useThrelte } from '@threlte/core';
  import { useCursor } from '@threlte/extras';
  import { prefersReducedMotion } from 'svelte/motion';
  import { onDestroy } from 'svelte';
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
  import { BOBBLEHEAD_SCALE, FIGURINE_HEIGHT } from './layout';

  let { response = CABIN_RESPONSE }: { response?: number } = $props();
  const { camera } = useThrelte();
  const cursor = useCursor();
  const pivot = new Group();
  const previous = new Vector3();
  let initialized = false;
  let nod = 0,
    sway = 0,
    pitchRate = 0,
    rollRate = 0;

  // A tap flicks the head in a random direction (nod, sway or anything between),
  // added to whatever wobble is already going so repeated taps build up.
  const TAP_KICK = 5.1;
  const TAP_KICK_GENTLE = 0.21;
  function tap(event: { stopPropagation(): void }) {
    event.stopPropagation();
    const kick = prefersReducedMotion.current
      ? TAP_KICK_GENTLE
      : TAP_KICK * (0.75 + 0.25 * Math.random());
    const heading = Math.random() * Math.PI * 2;
    pitchRate += kick * Math.cos(heading);
    rollRate += kick * Math.sin(heading);
  }

  useTask((dt) => {
    const pos = camera.current.position;
    const gentle = prefersReducedMotion.current;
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
  // Batch each paint finish separately. The body stays fixed while the head pivots.
  function mould(pieces: typeof parts, roughness: number, emissive: string) {
    const mesh = new InstancedMesh(
      new SphereGeometry(1, 32, 22),
      new MeshStandardMaterial({ roughness, emissive }),
      pieces.length
    );
    const transform = new Object3D();
    pieces.forEach(([position, scale, color, tilt = [0, 0, 0]], i) => {
      transform.position.set(...position);
      transform.scale.set(...scale);
      transform.rotation.set(...tilt);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, new Color(color));
    });
    onDestroy(() => {
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    return mesh;
  }

  function createVinylHead() {
    const head = new Group();
    const cocoa = '#753b24',
      espresso = '#542513',
      chestnut = '#884528';
    const resin: typeof parts = [
      [[0, -0.044, 0], [0.288, 0.234, 0.235], cocoa],
      // A scalloped topknot, with one curl falling forward.
      [[0, 0.164, -0.052], [0.267, 0.168, 0.222], cocoa],
      [[-0.042, 0.216, 0.083], [0.144, 0.133, 0.147], chestnut],
      [[0.105, 0.174, 0.105], [0.126, 0.116, 0.126], chestnut],
      [[-0.167, 0.151, 0.082], [0.112, 0.109, 0.121], cocoa],
      [[-0.035, 0.131, 0.18], [0.091, 0.073, 0.083], chestnut],
      // Smile, tongue and short two-lobed muzzle.
      [[0, -0.156, 0.218], [0.063, 0.049, 0.027], '#200c09'],
      [[0, -0.194, 0.237], [0.036, 0.044, 0.019], '#ff8077', [0, 0, -0.14]]
    ];
    const enamel: typeof parts = [[[0, -0.095, 0.287], [0.047, 0.031, 0.026], '#170b09']];
    const glints: typeof parts = [];
    for (const side of [-1, 1]) {
      const x = side * 0.133;
      resin.push(
        [[side * 0.267, 0.053, -0.033], [0.104, 0.156, 0.127], espresso, [0, 0, side * 0.28]],
        [[side * 0.312, -0.095, -0.01], [0.114, 0.151, 0.146], espresso],
        [[side * 0.31, -0.186, 0.02], [0.122, 0.114, 0.135], '#632d18'],
        [[side * 0.038, -0.126, 0.236], [0.059, 0.048, 0.051], '#ac623a']
      );
      enamel.push([[x, -0.044, 0.202], [0.076, 0.08, 0.052], '#100909']);
      glints.push([[x - 0.021, -0.019, 0.25], [0.017, 0.017, 0.009], '#ffffff']);
    }
    head.add(
      mould(resin, 0.39, '#260e05'),
      mould(enamel, 0.17, '#080302'),
      mould(glints, 0.25, '#ffffff')
    );
    return head;
  }

  const body = mould(parts, 0.48, '#1f0e06');
  const head = createVinylHead();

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
  onDestroy(() => label.dispose());
</script>

<T.Group
  scale={FIGURINE_HEIGHT * BOBBLEHEAD_SCALE}
  onclick={tap}
  onpointerenter={cursor.onPointerEnter}
  onpointerleave={cursor.onPointerLeave}
>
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
    <T is={head} position.y={0.39} rotation.x={-0.2} rotation.z={-0.07} />
  </T>
</T.Group>
