import { describe, expect, it } from 'vitest';
import { PLANET_POSITION, PLANET_RADIUS } from '../../layout';
import { orbitPoint, ORBIT_RADIUS, swarmPath } from './orbit';
import { makeAgents, rng } from './scenario';

describe('porthole swarm', () => {
  it('flies the marked orbit and keeps the return arc behind the globe', () => {
    const { curve } = swarmPath();
    for (let k = 0; k <= 32; k++) {
      const point = curve.getPointAt(k / 32);
      expect(point.distanceTo(PLANET_POSITION)).toBeCloseTo(ORBIT_RADIUS);
      expect(point.distanceTo(curve.getPoint(k / 32))).toBeLessThan(1e-6);
    }
    const near = orbitPoint(0.6);
    expect(near.length()).toBeLessThan(PLANET_POSITION.length() - PLANET_RADIUS);
    expect(near.normalize().cross(PLANET_POSITION).length()).toBeLessThan(PLANET_RADIUS);
    const far = orbitPoint(Math.PI);
    const sight = far.clone().normalize();
    expect(PLANET_POSITION.dot(sight)).toBeLessThan(far.length());
    expect(sight.cross(PLANET_POSITION).length()).toBeLessThan(PLANET_RADIUS);
  });

  it('leaves room for wings at station keeping', () => {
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
