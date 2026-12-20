<script lang="ts">
  // Communications satellite: gold Kapton MLI octagonal bus, dual articulated
  // triple-junction solar array wings (slowly tracking around Y), deployed
  // high-gain parabolic dish with tripod feed horn, phased-array patch panel,
  // TT&C masts, star trackers, RCS pods, and apogee thruster bell.
  // Forward along +X. No lights of its own; root stays stationary.
  import { T, useTask } from '@threlte/core';
  import { Euler, Group, Quaternion, Vector3 } from 'three';
  import {
    createChamferedBoxGeometry,
    createChamferedRingGeometry,
    createMliTextures,
    createParabolicDishGeometry,
    createPhasedArrayTextures,
    createRadiatorTextures,
    createSolarCellTextures,
    createThrusterBellGeometry
  } from './satelliteGeometry';

  // Procedural geometry + textures, disposed on unmount
  const busGeo = createChamferedBoxGeometry(0.56, 0.54, 0.52, 0.08, 0.01);
  const busCollarGeo = createChamferedRingGeometry(0.585, 0.028, 0.545, 0.082, 0.032);
  const mainDishGeo = createParabolicDishGeometry(0.35, 0.095, 0.011, 48);
  const secDishGeo = createParabolicDishGeometry(0.155, 0.044, 0.008, 32);
  const nozzleGeo = createThrusterBellGeometry(0.032, 0.112, 0.22, 36);

  const mliTex = createMliTextures(17);
  const solarTex = createSolarCellTextures();
  const radTex = createRadiatorTextures();
  const patchTex = createPhasedArrayTextures();

  $effect(() => {
    return () => {
      busGeo.dispose();
      busCollarGeo.dispose();
      mainDishGeo.dispose();
      secDishGeo.dispose();
      nozzleGeo.dispose();
      mliTex.dispose();
      solarTex.dispose();
      radTex.dispose();
      patchTex.dispose();
    };
  });

  // Solar array layout (in local wing coordinates, +Y outward from SADA exit)
  const SADA_EXIT_Y = 0.345;
  const PANEL_W = 0.44;
  const PANEL_H = 0.24;
  const PANEL_T = 0.015;
  const PANEL_GAP = 0.022;
  const YOKE_TOP_Y = 0.185;
  const panelCentersY = [0, 1, 2].map(
    (i) => YOKE_TOP_Y + PANEL_GAP + PANEL_H * 0.5 + i * (PANEL_H + PANEL_GAP)
  );
  const WING_TIP_Y = YOKE_TOP_Y + 3 * (PANEL_GAP + PANEL_H);

  // Align a default +Y cylinder between two 3D points
  const up = new Vector3(0, 1, 0);
  function strutProps(a: [number, number, number], b: [number, number, number]) {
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

  // Yoke A-frame struts in wing-local space
  const yokeStruts = [
    strutProps([0, 0.02, 0], [-0.165, YOKE_TOP_Y, 0]),
    strutProps([0, 0.02, 0], [0.165, YOKE_TOP_Y, 0]),
    strutProps([0, 0.02, 0], [0, YOKE_TOP_Y, 0]),
    strutProps([-0.19, YOKE_TOP_Y, 0], [0.19, YOKE_TOP_Y, 0])
  ];

  // Main high-gain dish boom segments (bus +X shoulder → elbow → dish rear hub)
  const mainBoom1 = strutProps([0.27, 0.06, 0.12], [0.54, 0.08, 0.18]);
  const mainBoom2 = strutProps([0.54, 0.08, 0.18], [0.68, 0.13, 0.09]);
  const mainCoax1 = strutProps([0.27, 0.042, 0.135], [0.54, 0.062, 0.195]);
  const mainCoax2 = strutProps([0.54, 0.062, 0.195], [0.68, 0.112, 0.105]);

  // Main dish local tripod feed horn struts (+Z is dish boresight)
  const FEED_Z = 0.3;
  const tripodRadius = 0.275;
  const tripodRimZ = (tripodRadius / 0.35) ** 2 * 0.095;
  const mainTripod = [0, 1, 2].map((i) => {
    const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
    return strutProps(
      [Math.cos(ang) * tripodRadius, Math.sin(ang) * tripodRadius, tripodRimZ],
      [Math.cos(ang) * 0.022, Math.sin(ang) * 0.022, FEED_Z - 0.018]
    );
  });

  // Secondary dish boom & tripod
  const secBoom = strutProps([0.25, -0.15, 0.15], [0.46, -0.22, 0.27]);
  const secFeedZ = 0.14;
  const secTripod = [0, 1, 2].map((i) => {
    const ang = (i * Math.PI * 2) / 3;
    return strutProps(
      [Math.cos(ang) * 0.125, Math.sin(ang) * 0.125, 0.028],
      [Math.cos(ang) * 0.012, Math.sin(ang) * 0.012, secFeedZ - 0.01]
    );
  });

  // 4 corner longeron positions on chamfered bus
  const longPositions: [number, number][] = [
    [0.245, 0.225],
    [0.245, -0.225],
    [-0.245, 0.225],
    [-0.245, -0.225]
  ];

  // 4 aft RCS thruster quad pods
  const rcsPods: [number, number, number][] = [
    [-0.25, 0.21, 0.22],
    [-0.25, 0.21, -0.22],
    [-0.25, -0.21, 0.22],
    [-0.25, -0.21, -0.22]
  ];

  // Slow solar-array tracking around the Y drive axis
  const wingNorth = new Group();
  const wingSouth = new Group();
  let trackTime = 0;

  useTask((delta) => {
    trackTime += delta;
    // Gentle sun-tracking oscillation angled so rear sunlight rakes across frame edges & cell grids
    const angle = -0.68 + Math.sin(trackTime * 0.24) * 0.26;
    wingNorth.rotation.y = angle;
    wingSouth.rotation.y = angle;
  });
</script>

<!-- Main Spacecraft Bus (gold Kapton MLI octagonal core) -->
<T.Mesh geometry={busGeo}>
  <T.MeshStandardMaterial
    color="#fff8ea"
    map={mliTex.map}
    bumpMap={mliTex.bumpMap}
    bumpScale={0.025}
    roughnessMap={mliTex.roughnessMap}
    roughness={0.76}
    metalness={0.62}
  />
</T.Mesh>

<!-- Top and bottom structural titanium stiffening collars -->
<T.Mesh geometry={busCollarGeo} position={[0, 0.258, 0]}>
  <T.MeshStandardMaterial color="#667080" roughness={0.34} metalness={0.62} />
</T.Mesh>
<T.Mesh geometry={busCollarGeo} position={[0, -0.258, 0]}>
  <T.MeshStandardMaterial color="#667080" roughness={0.34} metalness={0.62} />
</T.Mesh>

<!-- Vertical corner longerons -->
{#each longPositions as [lx, lz], i (i)}
  <T.Mesh position={[lx, 0, lz]} rotation={[0, Math.PI / 4, 0]}>
    <T.BoxGeometry args={[0.028, 0.525, 0.028]} />
    <T.MeshStandardMaterial color="#737e90" roughness={0.3} metalness={0.66} />
  </T.Mesh>
{/each}

<!-- Thermal Radiator Panels (silver-white OSR mosaic on -Z and +Z faces) -->
{#each [-1, 1] as side (side)}
  <T.Group position={[0, 0, side * 0.264]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
    <T.Mesh>
      <T.BoxGeometry args={[0.38, 0.36, 0.016]} />
      <T.MeshStandardMaterial color="#4e5664" roughness={0.38} metalness={0.58} />
    </T.Mesh>
    <T.Mesh position={[0, 0, 0.009]}>
      <T.PlaneGeometry args={[0.345, 0.325]} />
      <T.MeshStandardMaterial
        color="#ffffff"
        map={radTex.map}
        bumpMap={radTex.bumpMap}
        bumpScale={0.006}
        roughnessMap={radTex.roughnessMap}
        roughness={0.7}
        metalness={0.22}
      />
    </T.Mesh>
    <!-- Subtle louver fins -->
    {#each [-0.11, -0.055, 0, 0.055, 0.11] as ly (ly)}
      <T.Mesh position={[0, ly, 0.012]} rotation={[0.18, 0, 0]}>
        <T.BoxGeometry args={[0.34, 0.007, 0.008]} />
        <T.MeshStandardMaterial color="#aeb8c4" roughness={0.32} metalness={0.48} />
      </T.Mesh>
    {/each}
  </T.Group>
{/each}

<!-- Phased-Array L/S-Band Connectivity Patch Panel (+X forward face) -->
<T.Group position={[0.292, -0.04, -0.07]} rotation={[0, Math.PI / 2, 0]}>
  <T.Mesh>
    <T.BoxGeometry args={[0.28, 0.29, 0.024]} />
    <T.MeshStandardMaterial color="#2b3038" roughness={0.4} metalness={0.72} />
  </T.Mesh>
  <T.Mesh position={[0, 0, 0.013]}>
    <T.PlaneGeometry args={[0.25, 0.26]} />
    <T.MeshStandardMaterial
      map={patchTex.map}
      bumpMap={patchTex.bumpMap}
      bumpScale={0.006}
      roughnessMap={patchTex.roughnessMap}
      roughness={0.42}
      metalness={0.62}
    />
  </T.Mesh>
</T.Group>

<!-- Star Trackers (angled optical baffles on +Y/-X shoulder) -->
<T.Group position={[-0.14, 0.27, 0.17]}>
  <T.Mesh>
    <T.BoxGeometry args={[0.11, 0.036, 0.09]} />
    <T.MeshStandardMaterial color="#353b45" roughness={0.42} metalness={0.7} />
  </T.Mesh>
  {#each [-0.03, 0.03] as ox, i (i)}
    <T.Group
      position={[ox, 0.025, 0]}
      rotation={[0.42, i === 0 ? -0.4 : 0.45, i === 0 ? 0.3 : -0.22]}
    >
      <T.Mesh position={[0, 0.04, 0]}>
        <T.CylinderGeometry args={[0.026, 0.018, 0.085, 16]} />
        <T.MeshStandardMaterial color="#464d58" roughness={0.34} metalness={0.72} />
      </T.Mesh>
      <T.Mesh position={[0, 0.082, 0]}>
        <T.CylinderGeometry args={[0.023, 0.023, 0.008, 16]} />
        <T.MeshStandardMaterial color="#090a0d" roughness={0.9} metalness={0.1} />
      </T.Mesh>
    </T.Group>
  {/each}
</T.Group>

<!-- TT&C Helical Antenna & Omni Whip Masts -->
<T.Group position={[0.21, 0.275, -0.18]} rotation={[-0.12, 0, -0.18]}>
  <T.Mesh position={[0, 0.09, 0]}>
    <T.CylinderGeometry args={[0.007, 0.009, 0.18, 10]} />
    <T.MeshStandardMaterial color="#6e7682" roughness={0.32} metalness={0.8} />
  </T.Mesh>
  <T.Mesh position={[0, 0.195, 0]}>
    <T.CylinderGeometry args={[0.018, 0.022, 0.075, 14]} />
    <T.MeshStandardMaterial color="#a6aebb" roughness={0.38} metalness={0.55} />
  </T.Mesh>
</T.Group>
<T.Group position={[-0.22, -0.27, -0.19]} rotation={[0.15, 0, 0.22]}>
  <T.Mesh position={[0, -0.14, 0]}>
    <T.CylinderGeometry args={[0.004, 0.007, 0.28, 8]} />
    <T.MeshStandardMaterial color="#8f98a4" roughness={0.28} metalness={0.82} />
  </T.Mesh>
  <T.Mesh position={[0, -0.285, 0]}>
    <T.SphereGeometry args={[0.012, 10, 10]} />
    <T.MeshStandardMaterial color="#c4ccd6" roughness={0.3} metalness={0.7} />
  </T.Mesh>
</T.Group>

<!-- Solar Array Drive Assemblies (SADA, fixed to bus) -->
{#each [-1, 1] as side (side)}
  <T.Group position={[0, side * 0.27, 0]}>
    <T.Mesh position={[0, side * 0.015, 0]}>
      <T.CylinderGeometry args={[0.072, 0.078, 0.032, 20]} />
      <T.MeshStandardMaterial color="#3c424c" roughness={0.36} metalness={0.76} />
    </T.Mesh>
    <T.Mesh position={[0, side * 0.052, 0]}>
      <T.CylinderGeometry args={[0.044, 0.05, 0.055, 20]} />
      <T.MeshStandardMaterial color="#58606c" roughness={0.3} metalness={0.82} />
    </T.Mesh>
  </T.Group>
{/each}

<!-- Articulated Solar Array Wings (+Y North and -Y South) -->
{#each [{ side: 1, key: 'north' }, { side: -1, key: 'south' }] as wing (wing.key)}
  {#snippet wingContent()}
    <!-- Drive shaft stub -->
    <T.Mesh position={[0, 0.015, 0]}>
      <T.CylinderGeometry args={[0.02, 0.022, 0.04, 14]} />
      <T.MeshStandardMaterial color="#737b86" roughness={0.28} metalness={0.84} />
    </T.Mesh>

    <!-- Triangular A-frame deployment yoke -->
    {#each yokeStruts as s, i (i)}
      <T.Mesh position={s.position} rotation={s.rotation}>
        <T.CylinderGeometry args={[0.0105, 0.0105, s.length, 10]} />
        <T.MeshStandardMaterial color="#8792a2" roughness={0.3} metalness={0.68} />
      </T.Mesh>
    {/each}

    <!-- 3 Articulated Solar Panels -->
    {#each panelCentersY as py, pi (pi)}
      <T.Group position={[0, py, 0]}>
        <!-- Rigid composite/aluminum perimeter frame -->
        <T.Mesh>
          <T.BoxGeometry args={[PANEL_W, PANEL_H, PANEL_T]} />
          <T.MeshStandardMaterial color="#4c5666" roughness={0.34} metalness={0.6} />
        </T.Mesh>
        <!-- Crisp beveled anodized aluminum edge trim rails on all 4 sides -->
        {#each [-1, 1] as ex (ex)}
          <T.Mesh position={[ex * (PANEL_W * 0.5 + 0.003), 0, 0]}>
            <T.BoxGeometry args={[0.0085, PANEL_H + 0.008, PANEL_T + 0.006]} />
            <T.MeshStandardMaterial color="#b4becd" roughness={0.26} metalness={0.54} />
          </T.Mesh>
        {/each}
        {#each [-1, 1] as ey (ey)}
          <T.Mesh position={[0, ey * (PANEL_H * 0.5 + 0.002), 0]}>
            <T.BoxGeometry args={[PANEL_W + 0.008, 0.0075, PANEL_T + 0.006]} />
            <T.MeshStandardMaterial color="#b4becd" roughness={0.26} metalness={0.54} />
          </T.Mesh>
        {/each}
        <!-- Front face (+Z): triple-junction GaAs solar cells -->
        <T.Mesh position={[0, 0, PANEL_T * 0.5 + 0.001]}>
          <T.PlaneGeometry args={[PANEL_W - 0.022, PANEL_H - 0.02]} />
          <T.MeshPhysicalMaterial
            color="#ffffff"
            map={solarTex.map}
            bumpMap={solarTex.bumpMap}
            bumpScale={0.006}
            roughnessMap={solarTex.roughnessMap}
            roughness={0.72}
            metalness={0.3}
            clearcoat={0.78}
            clearcoatRoughness={0.16}
          />
        </T.Mesh>
        <!-- Back face (-Z): graphite honeycomb + aluminum ribs -->
        <T.Mesh position={[0, 0, -(PANEL_T * 0.5 + 0.001)]} rotation={[0, Math.PI, 0]}>
          <T.PlaneGeometry args={[PANEL_W - 0.02, PANEL_H - 0.018]} />
          <T.MeshStandardMaterial color="#343c48" roughness={0.48} metalness={0.44} />
        </T.Mesh>
        {#each [-0.07, 0.07] as ry (ry)}
          <T.Mesh position={[0, ry, -(PANEL_T * 0.5 + 0.003)]}>
            <T.BoxGeometry args={[PANEL_W - 0.025, 0.011, 0.005]} />
            <T.MeshStandardMaterial color="#737e8e" roughness={0.34} metalness={0.62} />
          </T.Mesh>
        {/each}
        <!-- Central power harness conduit along spine -->
        <T.Mesh position={[0, 0, -(PANEL_T * 0.5 + 0.004)]}>
          <T.BoxGeometry args={[0.013, PANEL_H + PANEL_GAP * 0.6, 0.008]} />
          <T.MeshStandardMaterial color="#d49a38" roughness={0.36} metalness={0.64} />
        </T.Mesh>
      </T.Group>

      <!-- Hinge clevis knuckles bridging gap beneath each panel -->
      {#each [-0.155, 0.155] as hx (hx)}
        <T.Mesh
          position={[hx, py - PANEL_H * 0.5 - PANEL_GAP * 0.5, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <T.CylinderGeometry args={[0.011, 0.011, 0.032, 10]} />
          <T.MeshStandardMaterial color="#87909d" roughness={0.28} metalness={0.85} />
        </T.Mesh>
      {/each}
    {/each}

    <!-- Wingtip stiffener bar -->
    <T.Mesh position={[0, WING_TIP_Y + 0.009, 0]}>
      <T.BoxGeometry args={[PANEL_W * 0.72, 0.01, 0.018]} />
      <T.MeshStandardMaterial color="#6e7784" roughness={0.3} metalness={0.8} />
    </T.Mesh>
  {/snippet}

  {#if wing.side === 1}
    <T.Group position={[0, SADA_EXIT_Y, 0]}>
      <T is={wingNorth}>
        {@render wingContent()}
      </T>
    </T.Group>
  {:else}
    <T.Group position={[0, -SADA_EXIT_Y, 0]} rotation={[0, 0, Math.PI]}>
      <T is={wingSouth}>
        {@render wingContent()}
      </T>
    </T.Group>
  {/if}
{/each}

<!-- Main Deployed High-Gain Parabolic Dish (+X forward) -->
<!-- Bus boom flange -->
<T.Mesh position={[0.275, 0.06, 0.12]} rotation={[0, 0, Math.PI / 2]}>
  <T.CylinderGeometry args={[0.042, 0.046, 0.03, 18]} />
  <T.MeshStandardMaterial color="#3c424c" roughness={0.38} metalness={0.75} />
</T.Mesh>
<!-- Articulated boom struts & coax feed -->
{#each [mainBoom1, mainBoom2] as seg, i (i)}
  <T.Mesh position={seg.position} rotation={seg.rotation}>
    <T.CylinderGeometry args={[0.017, 0.017, seg.length, 12]} />
    <T.MeshStandardMaterial color="#58606d" roughness={0.34} metalness={0.78} />
  </T.Mesh>
{/each}
{#each [mainCoax1, mainCoax2] as seg, i (i)}
  <T.Mesh position={seg.position} rotation={seg.rotation}>
    <T.CylinderGeometry args={[0.005, 0.005, seg.length, 8]} />
    <T.MeshStandardMaterial color="#c48e32" roughness={0.38} metalness={0.78} />
  </T.Mesh>
{/each}
<!-- Boom elbow gimbal -->
<T.Mesh position={[0.54, 0.08, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
  <T.CylinderGeometry args={[0.028, 0.028, 0.048, 16]} />
  <T.MeshStandardMaterial color="#404650" roughness={0.34} metalness={0.8} />
</T.Mesh>

<!-- Dish assembly (angled forward and slightly toward viewer for iconic rim) -->
<T.Group position={[0.68, 0.13, 0.09]} rotation={[-0.22, 1.12, 0]}>
  <T.Mesh geometry={mainDishGeo}>
    <T.MeshStandardMaterial color="#cfd5dd" roughness={0.32} metalness={0.44} />
  </T.Mesh>
  <!-- Dark backing ring collar -->
  <T.Mesh position={[0, 0, -0.028]} rotation={[Math.PI / 2, 0, 0]}>
    <T.CylinderGeometry args={[0.088, 0.064, 0.042, 24]} />
    <T.MeshStandardMaterial color="#3c424c" roughness={0.38} metalness={0.76} />
  </T.Mesh>
  <!-- Tripod feed horn struts -->
  {#each mainTripod as s, i (i)}
    <T.Mesh position={s.position} rotation={s.rotation}>
      <T.CylinderGeometry args={[0.0068, 0.0068, s.length, 8]} />
      <T.MeshStandardMaterial color="#96a0ae" roughness={0.3} metalness={0.68} />
    </T.Mesh>
  {/each}
  <!-- Subreflector & focal feed horn -->
  <T.Mesh position={[0, 0, FEED_Z]} rotation={[Math.PI / 2, 0, 0]}>
    <T.CylinderGeometry args={[0.036, 0.018, 0.045, 18]} />
    <T.MeshStandardMaterial color="#2f343d" roughness={0.35} metalness={0.76} />
  </T.Mesh>
  <T.Mesh position={[0, 0, FEED_Z - 0.028]} rotation={[Math.PI / 2, 0, 0]}>
    <T.CylinderGeometry args={[0.044, 0.036, 0.014, 18]} />
    <T.MeshStandardMaterial color="#c48e32" roughness={0.32} metalness={0.82} />
  </T.Mesh>
</T.Group>

<!-- Secondary Offset Medium-Gain Dish -->
<T.Mesh position={secBoom.position} rotation={secBoom.rotation}>
  <T.CylinderGeometry args={[0.011, 0.011, secBoom.length, 10]} />
  <T.MeshStandardMaterial color="#555d69" roughness={0.36} metalness={0.76} />
</T.Mesh>
<T.Group position={[0.46, -0.22, 0.27]} rotation={[0.28, 0.92, 0]}>
  <T.Mesh geometry={secDishGeo}>
    <T.MeshStandardMaterial color="#b9c0c8" roughness={0.34} metalness={0.48} />
  </T.Mesh>
  {#each secTripod as s, i (i)}
    <T.Mesh position={s.position} rotation={s.rotation}>
      <T.CylinderGeometry args={[0.004, 0.004, s.length, 8]} />
      <T.MeshStandardMaterial color="#6e7784" roughness={0.35} metalness={0.76} />
    </T.Mesh>
  {/each}
  <T.Mesh position={[0, 0, secFeedZ]} rotation={[Math.PI / 2, 0, 0]}>
    <T.CylinderGeometry args={[0.019, 0.012, 0.024, 14]} />
    <T.MeshStandardMaterial color="#353b45" roughness={0.38} metalness={0.75} />
  </T.Mesh>
</T.Group>

<!-- Aft Propulsion Assembly (-X end) -->
<!-- Launch-vehicle adapter ring & separation clamp flange -->
<T.Group position={[-0.295, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
  <T.Mesh>
    <T.CylinderGeometry args={[0.175, 0.205, 0.055, 32]} />
    <T.MeshStandardMaterial color="#424954" roughness={0.36} metalness={0.78} />
  </T.Mesh>
  <T.Mesh position={[0, -0.025, 0]}>
    <T.CylinderGeometry args={[0.214, 0.214, 0.016, 32]} />
    <T.MeshStandardMaterial color="#6b7380" roughness={0.3} metalness={0.82} />
  </T.Mesh>
</T.Group>

<!-- Main apogee parabolic thruster bell -->
<T.Group position={[-0.32, 0, 0]}>
  <T.Mesh geometry={nozzleGeo}>
    <T.MeshStandardMaterial color="#39373f" roughness={0.36} metalness={0.74} />
  </T.Mesh>
  <!-- Circumferential stiffening bands on bell -->
  {#each [-0.09, -0.155] as rx, i (i)}
    <T.Mesh position={[rx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <T.CylinderGeometry
        args={[i === 0 ? 0.079 : 0.1, i === 0 ? 0.079 : 0.1, 0.008, 32, 1, true]}
      />
      <T.MeshStandardMaterial color="#706e7a" roughness={0.32} metalness={0.8} />
    </T.Mesh>
  {/each}
</T.Group>

<!-- Dual external titanium propellant/pressurant side bottles -->
{#each [-1, 1] as side (side)}
  <T.Group position={[-0.325, side * 0.165, -0.115]} rotation={[0, 0, Math.PI / 2]}>
    <T.Mesh>
      <T.CapsuleGeometry args={[0.044, 0.048, 8, 16]} />
      <T.MeshStandardMaterial color="#646c78" roughness={0.32} metalness={0.78} />
    </T.Mesh>
    <T.Mesh position={[0, 0.02, 0]}>
      <T.CylinderGeometry args={[0.047, 0.047, 0.012, 16]} />
      <T.MeshStandardMaterial color="#2a2f37" roughness={0.44} metalness={0.7} />
    </T.Mesh>
  </T.Group>
{/each}

<!-- 4 Corner RCS Thruster Quad Pods -->
{#each rcsPods as [px, py, pz], i (i)}
  <T.Group position={[px, py, pz]}>
    <T.Mesh>
      <T.BoxGeometry args={[0.068, 0.048, 0.048]} />
      <T.MeshStandardMaterial color="#3c424c" roughness={0.4} metalness={0.72} />
    </T.Mesh>
    <!-- Two angled micro-nozzles per pod -->
    <T.Mesh
      position={[-0.036, Math.sign(py) * 0.016, Math.sign(pz) * 0.018]}
      rotation={[Math.sign(pz) * 0.85, 0, Math.PI / 2]}
    >
      <T.ConeGeometry args={[0.012, 0.03, 12]} />
      <T.MeshStandardMaterial color="#686f7a" roughness={0.32} metalness={0.8} />
    </T.Mesh>
    <T.Mesh
      position={[-0.024, Math.sign(py) * 0.034, Math.sign(pz) * 0.008]}
      rotation={[0, 0, Math.sign(py) > 0 ? 0 : Math.PI]}
    >
      <T.ConeGeometry args={[0.01, 0.026, 12]} />
      <T.MeshStandardMaterial color="#686f7a" roughness={0.32} metalness={0.8} />
    </T.Mesh>
  </T.Group>
{/each}
