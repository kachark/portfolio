import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  SphereGeometry,
  Vector3
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cabin } from '$lib/theme/tokens';

// The drive axis is +X. Cant the optics forward and up so the iris stays
// readable in profile as the drone turns in the orbital plane.
const RADIUS = 0.167;
const SENSOR_CANT = -Math.PI / 4;
const LENS_RADIUS = 0.061;
const LENS_SEAT = 0.192;
export const NOZZLE = -0.236;
const QUADS = 4;

function collar(front: number, back: number, length: number, x: number, segments = 24) {
  return new CylinderGeometry(front, back, length, segments)
    .rotateZ(-Math.PI / 2)
    .translate(x, 0, 0);
}

export function podGeometry() {
  const parts: BufferGeometry[] = [];
  function part(geometry: BufferGeometry, tint: string) {
    const color = new Color(tint);
    const colors = new Float32BufferAttribute(
      new Float32Array(geometry.attributes.position.count * 3),
      3
    );
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b);
    geometry.setAttribute('color', colors);
    parts.push(geometry);
  }

  // Ceramic pressure shell with a narrow service belt and two raised lips.
  part(new SphereGeometry(RADIUS, 24, 16).rotateZ(-Math.PI / 2), cabin.parchment);
  part(collar(RADIUS + 0.002, RADIUS, 0.032, -0.028), cabin.umber);
  for (const edge of [-0.044, -0.012]) part(collar(0.171, 0.171, 0.004, edge), cabin.ash);

  // Four recessed jets per attitude-control block, around the aft shoulder.
  for (let i = 0; i < QUADS; i++) {
    const angle = (i * 2 * Math.PI) / QUADS;
    const mount = (g: BufferGeometry) =>
      g
        .rotateZ(Math.PI / 2)
        .translate(-0.082, 0.148, 0)
        .rotateX(angle);
    part(mount(collar(0.036, 0.049, 0.036, 0, 8)), cabin.ash);
    for (const x of [-0.013, 0.013]) {
      for (const z of [-0.013, 0.013]) {
        part(mount(collar(0.01, 0.009, 0.006, 0.02, 6).translate(0, x, z)), cabin.soot);
      }
    }
  }

  part(collar(0.1, 0.065, 0.05, -0.155), cabin.seam);
  part(collar(0.064, 0.052, 0.021, -0.19), cabin.ash);
  part(collar(0.048, 0.078, 0.036, NOZZLE + 0.018), cabin.umber);
  part(collar(0.068, 0.068, 0.002, NOZZLE), cabin.soot);

  // Stepped baffle around the single convex lens.
  part(collar(0.09, 0.109, 0.041, 0.146).rotateY(SENSOR_CANT), cabin.umber);
  part(collar(0.08, 0.089, 0.018, 0.174).rotateY(SENSOR_CANT), cabin.ash);
  part(collar(0.075, 0.08, 0.01, LENS_SEAT - 0.005).rotateY(SENSOR_CANT), cabin.soot);
  return mergeGeometries(parts);
}

export function lensGeometry() {
  const lens = new SphereGeometry(LENS_RADIUS, 24, 12);
  const vertices = lens.attributes.position;
  const colors = new Float32BufferAttribute(new Float32Array(vertices.count * 3), 3);
  const normal = new Vector3();
  // Optical falloff across the dome, with a narrow illuminated rim.
  for (let i = 0; i < vertices.count; i++) {
    normal.fromBufferAttribute(vertices, i).normalize();
    const axial = Math.abs(normal.x);
    const value = axial < 0.3 ? 0.82 : 0.12 + axial ** 4;
    colors.setXYZ(i, value, value, value);
  }
  lens.setAttribute('color', colors);
  return lens.scale(0.54, 1, 1).translate(LENS_SEAT, 0, 0).rotateY(SENSOR_CANT);
}
