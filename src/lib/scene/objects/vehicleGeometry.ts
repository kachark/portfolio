import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  LatheGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3
} from 'three';

type Vec3 = [number, number, number];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Helper to accumulate flat-shaded triangles with planar UVs and guaranteed
 * outward-facing normals (verified against a hint vector).
 */
class FacetBuilder {
  private positions: number[] = [];
  private uvs: number[] = [];

  tri(a: Vec3, b: Vec3, c: Vec3, outHint?: Vec3): void {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const vc = new Vector3(...c);
    const n = vb.clone().sub(va).cross(vc.clone().sub(va));
    if (n.lengthSq() < 1e-12) return;

    const p1 = a;
    let p2 = b;
    let p3 = c;
    if (outHint) {
      const h = new Vector3(...outHint);
      if (n.dot(h) < 0) {
        p2 = c;
        p3 = b;
      }
    }
    this.positions.push(...p1, ...p2, ...p3);
    // Box-ish projection blend so both top/bottom TPS and side facets receive clean UVs
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    for (const p of [p1, p2, p3]) {
      if (ay >= ax && ay >= az) {
        this.uvs.push((p[0] + 1.0) / 2.2, (p[2] + 0.9) / 1.8);
      } else if (az >= ax) {
        this.uvs.push((p[0] + 1.0) / 2.2, (p[1] + 0.5) / 1.1);
      } else {
        this.uvs.push((p[2] + 0.8) / 1.6, (p[1] + 0.5) / 1.1);
      }
    }
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, outHint?: Vec3): void {
    this.tri(a, b, c, outHint);
    this.tri(a, c, d, outHint);
  }

  triSym(a: Vec3, b: Vec3, c: Vec3, outHint: Vec3): void {
    this.tri(a, b, c, outHint);
    this.tri(
      [a[0], a[1], -a[2]],
      [b[0], b[1], -b[2]],
      [c[0], c[1], -c[2]],
      [outHint[0], outHint[1], -outHint[2]]
    );
  }

  quadSym(a: Vec3, b: Vec3, c: Vec3, d: Vec3, outHint: Vec3): void {
    this.triSym(a, b, c, outHint);
    this.triSym(a, c, d, outHint);
  }

  /**
   * Builds a narrow beveled edge cap along segment a→b so backlit low-observable
   * chines catch crisp continuous rim specular highlights from any viewing angle.
   */
  edgeBevelSym(a: Vec3, b: Vec3, halfWidth: number, halfHeight: number, outHint: Vec3): void {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const dir = vb.clone().sub(va).normalize();
    const up = new Vector3(0, 1, 0);
    let side = dir.clone().cross(up);
    if (side.lengthSq() < 0.02) side = new Vector3(0, 0, 1);
    else side.normalize();

    const hint = new Vector3(...outHint).normalize();
    if (side.dot(hint) < 0) side.negate();

    const offset = (p: Vector3, s: number, h: number): Vec3 => [
      p.x + side.x * s,
      p.y + h,
      p.z + side.z * s
    ];

    const aOuter = offset(va, halfWidth, 0);
    const bOuter = offset(vb, halfWidth, 0);
    const aTop = offset(va, -halfWidth * 0.65, halfHeight);
    const bTop = offset(vb, -halfWidth * 0.65, halfHeight);
    const aBot = offset(va, -halfWidth * 0.65, -halfHeight);
    const bBot = offset(vb, -halfWidth * 0.65, -halfHeight);

    this.quadSym(aOuter, bOuter, bTop, aTop, [hint.x * 0.55, 0.82, hint.z * 0.55]);
    this.quadSym(aOuter, aBot, bBot, bOuter, [hint.x * 0.55, -0.82, hint.z * 0.55]);
  }

  /** Single non-overlapping centerline ridge cap along z = 0. */
  centerSpineBevel(a: Vec3, b: Vec3, halfWidth: number, height: number): void {
    const aL: Vec3 = [a[0], a[1] - height * 0.25, -halfWidth];
    const aR: Vec3 = [a[0], a[1] - height * 0.25, halfWidth];
    const aT: Vec3 = [a[0], a[1] + height, 0];
    const bL: Vec3 = [b[0], b[1] - height * 0.25, -halfWidth];
    const bR: Vec3 = [b[0], b[1] - height * 0.25, halfWidth];
    const bT: Vec3 = [b[0], b[1] + height, 0];
    this.quad(aT, bT, bR, aR, [0, 0.75, 0.65]);
    this.quad(aT, aL, bL, bT, [0, 0.75, -0.65]);
  }

  build(): BufferGeometry {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2));
    geo.computeVertexNormals();
    return geo;
  }
}

/**
 * Double-walled parabolic Rao rocket nozzle pointing along -X from throat (x=0).
 */
export function createOrbitalNozzleGeometry(
  throatR: number,
  exitR: number,
  length: number,
  radialSegments = 32
): BufferGeometry {
  const steps = 12;
  const wall = Math.max(0.005, exitR * 0.075);
  const pts: Vector2[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push(new Vector2(throatR + (exitR - throatR) * Math.pow(t, 0.74), -t * length));
  }
  pts.push(new Vector2(exitR + wall * 1.4, -length));
  pts.push(new Vector2(exitR + wall * 1.4, -length + wall * 1.7));
  pts.push(new Vector2(exitR + wall * 0.7, -length + wall * 2.2));
  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    pts.push(new Vector2(throatR + (exitR - throatR) * Math.pow(t, 0.74) + wall, -t * length));
  }
  pts.push(new Vector2(throatR * 0.6, 0));

  const geo = new LatheGeometry(pts, radialSegments);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Open tapered exhaust plume shell extending from x=0 to x=-length along -X.
 * UVs: u = around circumference, v = 0 at exit → 1 at tip.
 */
export function createPlumeGeometry(
  baseR: number,
  tipR: number,
  length: number,
  radialSegments = 28
): BufferGeometry {
  const rings = 8;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= rings; iy++) {
    const v = iy / rings;
    const x = -v * length;
    // Slight parabolic pinch toward the tip
    const r = baseR + (tipR - baseR) * Math.pow(v, 0.85);
    for (let ix = 0; ix <= radialSegments; ix++) {
      const u = ix / radialSegments;
      const theta = u * Math.PI * 2;
      const cy = Math.cos(theta);
      const cz = Math.sin(theta);
      positions.push(x, cy * r, cz * r);
      normals.push(0.12, cy, cz);
      uvs.push(u, v);
    }
  }
  const stride = radialSegments + 1;
  for (let iy = 0; iy < rings; iy++) {
    for (let ix = 0; ix < radialSegments; ix++) {
      const a = iy * stride + ix;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b, b, d, c);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface VehicleGeometries {
  hull: BufferGeometry;
  noseCap: BufferGeometry;
  edgeTrim: BufferGeometry;
  bayPanels: BufferGeometry;
  sensorWindow: BufferGeometry;
  mainNozzle: BufferGeometry;
  auxNozzle: BufferGeometry;
  mainPlume: BufferGeometry;
  auxPlume: BufferGeometry;
  dispose: () => void;
}

/**
 * Builds an original, unmarked, low-observable faceted orbital spacecraft /
 * compact lifting-body spaceplane. Forward along +X, dorsal up +Y, span ±Z.
 * Solid hull bounds: X ∈ [-1.02, +1.18], Z ∈ [-0.74, +0.74], Y ∈ [-0.225, +0.455].
 */
export function createVehicleGeometries(): VehicleGeometries {
  const hull = new FacetBuilder();
  const noseCap = new FacetBuilder();

  // --- Blunted Faceted Thermal Nose Cap (Station 0 → Station 1) ---
  const S0_D: Vec3 = [1.18, 0.052, 0.0];
  const S0_R: Vec3 = [1.18, 0.032, 0.068];
  const S0_C: Vec3 = [1.18, -0.024, 0.088];
  const S0_K: Vec3 = [1.18, -0.068, 0.062];
  const S0_B: Vec3 = [1.18, -0.078, 0.0];

  const S1_D: Vec3 = [0.86, 0.168, 0.0];
  const S1_R: Vec3 = [0.86, 0.122, 0.155];
  const S1_C: Vec3 = [0.86, -0.02, 0.235];
  const S1_K: Vec3 = [0.86, -0.132, 0.145];
  const S1_B: Vec3 = [0.86, -0.148, 0.0];

  // Station 2: payload bay forward shoulder
  const S2_D: Vec3 = [0.36, 0.285, 0.0];
  const S2_R: Vec3 = [0.36, 0.228, 0.245];
  const S2_C: Vec3 = [0.36, -0.014, 0.38];
  const S2_K: Vec3 = [0.36, -0.21, 0.24];
  const S2_B: Vec3 = [0.36, -0.225, 0.0];

  // Station 3: mid-body peak / stub-wing root
  const S3_D: Vec3 = [-0.32, 0.295, 0.0];
  const S3_R: Vec3 = [-0.32, 0.236, 0.29];
  const S3_C: Vec3 = [-0.32, -0.01, 0.44];
  const S3_K: Vec3 = [-0.32, -0.21, 0.285];
  const S3_B: Vec3 = [-0.32, -0.225, 0.0];

  // Station 4: armored aft propulsion bulkhead
  const S4_D: Vec3 = [-0.82, 0.218, 0.0];
  const S4_R: Vec3 = [-0.82, 0.175, 0.28];
  const S4_C: Vec3 = [-0.82, -0.005, 0.4];
  const S4_K: Vec3 = [-0.82, -0.172, 0.265];
  const S4_B: Vec3 = [-0.82, -0.188, 0.0];

  // Blunted dark carbon-carbon stagnation nose cap
  noseCap.triSym([1.18, -0.012, 0.0], S0_D, S0_R, [1, 0, 0]);
  noseCap.triSym([1.18, -0.012, 0.0], S0_R, S0_C, [1, 0, 0]);
  noseCap.triSym([1.18, -0.012, 0.0], S0_C, S0_K, [1, 0, 0]);
  noseCap.triSym([1.18, -0.012, 0.0], S0_K, S0_B, [1, 0, 0]);

  const loft = (target: FacetBuilder, a: Vec3[], b: Vec3[]) => {
    target.quadSym(a[0], b[0], b[1], a[1], [0.1, 1, 0.35]);
    target.quadSym(a[1], b[1], b[2], a[2], [0.1, 0.45, 0.9]);
    target.quadSym(a[2], b[2], b[3], a[3], [0.1, -0.45, 0.9]);
    target.quadSym(a[3], b[3], b[4], a[4], [0.1, -1, 0.2]);
  };

  loft(noseCap, [S0_D, S0_R, S0_C, S0_K, S0_B], [S1_D, S1_R, S1_C, S1_K, S1_B]);
  loft(hull, [S1_D, S1_R, S1_C, S1_K, S1_B], [S2_D, S2_R, S2_C, S2_K, S2_B]);
  loft(hull, [S2_D, S2_R, S2_C, S2_K, S2_B], [S3_D, S3_R, S3_C, S3_K, S3_B]);
  loft(hull, [S3_D, S3_R, S3_C, S3_K, S3_B], [S4_D, S4_R, S4_C, S4_K, S4_B]);

  // Flat armored aft propulsion bulkhead facing -X
  const aftCenter: Vec3 = [-0.82, 0.0, 0.0];
  hull.triSym(aftCenter, S4_D, S4_R, [-1, 0, 0]);
  hull.triSym(aftCenter, S4_R, S4_C, [-1, 0, 0]);
  hull.triSym(aftCenter, S4_C, S4_K, [-1, 0, 0]);
  hull.triSym(aftCenter, S4_K, S4_B, [-1, 0, 0]);

  // --- Stubby Thick Faceted Orbital Delta Strakes / Stub-Wings (no jet intakes!) ---
  const W_LER: Vec3 = [0.36, -0.012, 0.34];
  const W_MR_T: Vec3 = [-0.28, 0.036, 0.39];
  const W_MR_B: Vec3 = [-0.28, -0.072, 0.39];
  const W_TER: Vec3 = [-0.78, -0.005, 0.36];
  const W_LET: Vec3 = [-0.32, -0.006, 0.72];
  const W_TET: Vec3 = [-0.72, -0.008, 0.74];

  // Upper wing diamond-wedge facets
  hull.triSym(W_LER, W_MR_T, W_LET, [0.2, 1, 0.15]);
  hull.triSym(W_MR_T, W_TET, W_LET, [0, 1, 0.1]);
  hull.triSym(W_MR_T, W_TER, W_TET, [-0.15, 1, 0.1]);
  // Lower wing facets
  hull.triSym(W_LER, W_LET, W_MR_B, [0.2, -1, 0.15]);
  hull.triSym(W_MR_B, W_LET, W_TET, [0, -1, 0.1]);
  hull.triSym(W_MR_B, W_TET, W_TER, [-0.15, -1, 0.1]);

  // --- Aft Thermal Body-Flap Shield beneath main engine cluster ---
  const bfFR: Vec3 = [-0.76, -0.17, 0.24];
  const bfAR: Vec3 = [-0.94, -0.145, 0.22];
  const bfFC: Vec3 = [-0.76, -0.178, 0.0];
  const bfAC: Vec3 = [-0.94, -0.152, 0.0];
  const bfFRB: Vec3 = [-0.76, -0.19, 0.24];
  const bfARB: Vec3 = [-0.94, -0.165, 0.22];
  const bfFCB: Vec3 = [-0.76, -0.196, 0.0];
  const bfACB: Vec3 = [-0.94, -0.172, 0.0];
  hull.quadSym(bfFC, bfAC, bfAR, bfFR, [0, 1, 0]);
  hull.quadSym(bfFCB, bfFRB, bfARB, bfACB, [0, -1, 0]);
  hull.quadSym(bfAC, bfACB, bfARB, bfAR, [-1, 0, 0]);
  hull.quadSym(bfFR, bfAR, bfARB, bfFRB, [0, 0, 1]);

  // --- Twin Stout Outward-Canted Faceted Orbital Tail Fins (V-tail attitude) ---
  const F_LER: Vec3 = [-0.24, 0.21, 0.245];
  const F_TER: Vec3 = [-0.78, 0.162, 0.25];
  const F_MI: Vec3 = [-0.54, 0.195, 0.222];
  const F_MO: Vec3 = [-0.54, 0.192, 0.285];

  const F_LET: Vec3 = [-0.62, 0.455, 0.435];
  const F_TET: Vec3 = [-0.88, 0.405, 0.425];
  const F_MTI: Vec3 = [-0.74, 0.445, 0.408];
  const F_MTO: Vec3 = [-0.74, 0.445, 0.438];

  const FIN_IN: Vec3 = [0, 0.52, -0.85];
  const FIN_OUT: Vec3 = [0, -0.45, 0.9];
  hull.triSym(F_LER, F_MI, F_LET, FIN_IN);
  hull.triSym(F_MI, F_MTI, F_LET, FIN_IN);
  hull.triSym(F_MI, F_TER, F_MTI, FIN_IN);
  hull.triSym(F_TER, F_TET, F_MTI, FIN_IN);
  hull.triSym(F_LER, F_LET, F_MO, FIN_OUT);
  hull.triSym(F_MO, F_LET, F_MTO, FIN_OUT);
  hull.triSym(F_MO, F_MTO, F_TER, FIN_OUT);
  hull.triSym(F_TER, F_MTO, F_TET, FIN_OUT);
  hull.triSym(F_LET, F_MTI, F_MTO, [0, 1, 0.35]);
  hull.triSym(F_TET, F_MTO, F_MTI, [0, 1, 0.35]);

  // --- Subtle Recessed Dorsal Payload-Bay Door Facets (unmarked orbital cue) ---
  const bayPanels = new FacetBuilder();
  bayPanels.quadSym(
    [0.3, 0.281, 0.03],
    [-0.3, 0.292, 0.03],
    [-0.3, 0.242, 0.235],
    [0.3, 0.234, 0.2],
    [0, 1, 0.25]
  );

  // --- Beveled Carbon-Carbon Edge Trim Caps for Razor Silhouette Rim Light ---
  const edgeTrim = new FacetBuilder();
  // Perimeter chines (nose → mid → bulkhead)
  edgeTrim.edgeBevelSym(S0_C, S1_C, 0.008, 0.011, [0.4, 0, 1]);
  edgeTrim.edgeBevelSym(S1_C, S2_C, 0.009, 0.012, [0.35, 0, 1]);
  edgeTrim.edgeBevelSym(S2_C, S3_C, 0.009, 0.012, [0.1, 0, 1]);
  edgeTrim.edgeBevelSym(S3_C, S4_C, 0.009, 0.012, [-0.15, 0, 1]);
  // Stub-wing leading, tip & trailing beveled edges
  edgeTrim.edgeBevelSym(W_LER, W_LET, 0.009, 0.012, [0.75, 0, 0.65]);
  edgeTrim.edgeBevelSym(W_LET, W_TET, 0.008, 0.011, [0, 0, 1]);
  edgeTrim.edgeBevelSym(W_TET, W_TER, 0.008, 0.011, [-0.95, 0, 0.25]);
  // Tail fin razor edge caps
  edgeTrim.edgeBevelSym(F_LER, F_LET, 0.007, 0.009, [0.7, 0.25, 0.65]);
  edgeTrim.edgeBevelSym(F_TER, F_TET, 0.006, 0.008, [-0.85, 0.2, 0.45]);
  edgeTrim.edgeBevelSym(F_LET, F_TET, 0.006, 0.008, [0, 1, 0.35]);
  // Aft bulkhead chamfer frame (glints crisply when viewed from behind!)
  edgeTrim.edgeBevelSym(S4_D, S4_R, 0.008, 0.01, [-0.5, 0.8, 0.3]);
  edgeTrim.edgeBevelSym(S4_R, S4_C, 0.008, 0.01, [-0.5, 0.3, 0.8]);
  edgeTrim.edgeBevelSym(S4_C, S4_K, 0.008, 0.01, [-0.5, -0.3, 0.8]);
  edgeTrim.edgeBevelSym(S4_K, S4_B, 0.008, 0.01, [-0.5, -0.8, 0.3]);
  // Clean single centerline dorsal spine bevel
  edgeTrim.centerSpineBevel(S0_D, S1_D, 0.009, 0.006);
  edgeTrim.centerSpineBevel(S1_D, S2_D, 0.01, 0.007);
  edgeTrim.centerSpineBevel(S2_D, S3_D, 0.01, 0.007);
  edgeTrim.centerSpineBevel(S3_D, S4_D, 0.009, 0.006);

  // --- Single Flush Unmarked Optical/Star-Tracker Facet Window ---
  const sensorWindow = new FacetBuilder();
  sensorWindow.quadSym(
    [0.72, 0.175, 0.03],
    [0.54, 0.228, 0.03],
    [0.54, 0.206, 0.11],
    [0.72, 0.156, 0.092],
    [0.2, 1, 0.25]
  );

  const built = {
    hull: hull.build(),
    noseCap: noseCap.build(),
    edgeTrim: edgeTrim.build(),
    bayPanels: bayPanels.build(),
    sensorWindow: sensorWindow.build(),
    mainNozzle: createOrbitalNozzleGeometry(0.042, 0.118, 0.21, 32),
    auxNozzle: createOrbitalNozzleGeometry(0.022, 0.056, 0.145, 24),
    mainPlume: createPlumeGeometry(0.106, 0.018, 0.62, 28),
    auxPlume: createPlumeGeometry(0.048, 0.01, 0.32, 20),
    dispose: () => {
      built.hull.dispose();
      built.noseCap.dispose();
      built.edgeTrim.dispose();
      built.bayPanels.dispose();
      built.sensorWindow.dispose();
      built.mainNozzle.dispose();
      built.auxNozzle.dispose();
      built.mainPlume.dispose();
      built.auxPlume.dispose();
    }
  };
  return built;
}

export interface RamTextures {
  map: CanvasTexture;
  bumpMap: CanvasTexture;
  roughnessMap: CanvasTexture;
  dispose: () => void;
}

/**
 * Low-observable orbital thermal-tile / RAM composite coating texture.
 * Used with material color="#ffffff" so sRGB tones aren't double-darkened.
 */
export function createRamTextures(seed = 31): RamTextures {
  const size = 512;
  const rng = mulberry32(seed);

  const make = () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    return [c, ctx] as const;
  };

  const [cMap, ctxMap] = make();
  const [cBump, ctxBump] = make();
  const [cRough, ctxRough] = make();

  // Dark stealth slate-charcoal
  ctxMap.fillStyle = '#3c4350';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#686868';
  ctxRough.fillRect(0, 0, size, size);

  // Subtle offset thermal-protection ceramic tile grid (spacecraft re-entry cue!)
  const tileH = 32;
  const tileW = 48;
  for (let row = 0; row * tileH < size; row++) {
    const offset = row % 2 === 0 ? 0 : tileW * 0.5;
    for (let x = -tileW; x < size + tileW; x += tileW) {
      const shift = Math.round((rng() - 0.5) * 18);
      const r = 56 + shift;
      const g = 62 + shift;
      const b = 74 + shift;
      ctxMap.fillStyle = `rgb(${r},${g},${b})`;
      ctxMap.fillRect(x + offset + 1.5, row * tileH + 1.5, tileW - 3, tileH - 3);

      const bv = Math.round(126 + (rng() - 0.5) * 28);
      ctxBump.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctxBump.fillRect(x + offset + 1.5, row * tileH + 1.5, tileW - 3, tileH - 3);

      const rv = Math.round(86 + rng() * 44);
      ctxRough.fillStyle = `rgb(${rv},${rv},${rv})`;
      ctxRough.fillRect(x + offset + 1.5, row * tileH + 1.5, tileW - 3, tileH - 3);
    }
  }

  // Dark tile gap mortar lines
  ctxMap.strokeStyle = 'rgba(18, 20, 26, 0.72)';
  ctxMap.lineWidth = 1.6;
  ctxBump.strokeStyle = 'rgba(32, 32, 32, 0.85)';
  ctxBump.lineWidth = 1.6;
  for (let row = 0; row * tileH <= size; row++) {
    const y = row * tileH;
    ctxMap.beginPath();
    ctxMap.moveTo(0, y);
    ctxMap.lineTo(size, y);
    ctxMap.stroke();
    ctxBump.beginPath();
    ctxBump.moveTo(0, y);
    ctxBump.lineTo(size, y);
    ctxBump.stroke();
  }

  // Subtle composite grain
  for (let i = 0; i < 1400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = rng() > 0.5 ? 255 : 0;
    ctxBump.fillStyle = `rgba(${v},${v},${v},0.07)`;
    ctxBump.fillRect(x, y, 2, 2);
  }

  const fin = (c: HTMLCanvasElement, isColor: boolean) => {
    const t = new CanvasTexture(c);
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.anisotropy = 4;
    if (isColor) t.colorSpace = SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  const map = fin(cMap, true);
  const bumpMap = fin(cBump, false);
  const roughnessMap = fin(cRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    }
  };
}

/** Soft radial Gaussian glow texture for faint distant nozzle visibility. */
export function createEngineGlowTexture(): CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(215, 240, 255, 0.95)');
  g.addColorStop(0.22, 'rgba(130, 200, 255, 0.62)');
  g.addColorStop(0.55, 'rgba(70, 145, 235, 0.16)');
  g.addColorStop(1, 'rgba(40, 95, 200, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
