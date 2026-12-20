<script lang="ts">
  // Desk guitar figurine on a small display stand.
  // Contract: renders standing on the desk with its base at the origin (y=0),
  // about FIGURINE_HEIGHT tall, front facing +Z (toward the viewer).
  // Lit materials only; no lights of its own.
  // Generic original double-cutaway design (no trademarked inlays, headstock
  // outline, or logos).
  import { T } from '@threlte/core';
  import { Euler, Quaternion, Vector3 } from 'three';
  import { FIGURINE_HEIGHT } from './layout';
  import {
    GUITAR_BRIDGE_Y,
    GUITAR_END_W,
    GUITAR_FRET_24_Y,
    GUITAR_HEADSTOCK_ANGLE,
    GUITAR_HEADSTOCK_LEN,
    GUITAR_NUT_W,
    GUITAR_NUT_Y,
    GUITAR_SCALE,
    createBindingGeometry,
    createBodyBackGeometry,
    createCarvedTopGeometry,
    createCharcoalFlameTextures,
    createCradleArmGeometry,
    createFretboardGeometry,
    createFretboardTexture,
    createHeadstockGeometry,
    createHumbuckerCoverGeometry,
    createKnobTopTexture,
    createNaturalWoodTexture,
    createNeckBackGeometry,
    createNeckYokeGeometry,
    createPickupRingGeometry,
    createStandBaseGeometry,
    createStandSpineGeometry
  } from './figurineGeometry';

  // Procedural geometry + textures, disposed on unmount
  const carvedTopGeo = createCarvedTopGeometry();
  const bodyBackGeo = createBodyBackGeometry();
  const bindingGeo = createBindingGeometry();
  const neckBackGeo = createNeckBackGeometry();
  const fretboardGeo = createFretboardGeometry();
  const headstockGeo = createHeadstockGeometry();
  const pickupRingGeo = createPickupRingGeometry();
  const humbuckerGeo = createHumbuckerCoverGeometry();
  const standBaseGeo = createStandBaseGeometry();
  const standSpineGeo = createStandSpineGeometry();
  const cradleArmL = createCradleArmGeometry(-1);
  const cradleArmR = createCradleArmGeometry(1);
  const neckYokeGeo = createNeckYokeGeometry();

  const flameTex = createCharcoalFlameTextures();
  const woodTex = createNaturalWoodTexture();
  const boardTex = createFretboardTexture();
  const knobTex = createKnobTopTexture();

  $effect(() => {
    return () => {
      carvedTopGeo.dispose();
      bodyBackGeo.dispose();
      bindingGeo.dispose();
      neckBackGeo.dispose();
      fretboardGeo.dispose();
      headstockGeo.dispose();
      pickupRingGeo.dispose();
      humbuckerGeo.dispose();
      standBaseGeo.dispose();
      standSpineGeo.dispose();
      cradleArmL.dispose();
      cradleArmR.dispose();
      neckYokeGeo.dispose();
      flameTex.dispose();
      woodTex.dispose();
      boardTex.dispose();
      knobTex.dispose();
    };
  });

  // Orient guitar on the stand: gentle backward tilt, base nested in front cradle arms
  // Total unscaled guitar tip height from bottom rim (0) = GUITAR_NUT_Y + HEAD_LEN*cos(angle)
  const TILT_X = -0.175; // ~10° leaned back against neck yoke
  const GUITAR_Y_OFFSET = 0.029; // lifts bottom rim cleanly into cradle arms
  const GUITAR_Z_OFFSET = 0.017;
  const RAW_TIP_Y =
    GUITAR_Y_OFFSET +
    (GUITAR_NUT_Y + GUITAR_HEADSTOCK_LEN * Math.cos(GUITAR_HEADSTOCK_ANGLE)) * Math.cos(TILT_X);
  const SCALE_FIT = FIGURINE_HEIGHT / RAW_TIP_Y;

  // Fret positions (exact equal-temperament scale math)
  const FRETS = Array.from({ length: 24 }, (_, idx) => {
    const n = idx + 1;
    const y = GUITAR_NUT_Y - GUITAR_SCALE * (1 - Math.pow(2, -n / 12));
    const t = (y - GUITAR_FRET_24_Y) / (GUITAR_NUT_Y - GUITAR_FRET_24_Y);
    const width = GUITAR_END_W * (1 - t) + GUITAR_NUT_W * t;
    return { n, y, width: width - 0.0006 };
  });

  // Plain pearloid dot inlays (no trademarked bird shapes)
  const DOT_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
  const dots: { x: number; y: number; r: number }[] = [];
  for (const n of DOT_FRETS) {
    const yHigh =
      n === 1 ? GUITAR_NUT_Y : GUITAR_NUT_Y - GUITAR_SCALE * (1 - Math.pow(2, -(n - 1) / 12));
    const yLow = GUITAR_NUT_Y - GUITAR_SCALE * (1 - Math.pow(2, -n / 12));
    const yMid = (yHigh + yLow) * 0.5;
    const r = n >= 19 ? 0.0011 : 0.00135;
    if (n === 12 || n === 24) {
      const spread = n === 12 ? 0.0044 : 0.0052;
      dots.push({ x: -spread, y: yMid, r }, { x: spread, y: yMid, r });
    } else {
      dots.push({ x: 0, y: yMid, r });
    }
  }

  // Humbucker pickups (neck + bridge) matching reference layout
  const PICKUPS = [
    {
      name: 'bridge',
      y: 0.082,
      ringZ: 0.0192,
      coverZ: 0.0188,
      poleOffset: -0.0029,
      ringDepth: 0.0046
    },
    { name: 'neck', y: 0.118, ringZ: 0.0186, coverZ: 0.0182, poleOffset: 0.0029, ringDepth: 0.0041 }
  ];
  const POLE_XS = [-0.0095, -0.0057, -0.0019, 0.0019, 0.0057, 0.0095];

  // Three speed knobs on lower treble bout (matching reference photo triangle)
  const KNOBS: [number, number, number][] = [
    [0.031, 0.068, 0.0191], // volume near bridge pickup
    [0.019, 0.033, 0.0185], // lower center knob
    [0.041, 0.044, 0.0181] // lower outer treble knob
  ];

  // 3+3 symmetric headstock tuners (positions in headstock-local space, nut at y=0)
  const TUNERS: { side: -1 | 1; x: number; y: number }[] = [
    { side: -1, x: -0.0095, y: 0.021 },
    { side: -1, x: -0.0102, y: 0.036 },
    { side: -1, x: -0.0092, y: 0.051 },
    { side: 1, x: 0.0095, y: 0.021 },
    { side: 1, x: 0.0102, y: 0.036 },
    { side: 1, x: 0.0092, y: 0.051 }
  ];

  // String alignment helper: cylinder (+Y) between two 3D points
  const up = new Vector3(0, 1, 0);
  function segment(a: [number, number, number], b: [number, number, number]) {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    const mid = va.clone().add(vb).multiplyScalar(0.5);
    const q = new Quaternion().setFromUnitVectors(up, dir.normalize());
    const e = new Euler().setFromQuaternion(q);
    return {
      position: [mid.x, mid.y, mid.z] as [number, number, number],
      rotation: [e.x, e.y, e.z] as [number, number, number],
      length: len
    };
  }

  // Convert headstock-local post tip into guitar-local coordinates (for upper string span)
  function headstockToGuitar(hx: number, hy: number, hz: number): [number, number, number] {
    const c = Math.cos(-GUITAR_HEADSTOCK_ANGLE);
    const s = Math.sin(-GUITAR_HEADSTOCK_ANGLE);
    // Rotate around X axis pivoted at (0, GUITAR_NUT_Y, 0.0235)
    const ry = hy * c - hz * s;
    const rz = hy * s + hz * c;
    return [hx, GUITAR_NUT_Y + ry, 0.0235 + rz];
  }

  // Map 6 strings (low E at -X to high E at +X) to the 3+3 tuning posts
  const STRING_POSTS = [TUNERS[0], TUNERS[1], TUNERS[2], TUNERS[5], TUNERS[4], TUNERS[3]];
  const STRING_RADII = [0.00046, 0.00041, 0.00037, 0.00032, 0.00028, 0.00025];

  const strings = [0, 1, 2, 3, 4, 5].map((i) => {
    const t = i / 5 - 0.5;
    const xBridge = t * 0.0195;
    const xNut = t * (GUITAR_NUT_W - 0.0038);
    const post = STRING_POSTS[i];
    const main = segment([xBridge, GUITAR_BRIDGE_Y, 0.0258], [xNut, GUITAR_NUT_Y, 0.0249]);
    const headEnd = headstockToGuitar(post.x - post.side * 0.001, post.y, 0.0017);
    const fan = segment([xNut, GUITAR_NUT_Y, 0.0249], headEnd);
    return { main, fan, radius: STRING_RADII[i] };
  });

  // Ring corner screw offsets (tiny chrome fasteners)
  const RING_SCREWS: [number, number][] = [
    [-0.0158, -0.0068],
    [0.0158, -0.0068],
    [-0.0158, 0.0068],
    [0.0158, 0.0068]
  ];
</script>

<T.Group scale={SCALE_FIT}>
  <!-- ==================== DISPLAY STAND ==================== -->
  <T.Group>
    <!-- Weighted matte anodized base resting flat at y = 0 -->
    <T.Mesh geometry={standBaseGeo}>
      <T.MeshStandardMaterial color="#181a1f" roughness={0.48} metalness={0.72} />
    </T.Mesh>
    <!-- Subtle brushed metallic trim ring / collar where spine enters base -->
    <T.Mesh position={[0, 0.011, -0.048]}>
      <T.CylinderGeometry args={[0.0075, 0.0095, 0.008, 24]} />
      <T.MeshStandardMaterial color="#8d9198" roughness={0.32} metalness={0.85} />
    </T.Mesh>
    <!-- Curved rear tubular spine -->
    <T.Mesh geometry={standSpineGeo}>
      <T.MeshStandardMaterial color="#20232a" roughness={0.38} metalness={0.78} />
    </T.Mesh>
    <!-- Cushioned rear neck yoke -->
    <T.Mesh geometry={neckYokeGeo}>
      <T.MeshStandardMaterial color="#141518" roughness={0.92} metalness={0.05} />
    </T.Mesh>
    <!-- Front lower-bout cradle arms -->
    <T.Mesh geometry={cradleArmL}>
      <T.MeshStandardMaterial color="#20232a" roughness={0.38} metalness={0.78} />
    </T.Mesh>
    <T.Mesh geometry={cradleArmR}>
      <T.MeshStandardMaterial color="#20232a" roughness={0.38} metalness={0.78} />
    </T.Mesh>
    <!-- Soft dark cushion sleeves on cradle tips -->
    {#each [-1, 1] as side (side)}
      <T.Mesh position={[side * 0.035, 0.029, 0.034]} rotation.x={0.42}>
        <T.CylinderGeometry args={[0.0044, 0.0044, 0.014, 14]} />
        <T.MeshStandardMaterial color="#121316" roughness={0.94} metalness={0.02} />
      </T.Mesh>
    {/each}
  </T.Group>

  <!-- ==================== GUITAR ==================== -->
  <T.Group position={[0, GUITAR_Y_OFFSET, GUITAR_Z_OFFSET]} rotation.x={TILT_X}>
    <!-- Body back & sides (deep satin-gloss dark charcoal-mahogany) -->
    <T.Mesh geometry={bodyBackGeo}>
      <T.MeshPhysicalMaterial
        color="#121317"
        roughness={0.42}
        metalness={0.04}
        clearcoat={0.45}
        clearcoatRoughness={0.32}
        envMapIntensity={0.65}
      />
    </T.Mesh>

    <!-- Cream perimeter binding along top edge -->
    <T.Mesh geometry={bindingGeo}>
      <T.MeshStandardMaterial color="#efe3c4" roughness={0.34} metalness={0.0} />
    </T.Mesh>

    <!-- Carved arch top: glossy charcoal/black bookmatched flame maple -->
    <T.Mesh geometry={carvedTopGeo}>
      <T.MeshPhysicalMaterial
        color="#ffffff"
        map={flameTex.map}
        roughnessMap={flameTex.roughnessMap}
        bumpMap={flameTex.bumpMap}
        bumpScale={0.00055}
        roughness={0.26}
        metalness={0.08}
        clearcoat={1.0}
        clearcoatRoughness={0.05}
        envMapIntensity={1.45}
      />
    </T.Mesh>

    <!-- Neck back (natural warm wood D-profile) -->
    <T.Mesh geometry={neckBackGeo}>
      <T.MeshPhysicalMaterial
        color="#ffffff"
        map={woodTex.map}
        roughness={0.36}
        metalness={0.02}
        clearcoat={0.45}
        clearcoatRoughness={0.22}
      />
    </T.Mesh>

    <!-- Dark rosewood/ebony fretboard -->
    <T.Mesh geometry={fretboardGeo}>
      <T.MeshStandardMaterial
        color="#ffffff"
        map={boardTex.map}
        roughness={0.58}
        metalness={0.04}
      />
    </T.Mesh>

    <!-- 24 nickel-silver frets -->
    {#each FRETS as f (f.n)}
      <T.Mesh position={[0, f.y, 0.0241]} rotation.z={Math.PI / 2}>
        <T.CylinderGeometry args={[0.00038, 0.00038, f.width, 8]} />
        <T.MeshStandardMaterial color="#d8dadc" roughness={0.24} metalness={0.92} />
      </T.Mesh>
    {/each}

    <!-- Plain pearloid dot inlays -->
    {#each dots as d, idx (idx)}
      <T.Mesh position={[d.x, d.y, 0.02405]} rotation.x={Math.PI / 2}>
        <T.CylinderGeometry args={[d.r, d.r, 0.0003, 14]} />
        <T.MeshStandardMaterial color="#e3dccb" roughness={0.28} metalness={0.12} />
      </T.Mesh>
    {/each}

    <!-- Cream slotted nut -->
    <T.Mesh position={[0, GUITAR_NUT_Y, 0.0239]}>
      <T.BoxGeometry args={[GUITAR_NUT_W + 0.0004, 0.0021, 0.0022]} />
      <T.MeshStandardMaterial color="#e5dac0" roughness={0.42} metalness={0.02} />
    </T.Mesh>

    <!-- Generic symmetric 3+3 headstock (natural wood, tilted back) -->
    <T.Group position={[0, GUITAR_NUT_Y, 0.0235]} rotation.x={-GUITAR_HEADSTOCK_ANGLE}>
      <T.Mesh geometry={headstockGeo}>
        <T.MeshPhysicalMaterial
          color="#ffffff"
          map={woodTex.map}
          roughness={0.34}
          metalness={0.02}
          clearcoat={0.55}
          clearcoatRoughness={0.18}
        />
      </T.Mesh>

      <!-- Blank dark truss-rod cover (flat subtle bevel, no logo or text) -->
      <T.Mesh position={[0, 0.0115, 0.0005]}>
        <T.BoxGeometry args={[0.0068, 0.016, 0.0008]} />
        <T.MeshStandardMaterial color="#181a1f" roughness={0.38} metalness={0.08} />
      </T.Mesh>

      <!-- 6 tuning machines (3+3) -->
      {#each TUNERS as tuner, idx (idx)}
        <!-- Front hex bushing -->
        <T.Mesh position={[tuner.x, tuner.y, 0.0007]} rotation.x={Math.PI / 2}>
          <T.CylinderGeometry args={[0.0022, 0.0024, 0.0014, 6]} />
          <T.MeshStandardMaterial color="#d2d5d9" roughness={0.22} metalness={0.94} />
        </T.Mesh>
        <!-- String capstan post -->
        <T.Mesh position={[tuner.x, tuner.y, 0.0022]} rotation.x={Math.PI / 2}>
          <T.CylinderGeometry args={[0.0012, 0.0012, 0.0038, 12]} />
          <T.MeshStandardMaterial color="#dee0e4" roughness={0.18} metalness={0.96} />
        </T.Mesh>
        <!-- Rear gear housing -->
        <T.Mesh position={[tuner.x, tuner.y, -0.0086]} rotation.x={Math.PI / 2}>
          <T.CylinderGeometry args={[0.0034, 0.0034, 0.0044, 14]} />
          <T.MeshStandardMaterial color="#c9ccd1" roughness={0.26} metalness={0.92} />
        </T.Mesh>
        <!-- Stem shaft extending to side -->
        <T.Mesh
          position={[tuner.x + tuner.side * 0.0068, tuner.y, -0.0082]}
          rotation.z={Math.PI / 2}
        >
          <T.CylinderGeometry args={[0.001, 0.001, 0.0115, 10]} />
          <T.MeshStandardMaterial color="#d8dade" roughness={0.2} metalness={0.94} />
        </T.Mesh>
        <!-- Kidney/oval tuning button -->
        <T.Mesh
          position={[tuner.x + tuner.side * 0.0128, tuner.y, -0.0082]}
          scale={[0.55, 1.0, 0.72]}
        >
          <T.SphereGeometry args={[0.0044, 12, 10]} />
          <T.MeshStandardMaterial color="#dfe1e5" roughness={0.16} metalness={0.95} />
        </T.Mesh>
      {/each}
    </T.Group>

    <!-- Covered humbuckers with cream mounting rings -->
    {#each PICKUPS as p (p.name)}
      <T.Group position={[0, p.y, 0]}>
        <!-- Cream bezel ring -->
        <T.Mesh
          geometry={pickupRingGeo}
          position={[0, 0, p.ringZ]}
          scale={[1, 1, p.ringDepth / 0.0044]}
        >
          <T.MeshStandardMaterial color="#eadfc2" roughness={0.38} metalness={0.02} />
        </T.Mesh>
        <!-- Covered chrome humbucker -->
        <T.Mesh geometry={humbuckerGeo} position={[0, 0, p.coverZ]}>
          <T.MeshStandardMaterial
            color="#e2e5ea"
            roughness={0.24}
            metalness={0.86}
            envMapIntensity={1.8}
          />
        </T.Mesh>
        <!-- 6 pole-piece screws along outer bobbin -->
        {#each POLE_XS as px (px)}
          <T.Mesh position={[px, p.poleOffset, p.coverZ + 0.006]} rotation.x={Math.PI / 2}>
            <T.CylinderGeometry args={[0.00085, 0.00085, 0.0008, 10]} />
            <T.MeshStandardMaterial color="#b9bdc2" roughness={0.22} metalness={0.95} />
          </T.Mesh>
        {/each}
        <!-- 4 tiny corner mounting screws on cream ring -->
        {#each RING_SCREWS as [sx, sy] (`${sx},${sy}`)}
          <T.Mesh position={[sx, sy, p.ringZ + p.ringDepth + 0.0004]} rotation.x={Math.PI / 2}>
            <T.CylinderGeometry args={[0.0006, 0.0006, 0.0006, 8]} />
            <T.MeshStandardMaterial color="#cfd2d6" roughness={0.25} metalness={0.92} />
          </T.Mesh>
        {/each}
      </T.Group>
    {/each}

    <!-- Wraparound-style bridge (two slotted studs + sculpted compensated bar) -->
    <T.Group position={[0, GUITAR_BRIDGE_Y, 0]}>
      <!-- Two mounting studs -->
      {#each [-0.0155, 0.0155] as sx (sx)}
        <T.Mesh position={[sx, 0, 0.0218]} rotation.x={Math.PI / 2}>
          <T.CylinderGeometry args={[0.0029, 0.0029, 0.0056, 16]} />
          <T.MeshStandardMaterial color="#d8dadd" roughness={0.18} metalness={0.95} />
        </T.Mesh>
        <!-- Slotted top cap -->
        <T.Mesh position={[sx, 0, 0.0247]}>
          <T.BoxGeometry args={[0.0052, 0.0007, 0.0006]} />
          <T.MeshStandardMaterial color="#2a2d33" roughness={0.7} metalness={0.4} />
        </T.Mesh>
      {/each}
      <!-- Main wraparound bridge bar -->
      <T.Mesh position={[0, -0.0006, 0.0226]} scale={[1, 0.62, 0.72]}>
        <T.BoxGeometry args={[0.0355, 0.0096, 0.0068]} />
        <T.MeshStandardMaterial
          color="#e2e5ea"
          roughness={0.22}
          metalness={0.88}
          envMapIntensity={1.85}
        />
      </T.Mesh>
      <!-- Compensated intonation saddle ridge -->
      <T.Mesh position={[0, 0.0006, 0.0252]} rotation.z={0.04}>
        <T.BoxGeometry args={[0.026, 0.0018, 0.0014]} />
        <T.MeshStandardMaterial color="#e6e8ec" roughness={0.14} metalness={0.96} />
      </T.Mesh>
      <!-- Rear rounded wrap lip -->
      <T.Mesh position={[0, -0.0036, 0.0224]} rotation.z={Math.PI / 2}>
        <T.CylinderGeometry args={[0.0026, 0.0026, 0.035, 16]} />
        <T.MeshStandardMaterial color="#cfd2d7" roughness={0.18} metalness={0.94} />
      </T.Mesh>
    </T.Group>

    <!-- Three black speed knobs -->
    {#each KNOBS as [kx, ky, kz], idx (idx)}
      <T.Group position={[kx, ky, kz]}>
        <!-- Flared translucent-black knob skirt -->
        <T.Mesh position={[0, 0, 0.0028]} rotation.x={Math.PI / 2}>
          <T.CylinderGeometry args={[0.0048, 0.0059, 0.0054, 24]} />
          <T.MeshPhysicalMaterial
            color="#111215"
            roughness={0.16}
            metalness={0.08}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
          />
        </T.Mesh>
        <!-- Top cap with subtle tick marks -->
        <T.Mesh position={[0, 0, 0.0056]} rotation.x={Math.PI / 2}>
          <T.CylinderGeometry args={[0.0047, 0.0047, 0.0004, 24]} />
          <T.MeshPhysicalMaterial
            color="#ffffff"
            map={knobTex.map}
            roughness={0.18}
            metalness={0.1}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
          />
        </T.Mesh>
      </T.Group>
    {/each}

    <!-- Strap buttons (bottom tail + upper bass horn) -->
    <T.Mesh position={[0, -0.0022, 0.0085]}>
      <T.CylinderGeometry args={[0.0024, 0.0014, 0.0046, 14]} />
      <T.MeshStandardMaterial color="#d9dbdf" roughness={0.18} metalness={0.95} />
    </T.Mesh>
    <T.Mesh position={[-0.045, 0.175, 0.009]} rotation.z={0.28}>
      <T.CylinderGeometry args={[0.0023, 0.0014, 0.0044, 14]} />
      <T.MeshStandardMaterial color="#d9dbdf" roughness={0.18} metalness={0.95} />
    </T.Mesh>

    <!-- Six steel/nickel strings spanning bridge -> nut -> 3+3 tuners -->
    {#each strings as s, idx (idx)}
      <T.Mesh position={s.main.position} rotation={s.main.rotation}>
        <T.CylinderGeometry args={[s.radius, s.radius, s.main.length, 6]} />
        <T.MeshStandardMaterial
          color="#e4e7ec"
          roughness={0.18}
          metalness={0.95}
          envMapIntensity={1.6}
        />
      </T.Mesh>
      <T.Mesh position={s.fan.position} rotation={s.fan.rotation}>
        <T.CylinderGeometry args={[s.radius * 0.92, s.radius * 0.92, s.fan.length, 6]} />
        <T.MeshStandardMaterial color="#d9dce2" roughness={0.22} metalness={0.94} />
      </T.Mesh>
    {/each}
  </T.Group>
</T.Group>
