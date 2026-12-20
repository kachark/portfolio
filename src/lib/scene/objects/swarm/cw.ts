/**
 * Clohessy–Wiltshire relative motion, closed form.
 * Frame: x radial, y along-track, z cross-track; n is the mean motion.
 */
export type Vec3 = [number, number, number];
export interface State {
  r: Vec3;
  v: Vec3;
}

/** Propagate a free-flying state by t seconds. */
export function propagate({ r, v }: State, n: number, t: number): State {
  const [x, y, z] = r;
  const [vx, vy, vz] = v;
  const nt = n * t;
  const s = Math.sin(nt);
  const c = Math.cos(nt);
  return {
    r: [
      (4 - 3 * c) * x + (s / n) * vx + (2 / n) * (1 - c) * vy,
      6 * (s - nt) * x + y - (2 / n) * (1 - c) * vx + ((4 * s - 3 * nt) / n) * vy,
      c * z + (s / n) * vz
    ],
    v: [
      3 * n * s * x + c * vx + 2 * s * vy,
      -6 * n * (1 - c) * x - 2 * s * vx + (4 * c - 3) * vy,
      -n * s * z + c * vz
    ]
  };
}

/**
 * Velocity needed at r0 to coast to rf in time T (the CW two-point boundary
 * value problem). T must avoid the singular transfer times (nT a multiple of 2π
 * in-plane, of π cross-track).
 */
export function transferVelocity(r0: Vec3, rf: Vec3, n: number, T: number): Vec3 {
  const nT = n * T;
  const s = Math.sin(nT);
  const c = Math.cos(nT);
  // In-plane: [a b; -b d] [vx vy]ᵀ = [px py]ᵀ
  const a = s / n;
  const b = (2 * (1 - c)) / n;
  const d = (4 * s - 3 * nT) / n;
  const px = rf[0] - (4 - 3 * c) * r0[0];
  const py = rf[1] - 6 * (s - nT) * r0[0] - r0[1];
  const det = a * d + b * b;
  const vx = (d * px - b * py) / det;
  const vy = (b * px + a * py) / det;
  const vz = ((rf[2] - c * r0[2]) * n) / s;
  return [vx, vy, vz];
}

/**
 * A closed natural relative orbit: the 2:1 ellipse in-plane (centred at
 * along-track offset yc) with an independent cross-track oscillation.
 */
export interface Orbit {
  a: number;
  phase: number;
  yc: number;
  zAmp: number;
  zPhase: number;
}

export function onOrbit(o: Orbit, n: number, t: number): State {
  const th = n * t + o.phase;
  const ph = th + o.zPhase;
  return {
    r: [o.a * Math.cos(th), o.yc - 2 * o.a * Math.sin(th), o.zAmp * Math.cos(ph)],
    v: [-o.a * n * Math.sin(th), -2 * o.a * n * Math.cos(th), -o.zAmp * n * Math.sin(ph)]
  };
}

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
