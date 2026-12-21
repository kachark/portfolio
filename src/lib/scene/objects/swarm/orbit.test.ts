import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { PLANET_POSITION, PLANET_RADIUS, CAMERA_FOV, CAMERA_DESIGN_ASPECT } from '../../layout';
import { makeOrbit, type SwarmOrbit } from './orbit';
import { makeAgents, rng } from './scenario';

const camera = new PerspectiveCamera(CAMERA_FOV, CAMERA_DESIGN_ASPECT, 0.05, 2000);
camera.lookAt(0, 0.05, -3);
camera.updateMatrixWorld();

function checkPass(curve: SwarmOrbit) {
  let near = false;
  let behind = false;
  let inView = 0;
  const steps = 128;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const p = curve.getPointAt(t);
    const screen = p.clone().project(camera);
    const sight = p.clone().normalize();
    const depth = PLANET_POSITION.dot(sight);
    if (
      Math.abs(screen.x) < 0.8 &&
      screen.y > -0.65 &&
      screen.y < 0.75 &&
      depth > p.length() &&
      sight.cross(PLANET_POSITION).length() < PLANET_RADIUS
    )
      near = true;
    if (screen.x > -0.25 && screen.x < 0.42 && Math.abs(screen.y) < 0.5) inView++;
    const far = curve.pointAtAngle(t * 2 * Math.PI);
    const ray = far.clone().normalize();
    if (
      PLANET_POSITION.dot(ray) < far.length() &&
      ray.cross(PLANET_POSITION).length() < PLANET_RADIUS
    )
      behind = true;
  }
  const normal = curve
    .pointAtAngle(0)
    .sub(PLANET_POSITION)
    .cross(curve.pointAtAngle(Math.PI / 2).sub(PLANET_POSITION))
    .normalize();
  const openness = Math.abs(normal.dot(PLANET_POSITION.clone().normalize()));
  expect(openness).toBeGreaterThan(0.25);
  expect(near).toBe(true);
  expect(behind).toBe(true);
  expect(inView).toBeGreaterThan(steps * 0.1);
}

describe('porthole swarm', () => {
  it('varies the visible limb and direction while keeping the near pass in frame', () => {
    const random = rng(1);
    let orbit = makeOrbit(random);
    const directions = new Set<boolean>();
    for (let i = 0; i < 100; i++) {
      const next = makeOrbit(random, orbit.limb);
      expect(next.limb).not.toBe(orbit.limb);
      expect(next.radius / PLANET_RADIUS).toBeGreaterThanOrEqual(1.2);
      expect(next.radius / PLANET_RADIUS).toBeLessThanOrEqual(1.7);
      const midpoint = next.getPointAt(0.5, new Vector3());
      expect(midpoint.distanceTo(PLANET_POSITION)).toBeCloseTo(next.radius);
      expect(next.scaleAt(midpoint.z) / -midpoint.z).toBeCloseTo(1 / 19);
      checkPass(next);
      directions.add(next.reverse);
      orbit = next;
    }
    expect(directions.size).toBe(2);
  });

  it('works at the extremes of the draw as well as random samples', () => {
    for (let mask = 0; mask < 32; mask++) {
      let bit = 0;
      checkPass(makeOrbit(() => (mask >> bit++) & 1));
    }
  });

  it('leaves room for drones at station keeping', () => {
    for (let seed = 0; seed < 20; seed++) {
      const agents = makeAgents(rng(seed));
      agents.forEach(({ start }, i) => {
        for (const other of agents.slice(i + 1)) {
          const [x, y] = other.start.r;
          expect(Math.hypot(x - start.r[0], y - start.r[1])).toBeGreaterThan(0.48);
        }
      });
    }
  });
});
