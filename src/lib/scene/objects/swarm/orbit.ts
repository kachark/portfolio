import { Curve, Vector3 } from 'three';
import { PLANET_POSITION, PLANET_RADIUS } from '../../layout';

// The upper limb fills the window. Tip the upper arc toward the viewer,
// leaving the return arc behind the planet.
export const ORBIT_RADIUS = PLANET_RADIUS * 1.3;
const crest = new Vector3(0, 1, 0).applyAxisAngle(new Vector3(1, 0, 0), 0.47);
// Bank the right side toward the camera so it crosses the bright limb.
const across = new Vector3(1, 0, 0).applyAxisAngle(crest, -0.62);
const ENTRY = -0.65;
const EXIT = 1.04;

export function orbitPoint(angle: number, out = new Vector3()) {
  return out
    .copy(PLANET_POSITION)
    .addScaledVector(across, ORBIT_RADIUS * Math.sin(angle))
    .addScaledVector(crest, ORBIT_RADIUS * Math.cos(angle));
}

// Fly the visible arc, from behind the manifest to below the desk.
export class SwarmOrbit extends Curve<Vector3> {
  constructor() {
    super();
  }
  getPoint(t: number, out = new Vector3()) {
    return orbitPoint(ENTRY + (EXIT - ENTRY) * t, out);
  }
}

export const orbitStart = orbitPoint(ENTRY);
export const orbitEnd = orbitPoint(EXIT);

export function swarmPath() {
  return { curve: new SwarmOrbit(), duration: 37, spin: new Vector3(), scale: 2.0 };
}
