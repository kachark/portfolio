import { afterEach, describe, expect, it, vi } from 'vitest';
import { Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import { createFleet } from './craft';
import { NOZZLE } from './pod';
import { agentAt, alongside, makeAgents, makeTargets, plan, rng, transferOf } from './scenario';

const motion = vi.hoisted(() => ({ current: false }));
vi.mock('svelte/motion', () => ({ prefersReducedMotion: motion }));
vi.mock('./fleetColor', () => ({ fleetColor: () => () => '#abcdef' }));

const targets = makeTargets(rng(1)).map(alongside);
const round = plan(targets, makeAgents(rng(2)), 0, 4);

function sample(time: number, burn: number) {
  const fleet = createFleet();
  try {
    const position = agentAt(round, targets, 0, time);
    fleet.place(0, position, round, targets, time, burn, 0.3);
    fleet.update(1);
    const [hull, eye, plume] = fleet.group.children;
    if (!(
      hull instanceof InstancedMesh &&
      eye instanceof InstancedMesh &&
      plume instanceof InstancedMesh
    )) {
      throw new Error('Expected instanced hull, sensor and plume');
    }
    const body = new Matrix4();
    const jet = new Matrix4();
    const light = new Color();
    hull.getMatrixAt(0, body);
    plume.getMatrixAt(0, jet);
    eye.getColorAt(0, light);
    return { body, jet, light };
  } finally {
    fleet.dispose();
  }
}

describe('drone attitude and sensor', () => {
  afterEach(() => {
    motion.current = false;
  });

  it('aims at the moving slot before turning to thrust', () => {
    const { body } = sample(round.tAssign - 0.55, 0);
    const [x, y, z] = targets[round.match[0]](round.tAssign + round.agents[0].transfer).r;
    const aim = new Vector3(y, x, z).sub(new Vector3().setFromMatrixPosition(body)).normalize();
    expect(new Vector3(1, 0, 0).transformDirection(body).dot(aim)).toBeCloseTo(1);
  });

  it('keeps both impulses on the drive axis at the nozzle', () => {
    const { dv1, dv2 } = transferOf(round, 0);
    for (const [delay, [x, y, z]] of [
      [0, dv1],
      [round.agents[0].transfer, dv2]
    ] as const) {
      const { body, jet } = sample(round.tAssign + delay + 0.1, 1);
      const nozzle = new Vector3(NOZZLE, 0, 0).applyMatrix4(body);
      expect(nozzle.distanceTo(new Vector3().setFromMatrixPosition(jet))).toBeLessThan(1e-6);
      expect(
        new Vector3(1, 0, 0).transformDirection(jet).dot(new Vector3(y, x, z).normalize())
      ).toBeCloseTo(1);
    }
  });

  it('suppresses idle sway and sensor pulses for reduced motion', () => {
    const time = round.tAssign + 0.1;
    expect(sample(0, 0).body.equals(sample(1, 0).body)).toBe(false);
    expect(sample(time, 1).light.r).toBeGreaterThan(sample(time, 0).light.r);
    motion.current = true;
    expect(sample(0, 0).body.equals(sample(1, 0).body)).toBe(true);
    expect(sample(time, 1).light.equals(sample(time, 0).light)).toBe(true);
  });
});
