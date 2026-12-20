/**
 * Procedural three.js geometries and PBR canvas textures for the desk guitar
 * figurine. Inspired by a carved-top, double-cutaway charcoal flame guitar,
 * with a generic symmetric 3+3 headstock and no trademarked inlays or logos.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ClampToEdgeWrapping,
  Color,
  ExtrudeGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3
} from 'three';

// Shared dimensional constants (guitar-local space: bottom rim at y=0, front +Z).
export const GUITAR_BODY_TOP_RIM_Z = 0.014;
export const GUITAR_BODY_PEAK_Z = 0.0202;
export const GUITAR_SCALE = 0.262;
export const GUITAR_BRIDGE_Y = 0.064;
export const GUITAR_NUT_Y = GUITAR_BRIDGE_Y + GUITAR_SCALE; // 0.326
export const GUITAR_NUT_W = 0.0178;
export const GUITAR_END_W = 0.0242; // width at 24th fret
export const GUITAR_FRET_24_Y = GUITAR_NUT_Y - GUITAR_SCALE * 0.75; // 0.1295
export const GUITAR_HEADSTOCK_LEN = 0.066;
export const GUITAR_HEADSTOCK_ANGLE = 0.19; // ~10.9° tilt back

/** Simple deterministic hash noise for procedural wood grain & flame figure. */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

/**
 * Classic offset double-cutaway outline (in XY, bottom edge at y = 0).
 * Slightly longer bass (-X) horn than treble (+X) horn.
 */
export function createBodyOutlineShape(): Shape {
  const s = new Shape();
  // Start at bottom tail center, go counter-clockwise around treble (+X) side first
  s.moveTo(0, 0);
  // Lower bout treble curve
  s.bezierCurveTo(0.036, 0, 0.068, 0.017, 0.068, 0.049);
  // Treble lower bout rising to waist
  s.bezierCurveTo(0.068, 0.075, 0.046, 0.088, 0.043, 0.106);
  // Treble waist sweeping outward to lower horn outer edge
  s.bezierCurveTo(0.041, 0.123, 0.052, 0.138, 0.0505, 0.151);
  // Rounded lower horn tip
  s.bezierCurveTo(0.0495, 0.158, 0.04, 0.159, 0.0365, 0.151);
  // Treble cutaway scoop into neck pocket
  s.bezierCurveTo(0.033, 0.143, 0.025, 0.134, 0.017, 0.136);
  s.bezierCurveTo(0.013, 0.137, 0.012, 0.142, 0.012, 0.147);
  // Neck pocket end (under fretboard)
  s.lineTo(-0.012, 0.147);
  // Bass cutaway scoop out to upper horn
  s.bezierCurveTo(-0.012, 0.142, -0.014, 0.137, -0.02, 0.139);
  s.bezierCurveTo(-0.029, 0.141, -0.032, 0.155, -0.036, 0.168);
  // Rounded upper horn tip
  s.bezierCurveTo(-0.039, 0.177, -0.049, 0.177, -0.0515, 0.167);
  // Bass upper horn sweeping down to waist
  s.bezierCurveTo(-0.055, 0.15, -0.043, 0.128, -0.044, 0.106);
  // Bass waist flaring to lower bout
  s.bezierCurveTo(-0.045, 0.088, -0.068, 0.075, -0.068, 0.049);
  // Lower bout bass curve back to tail
  s.bezierCurveTo(-0.068, 0.017, -0.036, 0, 0, 0);
  return s;
}

/** Sample evenly spaced perimeter points + bounds of the body shape. */
function sampleBodyPerimeter(count: number): {
  pts: Vector2[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const shape = createBodyOutlineShape();
  const pts = shape.getSpacedPoints(count);
  pts.pop(); // remove duplicate closing vertex
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { pts, minX, maxX, minY, maxY };
}

/** Build the sculpted carved-top cap using radial rings around a spine ridge. */
export function createCarvedTopGeometry(perimSegments = 160, rings = 14): BufferGeometry {
  const { pts, minX, maxX, minY, maxY } = sampleBodyPerimeter(perimSegments);
  const n = pts.length;

  // Approximate centroid (slightly below waist so rays stay inside horns nicely).
  // Actually, use inward normal + smooth pull toward a vertical centerline segment
  // clamped inside the body so concave cutaways never fold or self-intersect.
  const cx = 0;
  const cy = 0.072;

  const archH = GUITAR_BODY_PEAK_Z - GUITAR_BODY_TOP_RIM_Z;

  // Compute smoothed per-vertex distance from centerline & inward normal directions
  const inward: Vector2[] = new Array(n);
  const maxShrink: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    // Counter-clockwise contour: inward normal is (-ty, tx)
    const nx = -ty / len;
    const ny = tx / len;
    const cur = pts[i];
    // Blend inward normal slightly with pull toward main body center
    const toC = new Vector2(cx - cur.x, cy - cur.y);
    const dC = toC.length() || 1;
    toC.multiplyScalar(1 / dC);
    const blended = new Vector2(nx * 0.45 + toC.x * 0.55, ny * 0.45 + toC.y * 0.55).normalize();
    inward[i] = blended;
    // Horn tips & tight pockets get smaller radial arch width
    const isHorn = cur.y > 0.125;
    maxShrink[i] = isHorn ? Math.min(dC * 0.35, 0.014) : dC;
  }

  // Smooth inward vectors across neighbors to prevent creases
  const smoothPull: Vector2[] = [];
  for (let i = 0; i < n; i++) {
    let sx = 0;
    let sy = 0;
    for (let k = -3; k <= 3; k++) {
      const idx = (i + k + n) % n;
      sx += pts[idx].x;
      sy += pts[idx].y;
    }
    smoothPull.push(new Vector2(sx / 7, sy / 7));
  }

  // Build concentric rings from outer rim (r=0) to inner center (r=rings)
  // For clean horn shaping without folding, use progressive Laplacian smoothing
  // of the ring polygon combined with gentle attraction toward the body center!
  const ringPts: Vector2[][] = [pts.map((p) => p.clone())];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const prev = ringPts[r - 1];
    const next: Vector2[] = new Array(n);
    const smoothWeight = 0.32;
    const pullWeight = 0.05 + 0.14 * t * t;
    for (let i = 0; i < n; i++) {
      const p0 = prev[i];
      const pL = prev[(i - 2 + n) % n];
      const pR = prev[(i + 2) % n];
      const avgX = p0.x * (1 - smoothWeight) + (pL.x + pR.x) * 0.5 * smoothWeight;
      const avgY = p0.y * (1 - smoothWeight) + (pL.y + pR.y) * 0.5 * smoothWeight;
      // Blend toward center point
      next[i] = new Vector2(avgX + (cx - avgX) * pullWeight, avgY + (cy - avgY) * pullWeight);
    }
    ringPts.push(next);
  }
  void smoothPull;
  void inward;
  void maxShrink;

  // Height profile: carved arch top with subtle violin-style rim recurve
  function heightAt(t: number, x: number, y: number): number {
    // t = 0 at rim, 1 at center plateau
    // Smooth rise with a tiny flat/concave dip right at the binding edge
    const smooth = t * t * (3 - 2 * t);
    const crown = Math.pow(smooth, 0.72);
    // Keep outer rim strictly flat at binding height
    const rimBlend = t < 0.06 ? (t / 0.06) * 0.06 : t;
    let h = archH * (0.04 * (rimBlend > 0 ? 1 : 0) + 0.96 * crown);
    // Subtle horn taper so the thin horn tips look gracefully carved
    if (y > 0.125) {
      const hornFade = Math.min(1, (y - 0.125) / 0.055);
      h *= 1 - hornFade * 0.32 * (1 - Math.exp(-Math.abs(x) * 35));
    }
    // Very slight gentle crown dip toward extreme outer tail/side
    return GUITAR_BODY_TOP_RIM_Z + h;
  }

  // Compute radial ring vertices
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const spanX = maxX - minX;
  const spanY = maxY - minY;

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    // Scale ring interpolation smoothly into plateau
    const rFactor = Math.min(1, Math.pow(t, 0.92));
    for (let i = 0; i < n; i++) {
      const p = ringPts[r][i];
      const z = heightAt(rFactor, p.x, p.y);
      positions.push(p.x, p.y, z);
      uvs.push((p.x - minX) / spanX, (p.y - minY) / spanY);
    }
  }

  // Center cap vertex closing the inner ring
  let centerX = 0;
  let centerY = 0;
  const lastRing = ringPts[rings];
  for (let i = 0; i < n; i++) {
    centerX += lastRing[i].x;
    centerY += lastRing[i].y;
  }
  centerX /= n;
  centerY /= n;
  const centerIdx = positions.length / 3;
  positions.push(centerX, centerY, GUITAR_BODY_PEAK_Z + 0.00025);
  uvs.push((centerX - minX) / spanX, (centerY - minY) / spanY);

  // Quad strips connecting concentric rings (CCW winding facing +Z)
  for (let r = 0; r < rings; r++) {
    const a0 = r * n;
    const b0 = (r + 1) * n;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const a = a0 + i;
      const b = a0 + next;
      const c = b0 + next;
      const d = b0 + i;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Fan closing the inner ring to centerIdx
  const innerStart = rings * n;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    indices.push(innerStart + i, innerStart + next, centerIdx);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Body back + sides slab (z = 0 to GUITAR_BODY_TOP_RIM_Z) with rounded back bevel. */
export function createBodyBackGeometry(): BufferGeometry {
  const shape = createBodyOutlineShape();
  const geo = new ExtrudeGeometry(shape, {
    depth: GUITAR_BODY_TOP_RIM_Z - 0.0022,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0014,
    bevelSegments: 4,
    curveSegments: 48
  });
  // Shift so back bevel bottom sits at z=0 and flat rim top meets carved top cleanly
  geo.translate(0, 0, 0.0022);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cream binding band wrapping tightly around the carved top perimeter edge.
 */
export function createBindingGeometry(perimSegments = 180): BufferGeometry {
  const { pts } = sampleBodyPerimeter(perimSegments);
  const n = pts.length;
  const bandBottom = GUITAR_BODY_TOP_RIM_Z - 0.0018;
  const bandTop = GUITAR_BODY_TOP_RIM_Z + 0.00055;
  const outOffset = 0.00038;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    // Outward normal for CCW contour
    const nx = ty / len;
    const ny = -tx / len;
    const x = pts[i].x + nx * outOffset;
    const y = pts[i].y + ny * outOffset;
    const ix = pts[i].x - nx * 0.0004;
    const iy = pts[i].y - ny * 0.0004;

    // 4 vertices per ring slice: outer-bottom, outer-top, inner-top, inner-bottom
    positions.push(x, y, bandBottom);
    positions.push(x, y, bandTop);
    positions.push(ix, iy, bandTop);
    positions.push(ix, iy, bandBottom);
  }

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = i * 4;
    const b = j * 4;
    // Outer wall
    indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
    // Top narrow bevel rim (catches planet & lamp light!)
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
    // Bottom rim
    indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generic symmetric 3+3 headstock outline (in headstock-local XY with nut edge at y = 0).
 * Deliberately balanced and generic: clean tapered sides, softly squared shoulders,
 * and a gentle classic arched crown (distinct from any trademarked silhouette).
 */
export function createHeadstockGeometry(thickness = 0.0064): BufferGeometry {
  const s = new Shape();
  const halfNut = GUITAR_NUT_W / 2;
  const L = GUITAR_HEADSTOCK_LEN;

  s.moveTo(-halfNut, 0);
  // Subtle clean flare past nut to balanced straight-ish 3+3 sides
  s.bezierCurveTo(-halfNut - 0.001, L * 0.14, -0.0148, L * 0.26, -0.0156, L * 0.48);
  s.bezierCurveTo(-0.0162, L * 0.72, -0.0155, L * 0.88, -0.0132, L * 0.96);
  // Gentle broad symmetric arched crown
  s.bezierCurveTo(-0.0105, L * 1.005, -0.0045, L * 1.015, 0, L * 1.015);
  s.bezierCurveTo(0.0045, L * 1.015, 0.0105, L * 1.005, 0.0132, L * 0.96);
  // Mirror treble side back down to nut
  s.bezierCurveTo(0.0155, L * 0.88, 0.0162, L * 0.72, 0.0156, L * 0.48);
  s.bezierCurveTo(0.0148, L * 0.26, halfNut + 0.001, L * 0.14, halfNut, 0);
  s.closePath();

  const geo = new ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.0006,
    bevelSize: 0.0005,
    bevelSegments: 2,
    curveSegments: 28
  });
  // Put front face at z = 0 extending back toward -Z
  geo.translate(0, 0, -thickness);

  // Normalize UVs cleanly for wood grain texture (grain running vertically along Y)
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + 0.02) / 0.04;
    uv[i * 2 + 1] = pos.getY(i) / L;
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rounded D-profile tapered neck back extending from nut (y = GUITAR_NUT_Y)
 * down into the body pocket, terminating in a sculpted heel curve.
 */
export function createNeckBackGeometry(lenSegs = 28, arcSegs = 16): BufferGeometry {
  const yStart = 0.118; // extends smoothly inside the body pocket
  const yEnd = GUITAR_NUT_Y;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lenSegs; i++) {
    const t = i / lenSegs; // 0 = inside body, 1 = nut
    const y = yStart + (yEnd - yStart) * t;
    // Width tapers from body joint to nut
    const wT = Math.max(0, Math.min(1, (y - GUITAR_FRET_24_Y) / (GUITAR_NUT_Y - GUITAR_FRET_24_Y)));
    const halfW = (GUITAR_END_W * (1 - wT) + GUITAR_NUT_W * wT) * 0.5;
    // Depth flares deeper into heel below ~0.165
    let depth = 0.0086 - 0.0018 * wT;
    if (y < 0.168) {
      const heelT = Math.max(0, Math.min(1, (0.168 - y) / 0.032));
      depth += heelT * heelT * 0.0115;
    }
    const zTop = 0.0208;
    for (let j = 0; j <= arcSegs; j++) {
      const u = j / arcSegs;
      const theta = Math.PI * u; // 0 (+X) -> PI (-X) across -Z back
      const x = Math.cos(theta) * halfW;
      const z = zTop - Math.sin(theta) * depth;
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  const row = arcSegs + 1;
  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < arcSegs; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + j + 1;
      const d = i * row + j + 1;
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Tapered dark fretboard with slight fingerboard radius along its width. */
export function createFretboardGeometry(lenSegs = 24, widthSegs = 10): BufferGeometry {
  const yStart = GUITAR_FRET_24_Y - 0.0025;
  const yEnd = GUITAR_NUT_Y;
  const zBase = 0.0206;
  const edgeThickness = 0.003;
  const crown = 0.00045;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const row = widthSegs + 1;
  // Top radiused surface
  for (let i = 0; i <= lenSegs; i++) {
    const t = i / lenSegs;
    const y = yStart + (yEnd - yStart) * t;
    const halfW = (GUITAR_END_W * (1 - t) + GUITAR_NUT_W * t) * 0.5;
    for (let j = 0; j <= widthSegs; j++) {
      const u = j / widthSegs;
      const s = u * 2 - 1; // -1 to +1
      const x = s * halfW;
      const z = zBase + edgeThickness + crown * (1 - s * s);
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row + 1;
      const d = a + row;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Side walls (left and right edges) so fretboard has solid thickness
  const sideOffset = positions.length / 3;
  for (let side = 0; side < 2; side++) {
    const s = side === 0 ? -1 : 1;
    const baseIdx = sideOffset + side * (lenSegs + 1) * 2;
    for (let i = 0; i <= lenSegs; i++) {
      const t = i / lenSegs;
      const y = yStart + (yEnd - yStart) * t;
      const halfW = (GUITAR_END_W * (1 - t) + GUITAR_NUT_W * t) * 0.5;
      const x = s * halfW;
      positions.push(x, y, zBase);
      uvs.push(side, t);
      positions.push(x, y, zBase + edgeThickness);
      uvs.push(side, t);
    }
    for (let i = 0; i < lenSegs; i++) {
      const a = baseIdx + i * 2;
      const b = a + 1;
      const c = a + 3;
      const d = a + 2;
      if (side === 0) indices.push(a, b, c, a, c, d);
      else indices.push(a, c, b, a, d, c);
    }
  }

  // Bottom cap at end of fretboard (y = yStart)
  const capIdx = positions.length / 3;
  const hw0 = GUITAR_END_W * 0.5;
  positions.push(
    -hw0,
    yStart,
    zBase,
    hw0,
    yStart,
    zBase,
    hw0,
    yStart,
    zBase + edgeThickness,
    -hw0,
    yStart,
    zBase + edgeThickness
  );
  uvs.push(0, 0, 1, 0, 1, 0.1, 0, 0.1);
  indices.push(capIdx, capIdx + 2, capIdx + 1, capIdx, capIdx + 3, capIdx + 2);

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Curved cream pickup bezel ring (outer rectangle with rectangular hole). */
export function createPickupRingGeometry(
  outerW = 0.0365,
  outerH = 0.0178,
  innerW = 0.0286,
  innerH = 0.0124,
  thickness = 0.0044
): BufferGeometry {
  const s = new Shape();
  const r = 0.0012;
  const hw = outerW / 2;
  const hh = outerH / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const hole = new Shape();
  const ihw = innerW / 2;
  const ihh = innerH / 2;
  const ir = 0.0008;
  hole.moveTo(-ihw + ir, -ihh);
  hole.lineTo(ihw - ir, -ihh);
  hole.quadraticCurveTo(ihw, -ihh, ihw, -ihh + ir);
  hole.lineTo(ihw, ihh - ir);
  hole.quadraticCurveTo(ihw, ihh, ihw - ir, ihh);
  hole.lineTo(-ihw + ir, ihh);
  hole.quadraticCurveTo(-ihw, ihh, -ihw, ihh - ir);
  hole.lineTo(-ihw, -ihh + ir);
  hole.quadraticCurveTo(-ihw, -ihh, -ihw + ir, -ihh);
  s.holes.push(hole);

  const geo = new ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.00045,
    bevelSize: 0.00045,
    bevelSegments: 2
  });
  geo.computeVertexNormals();
  return geo;
}

/** Rounded rectangular covered humbucker shell. */
export function createHumbuckerCoverGeometry(
  w = 0.0278,
  h = 0.0118,
  depth = 0.0052
): BufferGeometry {
  const s = new Shape();
  const r = 0.0014;
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0007,
    bevelSize: 0.0005,
    bevelSegments: 3
  });
  geo.computeVertexNormals();
  return geo;
}

/** Curved tubular display stand spine running from base rear up to neck cradle. */
export function createStandSpineGeometry(): BufferGeometry {
  const curve = new CatmullRomCurve3([
    new Vector3(0, 0.008, -0.048),
    new Vector3(0, 0.045, -0.062),
    new Vector3(0, 0.135, -0.058),
    new Vector3(0, 0.215, -0.041),
    new Vector3(0, 0.242, -0.025)
  ]);
  return new TubeGeometry(curve, 36, 0.0038, 12, false);
}

/** Lower-bout cradle arm geometry (mirror xSign = -1 or +1). */
export function createCradleArmGeometry(xSign: 1 | -1): BufferGeometry {
  const curve = new CatmullRomCurve3([
    new Vector3(xSign * 0.008, 0.011, -0.042),
    new Vector3(xSign * 0.032, 0.016, -0.02),
    new Vector3(xSign * 0.037, 0.022, 0.014),
    new Vector3(xSign * 0.034, 0.031, 0.036)
  ]);
  return new TubeGeometry(curve, 24, 0.0032, 10, false);
}

/** Cushioned U-shaped rear neck yoke at top of stand spine. */
export function createNeckYokeGeometry(): BufferGeometry {
  const curve = new CatmullRomCurve3([
    new Vector3(-0.013, 0.242, -0.004),
    new Vector3(-0.012, 0.242, -0.016),
    new Vector3(0, 0.242, -0.025),
    new Vector3(0.012, 0.242, -0.016),
    new Vector3(0.013, 0.242, -0.004)
  ]);
  return new TubeGeometry(curve, 20, 0.0038, 10, false);
}

/** Weighted teardrop/oval display base with subtle chamfered rim. */
export function createStandBaseGeometry(): BufferGeometry {
  const s = new Shape();
  // Slightly wider at front to counter forward weight visually, elongated rear for stability
  const rx = 0.068;
  const ryFront = 0.056;
  const ryBack = 0.072;
  const segs = 48;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const sinA = Math.sin(a);
    const y = sinA >= 0 ? sinA * ryBack : sinA * ryFront;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();

  const geo = new ExtrudeGeometry(s, {
    depth: 0.0075,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0022,
    bevelSegments: 3
  });
  // Rotate flat into XZ plane with bottom face resting exactly at y = 0
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.002, -0.008);
  geo.computeVertexNormals();
  return geo;
}

export interface TextureBundle {
  map: CanvasTexture;
  roughnessMap?: CanvasTexture;
  bumpMap?: CanvasTexture;
  dispose: () => void;
}

/**
 * Bookmatched charcoal / black flame maple finish inspired by the reference photo:
 * deep smoky graphite center, glossy jet-black edges, subtle horizontal chevron
 * tiger-stripe flame curling symmetrically across the center seam.
 */
export function createCharcoalFlameTextures(): TextureBundle {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cg = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rg = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bg = bumpCanvas.getContext('2d')!;

  const cData = cg.createImageData(size, size);
  const rData = rg.createImageData(size, size);
  const bData = bg.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    const v = py / size; // 0 = top (horns), 1 = bottom (tail)
    for (let px = 0; px < size; px++) {
      const u = px / size;
      // Bookmatched symmetry across center seam u = 0.5
      const su = Math.abs(u - 0.5) * 2; // 0 at center, 1 at side edges
      const sv = v;

      // Gentle V chevron slope downward away from center seam
      const warp = fbm(su * 4.5 + 1.3, sv * 6.0 + 0.7, 3) * 0.14;
      const flamePhase = (sv * 22.0 + su * 2.1 + warp * 8.5) * Math.PI;
      const primaryFlame = 0.5 + 0.5 * Math.sin(flamePhase);
      const secondaryFlame = 0.5 + 0.5 * Math.sin(flamePhase * 0.45 + 1.2 + su * 1.4);
      const flame = Math.pow(primaryFlame, 1.35) * 0.7 + secondaryFlame * 0.3;

      // Fine vertical maple wood pores running along length
      const grain = fbm(su * 52.0 + 4.1, sv * 5.0 + 2.2, 2);

      // Charcoal burst: smoky slate-charcoal center fading subtly toward jet-black rim
      const dist = Math.hypot((u - 0.5) * 1.65, (v - 0.54) * 1.45);
      const burst = Math.max(0, Math.min(1, 1 - Math.pow(dist, 1.5) * 0.78));

      // Subtle bookmatch brightness difference on left vs right halves (authentic!)
      const sideBias = u < 0.5 ? 1.06 : 0.91;
      const lum =
        (0.085 + burst * 0.295) * (0.44 + 0.92 * flame) * (0.88 + 0.24 * grain) * sideBias;

      // Very slight warm-slate undertone in charcoal, pure near-black at edges
      const r = Math.min(255, Math.round(lum * 255 * 0.97 + 2));
      const g = Math.min(255, Math.round(lum * 255 * 0.99 + 2));
      const b = Math.min(255, Math.round(lum * 255 * 1.04 + 3));

      const idx = (py * size + px) * 4;
      cData.data[idx] = r;
      cData.data[idx + 1] = g;
      cData.data[idx + 2] = b;
      cData.data[idx + 3] = 255;

      // Glossy clearcoat carries main mirror reflection; subtle roughness shift emphasizes flame chatoyance
      const rough = Math.round(38 + (1 - flame) * 34 + (1 - grain) * 10);
      rData.data[idx] = rough;
      rData.data[idx + 1] = rough;
      rData.data[idx + 2] = rough;
      rData.data[idx + 3] = 255;

      const bump = Math.round(128 + (flame - 0.5) * 40 + (grain - 0.5) * 28);
      bData.data[idx] = bump;
      bData.data[idx + 1] = bump;
      bData.data[idx + 2] = bump;
      bData.data[idx + 3] = 255;
    }
  }

  cg.putImageData(cData, 0, 0);
  rg.putImageData(rData, 0, 0);
  bg.putImageData(bData, 0, 0);

  // Faint bookmatch center seam line
  cg.fillStyle = 'rgba(0,0,0,0.22)';
  cg.fillRect(size / 2 - 1, 0, 1, size);

  const map = new CanvasTexture(colorCanvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = ClampToEdgeWrapping;
  map.wrapT = ClampToEdgeWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;

  const roughnessMap = new CanvasTexture(roughCanvas);
  roughnessMap.wrapS = ClampToEdgeWrapping;
  roughnessMap.wrapT = ClampToEdgeWrapping;

  const bumpMap = new CanvasTexture(bumpCanvas);
  bumpMap.wrapS = ClampToEdgeWrapping;
  bumpMap.wrapT = ClampToEdgeWrapping;

  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    }
  };
}

/** Natural warm honey-amber maple wood grain for neck back & headstock. */
export function createNaturalWoodTexture(
  baseHex = '#cf9654',
  grainHex = '#9a6534',
  w = 256,
  h = 256
): TextureBundle {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const base = new Color(baseHex);
  const dark = new Color(grainHex);
  const img = g.createImageData(w, h);

  for (let py = 0; py < h; py++) {
    const v = py / h;
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const n = fbm(u * 18.0 + 3.7, v * 3.5 + 1.2, 3);
      const streak = 0.5 + 0.5 * Math.sin((u * 38.0 + n * 4.5) * Math.PI);
      const pores = fbm(u * 65.0, v * 8.0, 2);
      const mix = streak * 0.38 + n * 0.35 + pores * 0.12;
      const r = base.r * (1 - mix) + dark.r * mix;
      const gr = base.g * (1 - mix) + dark.g * mix;
      const b = base.b * (1 - mix) + dark.b * mix;
      const idx = (py * w + px) * 4;
      img.data[idx] = Math.min(255, Math.round(r * 255));
      img.data[idx + 1] = Math.min(255, Math.round(gr * 255));
      img.data[idx + 2] = Math.min(255, Math.round(b * 255));
      img.data[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  return {
    map,
    dispose: () => map.dispose()
  };
}

/** Dark rosewood/ebony grain texture for the fretboard. */
export function createFretboardTexture(): TextureBundle {
  return createNaturalWoodTexture('#241a16', '#100b09', 256, 512);
}

/** Control knob cap texture with subtle dark gloss center and faint tick ring. */
export function createKnobTopTexture(): TextureBundle {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const g = canvas.getContext('2d')!;
  const rad = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  rad.addColorStop(0, '#23262b');
  rad.addColorStop(0.55, '#121316');
  rad.addColorStop(0.84, '#1b1d22');
  rad.addColorStop(1, '#2f3238');
  g.fillStyle = rad;
  g.fillRect(0, 0, s, s);

  // Subtle numbered tick marks around outer ring (speed-knob style)
  g.strokeStyle = 'rgba(235, 237, 242, 0.58)';
  g.lineWidth = 2.4;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    g.beginPath();
    g.moveTo(s / 2 + Math.cos(a) * s * 0.34, s / 2 + Math.sin(a) * s * 0.34);
    g.lineTo(s / 2 + Math.cos(a) * s * 0.44, s / 2 + Math.sin(a) * s * 0.44);
    g.stroke();
  }

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return { map, dispose: () => map.dispose() };
}
