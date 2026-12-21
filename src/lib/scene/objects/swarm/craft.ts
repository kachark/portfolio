import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3
} from 'three';
import { prefersReducedMotion } from 'svelte/motion';
import { cabin } from '$lib/theme/tokens';
import { glow } from '../../grade/glow';
import { fleetColor } from './fleetColor';
import { NOZZLE, lensGeometry, podGeometry } from './pod';
import { propagate, zeroState, type Vec3 } from './cw';
import { COUNT, N, transferOf, type Plan, type Target } from './scenario';

export const BURN = 0.55;
const ACQUIRE = 1.65;
const ALIGN = 0.55;
const BRAKE_LEAD = 1.2;
const IDLE_SWAY = MathUtils.degToRad(4);
const IDLE_RATE = 1.46;
const PHASE_STEP = Math.PI * (3 - Math.sqrt(5));
const CLASS_SCALE = 0.22;
const LENS_IDLE = 0.78;
const LENS_BURN = 1.85;
const FLICKER = 0.09;
const FLICKER_RATE = 60;

/** Exhaust heat at the nozzle: sodium light run hot, most of the way to white. */
const THROAT = new Color(cabin.sodium).lerp(new Color(1, 1, 1), 0.55);

// A tapered exhaust with a white-hot throat, fading to black (additive).
function plumeGeometry() {
  const g = new CylinderGeometry(0.034, 0, 1, 10, 1, true)
    .translate(0, -0.5, 0)
    .rotateZ(-Math.PI / 2);
  const colors = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const hot = g.attributes.position.getX(i) > -0.5;
    colors.push(...(hot ? THROAT.toArray() : [0, 0, 0]));
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

export function createFleet() {
  const group = new Group();
  const hull = new InstancedMesh(
    podGeometry(),
    new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.17,
      roughness: 0.54
    }),
    COUNT
  );
  const readColor = fleetColor();
  const intensity = new Color();
  const eye = new InstancedMesh(
    lensGeometry(),
    new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    COUNT
  );
  const plume = new InstancedMesh(
    plumeGeometry(),
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    }),
    COUNT
  );
  const meshes = [hull, eye, plume];
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  glow(eye);
  glow(plume);

  const pose = new Object3D();
  const turn = new Object3D();
  // Per-frame scratch, so place() allocates nothing.
  const scratch = zeroState();
  const offset: Vec3 = [0, 0, 0];
  const departure = zeroState();
  const depart = (r: Vec3, v: Vec3) => ((departure.r = r), (departure.v = v), departure);
  const setHeading = (obj: Object3D, [radial, along, z]: Vec3) =>
    obj.rotation.set(
      0,
      -Math.atan2(z, Math.hypot(radial, along)),
      Math.atan2(radial, along),
      'ZYX'
    );
  const exhaust = new Vector3();

  function place(
    i: number,
    position: Vec3,
    p: Plan,
    targets: Target[],
    time: number,
    burn: number,
    length: number
  ) {
    const agent = p.agents[i];
    const x = transferOf(p, i);
    const since = time - p.tAssign;
    const arrival = since - agent.transfer;
    const reduced = prefersReducedMotion.current;
    const phase = time * IDLE_RATE + i * PHASE_STEP;
    const sway = reduced ? 0 : Math.sin(phase) * IDLE_SWAY;
    if (since <= 0) {
      // Sight the assigned slot first, then point along the actual impulse.
      pose.rotation.set(0, sway, sway);
      if (since > -ACQUIRE) {
        const aim = targets[p.match[i]](p.tAssign + agent.transfer, scratch).r;
        for (let k = 0; k < 3; k++) offset[k] = aim[k] - position[k];
        setHeading(turn, offset);
        pose.quaternion.slerp(turn.quaternion, MathUtils.smoothstep(since, -ACQUIRE, -ALIGN));
        setHeading(turn, x.dv1);
        pose.quaternion.slerp(turn.quaternion, MathUtils.smoothstep(since, -ALIGN, 0));
      }
    } else {
      const velocity =
        arrival < 0
          ? propagate(depart(p.depart[i].r, x.v0), N, since, scratch).v
          : targets[p.match[i]](time, scratch).v;
      setHeading(pose, velocity);
      setHeading(turn, x.dv1);
      pose.quaternion.slerp(turn.quaternion, 1 - MathUtils.smoothstep(since, BURN, BURN + ALIGN));
      setHeading(turn, x.dv2);
      const weight =
        MathUtils.smoothstep(arrival, -BRAKE_LEAD, 0) *
        (1 - MathUtils.smoothstep(arrival, BURN, BURN + BRAKE_LEAD));
      pose.quaternion.slerp(turn.quaternion, weight);
      pose.rotateY(sway * MathUtils.smoothstep(arrival, BURN, BURN + BRAKE_LEAD));
    }
    const scale = 1 + CLASS_SCALE * (agent.size - 1);
    pose.position.set(position[1], position[0], position[2]);
    pose.scale.setScalar(scale);
    pose.updateMatrix();
    hull.setMatrixAt(i, pose.matrix);
    eye.setMatrixAt(i, pose.matrix);
    const brightness = MathUtils.lerp(LENS_IDLE, LENS_BURN, reduced ? 0 : burn);
    eye.setColorAt(i, intensity.setScalar(brightness));
    exhaust.set(NOZZLE, 0, 0).applyMatrix4(pose.matrix);
    pose.position.copy(exhaust);
    const flicker = reduced ? 1 : 1 - FLICKER + FLICKER * Math.sin(time * FLICKER_RATE + i);
    pose.scale.set(length * burn * flicker, scale * burn, scale * burn);
    pose.updateMatrix();
    plume.setMatrixAt(i, pose.matrix);
  }

  function update(visible: number) {
    eye.material.color.set(readColor());
    if (eye.instanceColor) eye.instanceColor.needsUpdate = true;
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.material.opacity = visible;
      const transparent = mesh === plume || visible < 1;
      if (mesh.material.transparent !== transparent) {
        mesh.material.transparent = transparent;
        mesh.material.needsUpdate = true;
      }
    }
  }

  function dispose() {
    for (const mesh of meshes) {
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return { group, place, update, dispose };
}
