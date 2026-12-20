import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector3
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cabin, dataColor } from '$lib/theme/tokens';
import { propagate, type Vec3 } from './cw';
import { COUNT, N, transferOf, type Plan, type Target } from './scenario';

const NOZZLE = -0.121;
export const BURN = 0.55;

// Local +X is thrust, +Y spans the arrays. Bake the rigid parts into one draw.
function hullGeometry() {
  const parts: BufferGeometry[] = [];
  function part(g: BufferGeometry, tint: string, x = 0, y = 0, z = 0) {
    const color = new Color(tint);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    parts.push(g.translate(x, y, z));
  }
  const drum = (front: number, back: number, length: number) =>
    new CylinderGeometry(front, back, length, 8).rotateY(Math.PI / 8).rotateZ(-Math.PI / 2);
  part(drum(0.076, 0.076, 0.124), cabin.parchment);
  part(drum(0.077, 0.077, 0.026), cabin.brass, -0.032);
  part(drum(0.043, 0.067, 0.03), cabin.ash, 0.077);
  part(drum(0.036, 0.036, 0.012), cabin.soot, 0.098);
  part(drum(0.039, 0.025, 0.023), cabin.brass, -0.0735);
  part(drum(0.02, 0.046, 0.036), cabin.ash, NOZZLE + 0.018);
  part(drum(0.04, 0.04, 0.002), cabin.soot, NOZZLE);
  part(new BoxGeometry(0.023, 0.26, 0.023), cabin.brass);
  for (const side of [-1, 1]) {
    part(new BoxGeometry(0.116, 0.119, 0.012), cabin.ash, 0, side * 0.155);
    for (const row of [-1, 1]) {
      for (const col of [-1, 1]) {
        part(
          new BoxGeometry(0.051, 0.053, 0.014),
          dataColor['gas-giant'],
          row * 0.027,
          side * 0.155 + col * 0.028
        );
      }
    }
  }
  return mergeGeometries(parts);
}

// A tapered exhaust with a white-hot throat, fading to black (additive).
function plumeGeometry() {
  const g = new CylinderGeometry(0.034, 0, 1, 10, 1, true)
    .translate(0, -0.5, 0)
    .rotateZ(-Math.PI / 2);
  const colors = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    colors.push(...(g.attributes.position.getX(i) > -0.5 ? [1, 0.77, 0.49] : [0, 0, 0]));
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
}

export function createFleet() {
  const group = new Group();
  const hull = new InstancedMesh(
    hullGeometry(),
    new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.17,
      roughness: 0.54
    }),
    COUNT
  );
  const light = new InstancedMesh(
    new SphereGeometry(0.019, 8, 6).translate(0.043, 0, 0.078),
    new MeshBasicMaterial({ color: cabin.sodium, toneMapped: false }),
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
  const meshes = [hull, light, plume];
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  const pose = new Object3D();
  const turn = new Object3D();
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
    // Slew into the braking burn, then acquire the moving slot's heading.
    if (since <= 0) {
      pose.quaternion.identity();
      setHeading(turn, x.dv1);
      pose.quaternion.slerp(turn.quaternion, MathUtils.smoothstep(since, -1.2, 0));
    } else {
      const velocity =
        arrival < 0
          ? propagate({ r: p.depart[i].r, v: x.v0 }, N, since).v
          : targets[p.match[i]](time).v;
      setHeading(pose, velocity);
      setHeading(turn, x.dv1);
      pose.quaternion.slerp(turn.quaternion, 1 - MathUtils.smoothstep(since, BURN, BURN + 0.45));
      setHeading(turn, x.dv2);
      const weight =
        MathUtils.smoothstep(arrival, -1.2, 0) *
        (1 - MathUtils.smoothstep(arrival, BURN, BURN + 1));
      pose.quaternion.slerp(turn.quaternion, weight);
    }
    const scale = 1 + 0.22 * (agent.size - 1);
    pose.position.set(position[1], position[0], position[2]);
    pose.scale.setScalar(scale);
    pose.updateMatrix();
    hull.setMatrixAt(i, pose.matrix);
    light.setMatrixAt(i, pose.matrix);
    exhaust.set(NOZZLE, 0, 0).applyMatrix4(pose.matrix);
    pose.position.copy(exhaust);
    const flicker = 0.91 + 0.09 * Math.sin(time * 60 + i);
    pose.scale.set(length * burn * flicker, scale * burn, scale * burn);
    pose.updateMatrix();
    plume.setMatrixAt(i, pose.matrix);
  }

  function update(visible: number) {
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
