import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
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
 * Helper to accumulate flat-shaded triangles with planar top-down UVs
 * and guaranteed outward-facing normals (checked against a hint vector).
 */
class FacetBuilder {
  private positions: number[] = [];
  private uvs: number[] = [];

  tri(a: Vec3, b: Vec3, c: Vec3, outHint?: Vec3): void {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const vc = new Vector3(...c);
    const e1 = vb.clone().sub(va);
    const e2 = vc.clone().sub(va);
    const n = e1.clone().cross(e2);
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
    for (const p of [p1, p2, p3]) {
      this.uvs.push((p[0] + 1.2) / 2.6, (p[2] + 1.2) / 2.4);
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
   * Builds a narrow beveled edge-cap prism along segment a→b so backlit
   * low-observable chines catch crisp continuous rim specular highlights
   * from arbitrary viewing angles without fake wireframe outlines.
   */
  edgeBevelSym(a: Vec3, b: Vec3, halfWidth: number, halfHeight: number, outHint: Vec3): void {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const dir = vb.clone().sub(va).normalize();
    const up = new Vector3(0, 1, 0);
    const side = dir.clone().cross(up).normalize();
    if (side.lengthSq() < 0.01) side.set(0, 0, 1);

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

  /** Single centerline ridge bevel along z = 0 (no duplicate mirrored overlap). */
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

export interface VehicleGeometries {
  hull: BufferGeometry;
  edgeTrim: BufferGeometry;
  intakeCavities: BufferGeometry;
  exhaustTroughs: BufferGeometry;
  exhaustLips: BufferGeometry;
  sensorWindow: BufferGeometry;
  dispose: () => void;
}

/**
 * Builds an original, unmarked, low-observable faceted spearhead lifting body.
 * Forward along +X, dorsal up along +Y, wingspan along ±Z.
 * Length ~2.50 (+1.38 to -1.12), wingspan ~2.16 (±1.08), height ~0.50 (-0.12 to +0.38).
 */
export function createVehicleGeometries(): VehicleGeometries {
  const hull = new FacetBuilder();

  // --- Perimeter razor chine stations (right half, z >= 0) ---
  const N: Vec3 = [1.38, -0.025, 0.0]; // Needle spear nose
  const C1: Vec3 = [0.76, -0.01, 0.25]; // Forward nose chine break
  const C2: Vec3 = [0.24, 0.008, 0.38]; // Mid-forward inlet shoulder break
  const C3: Vec3 = [-0.46, 0.018, 0.96]; // Wide swept outer wing break
  const WT: Vec3 = [-0.92, 0.012, 1.08]; // Clipped angular wingtip
  const TE1: Vec3 = [-1.12, 0.005, 0.62]; // Outer trailing chevron point
  const TE2: Vec3 = [-0.78, 0.0, 0.3]; // Inner sawtooth notch
  const TE3: Vec3 = [-1.02, 0.0, 0.16]; // Aft exhaust shroud outer tip
  const TEC: Vec3 = [-0.9, 0.0, 0.0]; // Aft central V-apex

  // --- Dorsal spine (z = 0) ---
  const D1: Vec3 = [0.76, 0.142, 0.0];
  const D2: Vec3 = [0.18, 0.215, 0.0]; // Sleek but bold faceted dorsal crest
  const D3: Vec3 = [-0.34, 0.175, 0.0];
  const D4: Vec3 = [-0.74, 0.105, 0.0];
  const D5: Vec3 = [-0.9, 0.022, 0.0];

  // --- Dorsal inner shoulder ridge ---
  const R1: Vec3 = [0.76, 0.078, 0.125];
  const R2: Vec3 = [0.26, 0.145, 0.22];
  const R3: Vec3 = [-0.36, 0.118, 0.27];
  const R4: Vec3 = [-0.78, 0.068, 0.24];

  // --- Dorsal wing camber ridge ---
  const W1: Vec3 = [-0.46, 0.062, 0.56];

  const UP_OUT: Vec3 = [0, 1, 0.35];
  const UP_WING: Vec3 = [0, 1, 0.15];

  // Dorsal spine crown facets
  hull.triSym(N, D1, R1, UP_OUT);
  hull.quadSym(D1, D2, R2, R1, UP_OUT);
  hull.quadSym(D2, D3, R3, R2, UP_OUT);
  hull.quadSym(D3, D4, R4, R3, UP_OUT);
  hull.triSym(D4, D5, R4, [0, 1, 0.2]);

  // Dorsal forebody & inlet shoulder cheeks
  hull.triSym(N, R1, C1, UP_OUT);
  hull.quadSym(R1, R2, C2, C1, UP_OUT);

  // Dorsal wing blend (swept delta facets breaking sharply off shoulder ridge)
  hull.triSym(R2, R3, W1, UP_WING);
  hull.triSym(R2, W1, C2, UP_WING);
  hull.triSym(C2, W1, C3, UP_WING);
  hull.triSym(W1, WT, C3, UP_WING);
  hull.triSym(W1, TE1, WT, UP_WING);
  hull.triSym(W1, TE2, TE1, UP_WING);
  hull.triSym(W1, R3, R4, UP_WING);
  hull.triSym(W1, R4, TE2, UP_WING);

  // Aft exhaust shroud upper bevels
  hull.quadSym(R4, D5, TEC, TE3, UP_OUT);
  hull.triSym(R4, TE3, TE2, UP_OUT);

  // --- Ventral keel & flat payload belly (z = 0) ---
  const B1: Vec3 = [0.76, -0.082, 0.0];
  const B2: Vec3 = [0.18, -0.118, 0.0];
  const B3: Vec3 = [-0.34, -0.105, 0.0];
  const B4: Vec3 = [-0.74, -0.052, 0.0];
  const B5: Vec3 = [-0.9, -0.015, 0.0];

  const K1: Vec3 = [0.76, -0.068, 0.135];
  const K2: Vec3 = [0.18, -0.098, 0.23];
  const K3: Vec3 = [-0.34, -0.085, 0.27];
  const K4: Vec3 = [-0.78, -0.038, 0.23];

  const DOWN: Vec3 = [0, -1, 0];
  const DN_OUT: Vec3 = [0, -1, 0.28];

  hull.triSym(N, B1, K1, DOWN);
  hull.quadSym(B1, B2, K2, K1, DOWN);
  hull.quadSym(B2, B3, K3, K2, DOWN);
  hull.quadSym(B3, B4, K4, K3, DOWN);
  hull.triSym(B4, B5, K4, DOWN);

  hull.triSym(N, K1, C1, DN_OUT);
  hull.quadSym(K1, K2, C2, C1, DN_OUT);
  hull.triSym(K2, K3, C3, DN_OUT);
  hull.triSym(K2, C3, C2, DN_OUT);
  hull.triSym(K3, WT, C3, DN_OUT);
  hull.triSym(K3, TE1, WT, DN_OUT);
  hull.triSym(K3, TE2, TE1, DN_OUT);
  hull.triSym(K3, K4, TE2, DN_OUT);
  hull.quadSym(K4, B5, TEC, TE3, DN_OUT);
  hull.triSym(K4, TE3, TE2, DN_OUT);

  // Close vertical seam lip at the central aft V-notch
  hull.triSym(D5, B5, TE3, [-1, 0, 0]);
  hull.triSym(D5, TE3, TEC, [-1, 0, 0]);

  // --- Twin Low-Profile Outward-Canted Diamond Stabilizers ---
  const fLeRoot: Vec3 = [-0.24, 0.112, 0.265];
  const fTeRoot: Vec3 = [-0.78, 0.064, 0.265];
  const fMidRootIn: Vec3 = [-0.54, 0.088, 0.235];
  const fMidRootOut: Vec3 = [-0.54, 0.086, 0.295];

  const fLeTip: Vec3 = [-0.76, 0.375, 0.59];
  const fTeTip: Vec3 = [-1.04, 0.31, 0.56];
  const fMidTipIn: Vec3 = [-0.9, 0.348, 0.558];
  const fMidTipOut: Vec3 = [-0.9, 0.336, 0.588];

  const FIN_IN: Vec3 = [0, 0.65, -0.75];
  const FIN_OUT: Vec3 = [0, -0.55, 0.85];
  hull.triSym(fLeRoot, fMidRootIn, fLeTip, FIN_IN);
  hull.triSym(fMidRootIn, fMidTipIn, fLeTip, FIN_IN);
  hull.triSym(fMidRootIn, fTeRoot, fMidTipIn, FIN_IN);
  hull.triSym(fTeRoot, fTeTip, fMidTipIn, FIN_IN);
  hull.triSym(fLeRoot, fLeTip, fMidRootOut, FIN_OUT);
  hull.triSym(fMidRootOut, fLeTip, fMidTipOut, FIN_OUT);
  hull.triSym(fMidRootOut, fMidTipOut, fTeRoot, FIN_OUT);
  hull.triSym(fTeRoot, fMidTipOut, fTeTip, FIN_OUT);
  hull.triSym(fLeTip, fMidTipIn, fMidTipOut, [0, 1, 0.5]);
  hull.triSym(fTeTip, fMidTipOut, fMidTipIn, [0, 1, 0.5]);

  // --- Dorsal Stealth Intake Cowl Fairings (sleek conformal S-duct blisters) ---
  const iFrontIn: Vec3 = [0.3, 0.152, 0.155];
  const iFrontOut: Vec3 = [0.2, 0.088, 0.32];
  const iTopIn: Vec3 = [0.12, 0.168, 0.175];
  const iTopOut: Vec3 = [0.06, 0.122, 0.31];
  const iRearIn: Vec3 = [-0.34, 0.132, 0.18];
  const iRearOut: Vec3 = [-0.4, 0.088, 0.315];
  const iLipLowIn: Vec3 = [0.26, 0.128, 0.175];
  const iLipLowOut: Vec3 = [0.16, 0.068, 0.31];

  hull.quadSym(iFrontIn, iTopIn, iTopOut, iFrontOut, [0.4, 0.9, 0.2]);
  hull.quadSym(iTopIn, iRearIn, iRearOut, iTopOut, [0, 1, 0.2]);
  hull.quadSym(iFrontOut, iTopOut, iRearOut, [iRearOut[0], 0.065, 0.35], [0, 0.3, 1]);
  hull.triSym(iFrontIn, iRearIn, iTopIn, [0, 0.4, -1]);

  // --- Beveled Carbon-Carbon Leading, Trailing & Ridge Trim Strips ---
  const edgeTrim = new FacetBuilder();
  // Perimeter leading & trailing chines
  edgeTrim.edgeBevelSym(N, C1, 0.008, 0.011, [0.3, 0, 1]);
  edgeTrim.edgeBevelSym(C1, C2, 0.009, 0.012, [0.25, 0, 1]);
  edgeTrim.edgeBevelSym(C2, C3, 0.011, 0.013, [0.6, 0, 0.8]);
  edgeTrim.edgeBevelSym(C3, WT, 0.009, 0.011, [0.3, 0, 1]);
  edgeTrim.edgeBevelSym(WT, TE1, 0.008, 0.01, [-0.5, 0, 0.85]);
  edgeTrim.edgeBevelSym(TE1, TE2, 0.008, 0.01, [-0.7, 0, -0.7]);
  edgeTrim.edgeBevelSym(TE2, TE3, 0.007, 0.009, [-0.5, 0, 0.85]);
  edgeTrim.edgeBevelSym(TE3, TEC, 0.007, 0.009, [-0.7, 0, -0.7]);

  // Fin leading/trailing razor edges
  edgeTrim.edgeBevelSym(fLeRoot, fLeTip, 0.006, 0.008, [0.65, 0.2, 0.7]);
  edgeTrim.edgeBevelSym(fTeRoot, fTeTip, 0.0055, 0.007, [-0.8, 0.2, 0.5]);
  edgeTrim.edgeBevelSym(fLeTip, fTeTip, 0.0055, 0.007, [0, 1, 0.4]);

  // Clean non-overlapping centerline dorsal crown spine cap
  edgeTrim.centerSpineBevel(N, D1, 0.008, 0.006);
  edgeTrim.centerSpineBevel(D1, D2, 0.009, 0.007);
  edgeTrim.centerSpineBevel(D2, D3, 0.009, 0.007);
  edgeTrim.centerSpineBevel(D3, D4, 0.008, 0.006);

  // --- Dark Recessed Intake Cavities ---
  const intakeCavities = new FacetBuilder();
  intakeCavities.quadSym(iFrontIn, iFrontOut, iLipLowOut, iLipLowIn, [1, 0.1, 0.1]);

  // --- Aft Recessed Exhaust Trough & Ceramic-Titanium Heat-Shield Lips ---
  const exhaustTroughs = new FacetBuilder();
  const exInTop: Vec3 = [-0.72, 0.088, 0.055];
  const exOutTop: Vec3 = [-0.75, 0.072, 0.215];
  const exInBot: Vec3 = [-0.72, 0.038, 0.055];
  const exOutBot: Vec3 = [-0.75, 0.03, 0.215];
  exhaustTroughs.quadSym(exInTop, exOutTop, exOutBot, exInBot, [-1, 0.15, 0]);

  const exhaustLips = new FacetBuilder();
  const exDeckIn: Vec3 = [-0.91, 0.026, 0.04];
  const exDeckOut: Vec3 = [-0.99, 0.016, 0.175];
  const exLipIn: Vec3 = [-0.72, 0.092, 0.052];
  const exLipOut: Vec3 = [-0.75, 0.076, 0.22];
  exhaustLips.quadSym(exInBot, exOutBot, exDeckOut, exDeckIn, [0, 1, 0]);
  exhaustLips.quadSym(
    [exLipIn[0], exLipIn[1] + 0.009, exLipIn[2]],
    [exLipOut[0], exLipOut[1] + 0.009, exLipOut[2]],
    [exLipOut[0] - 0.075, exLipOut[1] - 0.002, exLipOut[2] - 0.02],
    [exLipIn[0] - 0.075, exLipIn[1] - 0.002, exLipIn[2]],
    [0, 1, 0]
  );

  // --- Single Flush Ventral EO/IRST Facet Window ---
  const sensorWindow = new FacetBuilder();
  const swF: Vec3 = [0.68, -0.079, 0.0];
  const swR: Vec3 = [0.56, -0.09, 0.048];
  const swA: Vec3 = [0.46, -0.092, 0.0];
  sensorWindow.triSym(swF, swA, swR, [0, -1, 0]);

  const built = {
    hull: hull.build(),
    edgeTrim: edgeTrim.build(),
    intakeCavities: intakeCavities.build(),
    exhaustTroughs: exhaustTroughs.build(),
    exhaustLips: exhaustLips.build(),
    sensorWindow: sensorWindow.build(),
    dispose: () => {
      built.hull.dispose();
      built.edgeTrim.dispose();
      built.intakeCavities.dispose();
      built.exhaustTroughs.dispose();
      built.exhaustLips.dispose();
      built.sensorWindow.dispose();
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
 * Low-observable radar-absorbent material (RAM) coating texture.
 * Note: used with material color="#ffffff" so the sRGB values aren't double-darkened.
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

  // Dark stealth slate-graphite (sRGB ~#424a58 so dark silhouette hints at facets under planet-shine)
  ctxMap.fillStyle = '#424a58';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#5c5c5c'; // satin RAM roughness
  ctxRough.fillRect(0, 0, size, size);

  // Subtle tonal patches mimicking RAM coating touch-ups
  for (let i = 0; i < 20; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 50 + rng() * 120;
    const h = 36 + rng() * 90;
    const shift = rng() > 0.5 ? 12 : -9;
    ctxMap.fillStyle = `rgba(${56 + shift},${62 + shift},${72 + shift},0.42)`;
    ctxMap.fillRect(x, y, w, h);
    const rv = Math.round(78 + rng() * 44);
    ctxRough.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
    ctxRough.fillRect(x, y, w, h);
  }

  // Sawtooth RAM panel seams
  const drawSawtooth = (
    ctx: CanvasRenderingContext2D,
    yBase: number,
    amp: number,
    step: number,
    color: string,
    width: number
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, yBase);
    for (let x = 0; x <= size; x += step) {
      ctx.lineTo(x + step * 0.5, yBase + amp);
      ctx.lineTo(x + step, yBase);
    }
    ctx.stroke();
  };

  for (const rowY of [112, 256, 400]) {
    drawSawtooth(ctxMap, rowY, 22, 64, 'rgba(84, 92, 106, 0.65)', 6.5);
    drawSawtooth(ctxMap, rowY, 22, 64, 'rgba(18, 20, 26, 0.9)', 1.6);
    drawSawtooth(ctxRough, rowY, 22, 64, 'rgba(54, 54, 54, 0.8)', 6.5);
    drawSawtooth(ctxBump, rowY, 22, 64, 'rgba(185, 185, 185, 0.5)', 5.5);
    drawSawtooth(ctxBump, rowY, 22, 64, 'rgba(26, 26, 26, 0.85)', 1.6);
  }

  // Subtle composite micro-grain
  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = rng() > 0.5 ? 255 : 0;
    ctxBump.fillStyle = `rgba(${v},${v},${v},0.08)`;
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
