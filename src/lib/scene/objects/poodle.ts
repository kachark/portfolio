import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Object3D,
  Mesh,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cabin } from '$lib/theme/tokens';

type XYZ = [number, number, number];
const shell = '#fff5de',
  trim = '#37404a',
  seam = '#afa590',
  signal = cabin.signal;
const sides = [-1, 1];

// Bake rigid details into one vertex-coloured mesh per moving part.
function part(parent: Group, material: MeshStandardMaterial) {
  const shapes: BufferGeometry[] = [];
  function add(g: BufferGeometry, color: string, at: XYZ, tilt = 0) {
    const c = new Color(color);
    g.rotateZ(tilt).translate(...at);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    shapes.push(g.index ? g.toNonIndexed() : g);
  }
  return {
    add,
    oval: (c: string, p: XYZ, r: XYZ, a = 0) =>
      add(new SphereGeometry(1, 24, 16).scale(...r), c, p, a),
    box: (c: string, p: XYZ, r: XYZ, a = 0) => add(new RoundedBoxGeometry(...r, 2, 0.018), c, p, a),
    band: (c: string, y: number, r: number, h: number) =>
      add(new CylinderGeometry(r, r, h, 48), c, [0, y, 0]),
    cord: (c: string, r: number, points: XYZ[]) =>
      add(
        new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, r, 8),
        c,
        [0, 0, 0]
      ),
    finish: () => parent.add(new Mesh(mergeGeometries(shapes), material))
  };
}

// Vary the fold height around each sleeve so the compression creases break up.
function sleeve(length: number, r: number) {
  const g = new CylinderGeometry(r * 1.09, r * 0.88, length, 32, 36);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      t = pos.getY(i) / length + 0.5;
    const angle = Math.atan2(z, x);
    const wave = 28 * t + 1.4 * Math.sin(2 * angle + 5 * t) + 0.5 * Math.cos(angle - 13 * t);
    const scale =
      1 + Math.sin(Math.PI * t) * (0.105 + 0.075 * Math.sin(wave) - 0.034 * Math.cos(2 * wave));
    pos.setXYZ(i, x * scale, pos.getY(i), z * scale);
  }
  g.computeVertexNormals();
  return g;
}

export function createPoodle() {
  const suit = new Group();
  const { head, dispose: disposeHead } = createPoodleHead();
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const coat = new MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#160b06' });
  const body = part(suit, cloth);
  body.box(seam, [0, -0.28, -0.216], [0.51, 0.57, 0.23]);
  body.box(shell, [0, -0.273, -0.26], [0.49, 0.54, 0.23]);
  body.box(trim, [0, -0.25, -0.38], [0.34, 0.21, 0.021]);
  for (let i = 0; i < 5; i++) body.box(seam, [0, -0.325 + i * 0.037, -0.394], [0.29, 0.015, 0.01]);
  body.oval(shell, [0, -0.24, 0], [0.257, 0.263, 0.225]);
  body.add(sleeve(0.28, 0.217).scale(1, 1, 0.88), shell, [0, -0.27, 0]);
  body.band(trim, -0.042, 0.302, 0.077);
  body.band(signal, -0.026, 0.311, 0.026);
  body.band(shell, 0.002, 0.326, 0.037);
  body.band(trim, 0.028, 0.319, 0.018);
  body.box(trim, [0, -0.185, 0.216], [0.264, 0.148, 0.06]);
  body.box(seam, [0, -0.18, 0.244], [0.25, 0.133, 0.036]);
  body.box('#242933', [-0.041, -0.18, 0.265], [0.132, 0.076, 0.012]);
  for (const s of sides) {
    body.box(signal, [0.072, -0.18 + 0.022 * s, 0.268], [0.057, 0.029, 0.015]);
    body.cord(seam, 0.026, [
      [s * 0.19, -0.06, 0.15],
      [s * 0.16, -0.17, 0.18],
      [s * 0.155, -0.33, 0.17],
      [s * 0.19, -0.39, 0.115]
    ]);
    body.oval(trim, [s * 0.13, -0.354, 0.174], [0.045, 0.045, 0.025]);
    body.oval(signal, [s * 0.13, -0.354, 0.192], [0.03, 0.03, 0.015]);
  }
  body.cord(seam, 0.014, [
    [-0.21, -0.32, -0.24],
    [-0.51, -0.56, -0.28],
    [-0.79, -0.5, -0.34],
    [-0.84, -0.24, -0.46],
    [-0.69, -0.21, -0.53],
    [-0.73, -0.49, -0.6],
    [-1, -0.72, -0.68],
    [-1.08, -0.89, -0.71]
  ]);
  body.box(signal, [-1.08, -0.89, -0.71], [0.05, 0.085, 0.05], -0.25);
  body.box(trim, [-1.09, -0.94, -0.71], [0.04, 0.044, 0.04], -0.25);
  body.finish();

  const legs = [true, false].flatMap((front) =>
    sides.map((side) => {
      const joint = new Group();
      joint.position.set(side * (front ? 0.24 : 0.145), front ? -0.151 : -0.437, front ? 0.015 : 0);
      suit.add(joint);
      const leg = part(joint, cloth);
      const r = front ? 0.092 : 0.111,
        l = front ? 0.276 : 0.307;
      leg.oval(shell, [0, 0, 0], [r * 1.12, r * 1.19, r * 1.12]);
      leg.add(sleeve(l, r), shell, [0, -l / 2, 0]);
      leg.band(signal, -0.067, r * 1.19, 0.044);
      leg.band(trim, -l, r, 0.071);
      leg.band(signal, -l + 0.015, r * 1.025, 0.018);
      leg.oval(shell, [0, -l - 0.084, 0.032], [r * 0.95, 0.101, r * 1.26]);
      leg.oval(trim, [0, -l - 0.141, 0.05], [r * 0.91, 0.052, r * 1.19]);
      for (const toe of [-1, 0, 1])
        leg.oval(
          seam,
          [toe * r * 0.48, -l - 0.093, 0.118 - Math.abs(toe) * 0.012],
          [r * 0.34, 0.047, 0.046]
        );
      leg.finish();
      return { joint, front, side };
    })
  );

  head.position.y = 0.353;
  suit.add(head);
  const neck = part(suit, coat);
  neck.oval('#5e2c18', [0, 0.112, -0.035], [0.157, 0.18, 0.146]);
  neck.finish();
  const glass = new MeshPhysicalMaterial({
    color: '#bde6ff',
    transparent: true,
    opacity: 0.065,
    roughness: 0.095,
    metalness: 0,
    depthWrite: false,
    clearcoat: 1
  });
  // Glass reflects most at grazing angles. Keep the centre clear over the eyes.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      float glint = smoothstep(0.985, 1.0, dot(normal,normalize(vec3(-0.58,0.6,0.52))));
      outgoingLight += vec3(0.45,0.72,1.0) * (edge + glint * 0.42);
      diffuseColor.a += edge * 0.95 + glint * 0.29;
      #include <opaque_fragment>
    `
    );
  };
  const visor = new Mesh(
    new SphereGeometry(0.45, 64, 40, 0, 2 * Math.PI, 0, Math.acos(-0.318 / 0.45)),
    glass
  );
  visor.position.y = 0.346;
  suit.add(visor);
  return {
    suit,
    head,
    legs,
    dispose() {
      suit.remove(head);
      disposeHead();
      suit.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      for (const m of [glass, cloth, coat]) m.dispose();
    }
  };
}

export function createPoodleHead() {
  const head = new Group();
  const coat = new MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#160b06' });
  const gloss = new MeshStandardMaterial({ vertexColors: true, roughness: 0.24 });
  const fur = part(head, coat),
    face = part(head, gloss);
  const locks = new InstancedMesh(
    new SphereGeometry(1, 7, 5),
    new MeshStandardMaterial({ roughness: 1, emissive: '#271106' }),
    460 + 2 * 310
  );
  head.add(locks);
  const transform = new Object3D();
  let index = 0;
  let seed = 71;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  // Small locks follow the ellipsoid of each ear and the fuller topknot.
  function curls(at: XYZ, r: XYZ, count: number, size: number, colors: string[]) {
    fur.oval(colors[0], at, r);
    for (let i = 0; i < count; i++) {
      const y = 2 * random() - 1,
        a = random() * Math.PI * 2,
        d = Math.sqrt(1 - y * y);
      const b = size * (0.55 + random() * 0.62);
      transform.position.set(
        at[0] + r[0] * d * Math.sin(a),
        at[1] + r[1] * y,
        at[2] + r[2] * d * Math.cos(a)
      );
      transform.rotation.z = a;
      transform.scale.set(0.88 * b, 1.14 * b, b);
      transform.updateMatrix();
      locks.setMatrixAt(index, transform.matrix);
      locks.setColorAt(index++, new Color(colors[Math.floor(random() * colors.length)]));
    }
  }
  fur.oval('#4a2a1c', [0, -0.036, 0], [0.211, 0.243, 0.201]);
  curls([0, 0.148, -0.014], [0.225, 0.151, 0.199], 460, 0.037, ['#71351c', '#864625', '#965431']);
  for (const s of sides) {
    curls([s * 0.235, -0.052, -0.04], [0.083, 0.195, 0.125], 310, 0.029, [
      '#502313',
      '#663018',
      '#76371d'
    ]);
    fur.oval('#6a432f', [s * 0.094, 0.054, 0.171], [0.057, 0.017, 0.022], -s * 0.31);
    face.oval('#25130e', [s * 0.092, -0.008, 0.181], [0.048, 0.054, 0.034]);
    face.oval('#a15925', [s * 0.092, -0.01, 0.194], [0.04, 0.045, 0.028]);
    face.oval('#090605', [s * 0.09, -0.005, 0.207], [0.033, 0.038, 0.023]);
  }
  fur.oval('#5a3523', [0, -0.089, 0.209], [0.091, 0.077, 0.124]);
  face.oval('#1b0c09', [0, -0.165, 0.26], [0.079, 0.045, 0.065]);
  fur.oval('#4d2c1d', [0, -0.185, 0.252], [0.079, 0.034, 0.067]);
  for (const s of sides) fur.oval('#6b4430', [s * 0.042, -0.116, 0.269], [0.066, 0.059, 0.069]);
  face.oval('#29130e', [0, -0.077, 0.332], [0.069, 0.046, 0.039]);
  for (const s of sides)
    face.oval('#100905', [s * 0.035, -0.08, 0.363], [0.015, 0.01, 0.008], s * 0.37);
  fur.finish();
  face.finish();
  const gleam = new MeshStandardMaterial({ emissive: '#ffffff' });
  for (const s of sides) {
    const spot = new Mesh(new SphereGeometry(0.01, 10, 8), gleam);
    spot.position.set(s * 0.09 - 0.011, 0.011, 0.227);
    head.add(spot);
  }
  return {
    head,
    dispose() {
      locks.dispose();
      locks.material.dispose();
      head.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      for (const m of [gleam, coat, gloss]) m.dispose();
    }
  };
}
