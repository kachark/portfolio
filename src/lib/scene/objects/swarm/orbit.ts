import { Curve, MathUtils, Vector3 } from 'three';
import { PLANET_POSITION, PLANET_RADIUS } from '../../layout';
import type { Rng } from './scenario';

// Radians. Bank toward opposite limbs on successive passes. The steeper
// pitch on the left compensates for the planet being left of the viewer.
// These bounds keep the near crossing above the desk and the ellipse open.
const ARCS = {
  right: { bank: [0.61, 0.7], pitch: [0.4, 0.51], start: -0.65, end: 1.04, duration: 42 },
  left: { bank: [-0.56, -0.44], pitch: [0.65, 0.75], start: -0.52, end: 1.95, duration: 47 }
} as const;
export type Limb = keyof typeof ARCS;
const MIN_RADIUS = 1.22 * PLANET_RADIUS;
const MAX_RADIUS = 1.33 * PLANET_RADIUS;
const PITCH_SPREAD = 0.04;
const DESIGN_DEPTH = 19;

export class SwarmOrbit extends Curve<Vector3> {
  private readonly crest: Vector3;
  private readonly across: Vector3;

  constructor(
    readonly limb: Limb,
    readonly radius: number,
    pitch: number,
    bank: number,
    readonly reverse: boolean
  ) {
    super();
    this.crest = new Vector3(0, 1, 0).applyAxisAngle(new Vector3(1, 0, 0), pitch);
    this.across = new Vector3(1, 0, 0).applyAxisAngle(this.crest, -bank);
  }

  pointAtAngle(angle: number, out = new Vector3()) {
    return out
      .copy(PLANET_POSITION)
      .addScaledVector(this.across, this.radius * Math.sin(angle))
      .addScaledVector(this.crest, this.radius * Math.cos(angle));
  }

  getPoint(t: number, out = new Vector3()) {
    const { start, end } = ARCS[this.limb];
    return this.pointAtAngle(MathUtils.lerp(start, end, this.reverse ? 1 - t : t), out);
  }

  // A circle has constant angular speed. No arc-length lookup required.
  getPointAt(t: number, out = new Vector3()) {
    return this.getPoint(t, out);
  }

  // Keep the formation and its hit target legible across the depth range.
  scaleAt(z: number) {
    return -z / DESIGN_DEPTH;
  }
}

export function makeOrbit(random: Rng, previous?: Limb) {
  const limb = previous
    ? previous === 'left'
      ? 'right'
      : 'left'
    : random() < 0.5
      ? 'left'
      : 'right';
  const arc = ARCS[limb];
  // Pitch grows with radius so even the widest orbit crosses the planet.
  const height = random();
  const radius = MathUtils.lerp(MIN_RADIUS, MAX_RADIUS, height);
  const pitch = MathUtils.lerp(arc.pitch[0], arc.pitch[1], height) + random() * PITCH_SPREAD;
  const bank = MathUtils.lerp(arc.bank[0], arc.bank[1], random());
  return new SwarmOrbit(limb, radius, pitch, bank, random() < 0.5);
}

export function swarmPath(random: Rng = Math.random, previous?: Limb) {
  const curve = makeOrbit(random, previous);
  return { curve, duration: ARCS[curve.limb].duration, spin: new Vector3() };
}
