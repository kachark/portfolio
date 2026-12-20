import {
  BufferGeometry,
  CanvasTexture,
  ExtrudeGeometry,
  LatheGeometry,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  Vector2
} from 'three';

/** Deterministic PRNG for procedural textures so renders match across reloads. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context');
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureTriplet {
  map: CanvasTexture;
  bumpMap: CanvasTexture;
  roughnessMap: CanvasTexture;
  dispose: () => void;
}

/**
 * Crinkled Kapton multilayer insulation (MLI) blanket textures.
 * Uses layered triangular/faceted creases plus tape seam lines so grazing sun
 * breaks into realistic gold foil sparkles instead of a flat metallic cube.
 */
export function createMliTextures(seed = 17): TextureTriplet {
  const size = 256;
  const rng = mulberry32(seed);
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  // Base warm Kapton gold (used with white material tint so gold isn't double-darkened)
  ctxMap.fillStyle = '#eab042';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#565656'; // ~0.34 roughness baseline
  ctxRough.fillRect(0, 0, size, size);

  // Low-frequency quilted blanket pillows
  const grid = 4;
  const step = size / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const cx = (gx + 0.5) * step;
      const cy = (gy + 0.5) * step;
      const grad = ctxBump.createRadialGradient(cx, cy, 4, cx, cy, step * 0.72);
      grad.addColorStop(0, 'rgba(215,215,215,0.45)');
      grad.addColorStop(1, 'rgba(55,55,55,0.45)');
      ctxBump.fillStyle = grad;
      ctxBump.fillRect(gx * step, gy * step, step, step);
    }
  }

  // Faceted random foil crinkles (small sharp polygons mimicking folded mylar)
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 6 + rng() * 22;
    const a0 = rng() * Math.PI * 2;
    const a1 = a0 + 0.8 + rng() * 1.4;
    const a2 = a1 + 0.8 + rng() * 1.4;
    const pts = [
      [x, y],
      [x + Math.cos(a0) * r, y + Math.sin(a0) * r],
      [x + Math.cos(a1) * r * (0.6 + rng() * 0.7), y + Math.sin(a1) * r * (0.6 + rng() * 0.7)],
      [x + Math.cos(a2) * r * 0.65, y + Math.sin(a2) * r * 0.65]
    ];
    const tone = rng();

    // Tile across edges for seamless wrapping
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox < -40 || x + ox > size + 40 || y + oy < -40 || y + oy > size + 40) continue;

        const drawPoly = (ctx: CanvasRenderingContext2D) => {
          ctx.beginPath();
          ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] + ox, pts[k][1] + oy);
          ctx.closePath();
        };

        const b = Math.round(70 + tone * 145);
        drawPoly(ctxBump);
        ctxBump.fillStyle = `rgba(${b},${b},${b},0.34)`;
        ctxBump.fill();

        const rv = Math.round(58 + (1 - tone) * 76);
        drawPoly(ctxRough);
        ctxRough.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
        ctxRough.fill();

        const cr = Math.round(170 + tone * 58);
        const cg = Math.round(112 + tone * 52);
        const cb = Math.round(28 + tone * 28);
        drawPoly(ctxMap);
        ctxMap.fillStyle = `rgba(${cr},${cg},${cb},0.24)`;
        ctxMap.fill();
      }
    }
  }

  // Sharp crease highlights
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 10 + rng() * 28;
    const ang = rng() * Math.PI * 2;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    const bright = rng() > 0.45;
    ctxBump.strokeStyle = bright ? 'rgba(255,255,255,0.42)' : 'rgba(20,20,20,0.42)';
    ctxBump.lineWidth = 0.8 + rng() * 1.1;
    ctxBump.beginPath();
    ctxBump.moveTo(x, y);
    ctxBump.lineTo(x2, y2);
    ctxBump.stroke();
  }

  // Subtle Kapton seam tape lines
  ctxMap.strokeStyle = 'rgba(138, 78, 16, 0.55)';
  ctxMap.lineWidth = 3;
  ctxBump.strokeStyle = 'rgba(40, 40, 40, 0.65)';
  ctxBump.lineWidth = 3;
  ctxRough.strokeStyle = 'rgba(120, 120, 120, 0.5)';
  ctxRough.lineWidth = 3;
  for (let i = 1; i < grid; i++) {
    const p = i * step;
    for (const ctx of [ctxMap, ctxBump, ctxRough]) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }

  const map = finalizeTexture(cMap, true, 1, 1);
  const bumpMap = finalizeTexture(cBump, false, 1, 1);
  const roughnessMap = finalizeTexture(cRough, false, 1, 1);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    }
  };
}

/**
 * Triple-junction GaAs space solar cell grid texture.
 * Recognizable clipped-corner dark indigo wafers with fine silver interconnects
 * and high-contrast cell-vs-substrate roughness so the rim light glints cleanly.
 */
export function createSolarCellTextures(): TextureTriplet {
  const w = 512;
  const h = 256;
  const [cMap, ctxMap] = makeCanvas(w, h);
  const [cBump, ctxBump] = makeCanvas(w, h);
  const [cRough, ctxRough] = makeCanvas(w, h);

  // Dark Kapton/composite substrate between cells
  ctxMap.fillStyle = '#090b10';
  ctxMap.fillRect(0, 0, w, h);
  ctxBump.fillStyle = '#303030';
  ctxBump.fillRect(0, 0, w, h);
  ctxRough.fillStyle = '#c8c8c8';
  ctxRough.fillRect(0, 0, w, h);

  const cols = 10;
  const rows = 4;
  const padX = 5;
  const padY = 5;
  const cw = w / cols;
  const ch = h / rows;
  const rng = mulberry32(42);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + padX * 0.5;
      const y = r * ch + padY * 0.5;
      const tw = cw - padX;
      const th = ch - padY;
      const cut = 5.5;

      const drawCell = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        ctx.moveTo(x + cut, y);
        ctx.lineTo(x + tw - cut, y);
        ctx.lineTo(x + tw, y + cut);
        ctx.lineTo(x + tw, y + th - cut);
        ctx.lineTo(x + tw - cut, y + th);
        ctx.lineTo(x + cut, y + th);
        ctx.lineTo(x, y + th - cut);
        ctx.lineTo(x, y + cut);
        ctx.closePath();
      };

      // Slight wafer-to-wafer iridescent tint shift (brightened slightly for space rim readability)
      const shift = (rng() - 0.5) * 20;
      const rr = Math.max(20, Math.round(30 + shift * 0.5));
      const rg = Math.max(36, Math.round(52 + shift * 0.7));
      const rb = Math.max(76, Math.round(112 + shift));
      drawCell(ctxMap);
      ctxMap.fillStyle = `rgb(${rr},${rg},${rb})`;
      ctxMap.fill();

      // Subtle glossy coverglass variation
      drawCell(ctxBump);
      ctxBump.fillStyle = '#d8d8d8';
      ctxBump.fill();

      const roughVal = Math.round(42 + rng() * 18); // glossy ~0.16-0.24
      drawCell(ctxRough);
      ctxRough.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      ctxRough.fill();

      // Fine silver grid fingers across wafer
      ctxMap.strokeStyle = 'rgba(180, 196, 218, 0.35)';
      ctxMap.lineWidth = 0.75;
      for (let f = 1; f < 6; f++) {
        const fy = y + (th * f) / 6;
        ctxMap.beginPath();
        ctxMap.moveTo(x + 2, fy);
        ctxMap.lineTo(x + tw - 2, fy);
        ctxMap.stroke();
      }
      // Two bright vertical busbars
      ctxMap.strokeStyle = 'rgba(215, 224, 236, 0.65)';
      ctxMap.lineWidth = 1.1;
      for (const bx of [x + tw * 0.28, x + tw * 0.72]) {
        ctxMap.beginPath();
        ctxMap.moveTo(bx, y + 1);
        ctxMap.lineTo(bx, y + th - 1);
        ctxMap.stroke();
      }

      // Silver interconnect tabs at corner chamfers
      ctxMap.fillStyle = 'rgba(210, 215, 225, 0.8)';
      ctxMap.fillRect(x + tw * 0.24, y - 2, tw * 0.08, 3);
      ctxMap.fillRect(x + tw * 0.68, y - 2, tw * 0.08, 3);
    }
  }

  const map = finalizeTexture(cMap, true, 1, 1);
  const bumpMap = finalizeTexture(cBump, false, 1, 1);
  const roughnessMap = finalizeTexture(cRough, false, 1, 1);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    }
  };
}

/** Silver-white optical solar reflector (OSR) radiator tile texture. */
export function createRadiatorTextures(): TextureTriplet {
  const size = 256;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxMap.fillStyle = '#3a414b';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#303030';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#a0a0a0';
  ctxRough.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;
  const rng = mulberry32(99);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = Math.round(156 + (rng() - 0.5) * 20);
      ctxMap.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
      ctxMap.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      ctxBump.fillStyle = '#d0d0d0';
      ctxBump.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      const rv = Math.round(68 + rng() * 26);
      ctxRough.fillStyle = `rgb(${rv},${rv},${rv})`;
      ctxRough.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
    }
  }

  const map = finalizeTexture(cMap, true, 1, 1);
  const bumpMap = finalizeTexture(cBump, false, 1, 1);
  const roughnessMap = finalizeTexture(cRough, false, 1, 1);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    }
  };
}

/** Phased-array L/S-band communications patch panel texture. */
export function createPhasedArrayTextures(): TextureTriplet {
  const size = 256;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxMap.fillStyle = '#181c24';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#404040';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#a8a8a8';
  ctxRough.fillRect(0, 0, size, size);

  const n = 8;
  const step = size / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const cx = (c + 0.5) * step;
      const cy = (r + 0.5) * step;
      const pw = step * 0.58;
      // Microstrip patch element
      ctxMap.fillStyle = '#b48b52';
      ctxMap.fillRect(cx - pw * 0.5, cy - pw * 0.5, pw, pw);
      // Tiny dark feed slot notch
      ctxMap.fillStyle = '#1c2029';
      ctxMap.fillRect(cx - pw * 0.14, cy + pw * 0.1, pw * 0.28, pw * 0.16);

      ctxBump.fillStyle = '#e0e0e0';
      ctxBump.fillRect(cx - pw * 0.5, cy - pw * 0.5, pw, pw);

      ctxRough.fillStyle = '#484848';
      ctxRough.fillRect(cx - pw * 0.5, cy - pw * 0.5, pw, pw);
    }
  }

  const map = finalizeTexture(cMap, true, 1, 1);
  const bumpMap = finalizeTexture(cBump, false, 1, 1);
  const roughnessMap = finalizeTexture(cRough, false, 1, 1);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    }
  };
}

/**
 * Chamfered rectangular octagon prism for the main satellite bus or collar rings.
 * Centered at origin, extruded symmetrically along Y.
 */
export function createChamferedBoxGeometry(
  widthX: number,
  heightY: number,
  depthZ: number,
  chamfer: number,
  bevel = 0.008
): BufferGeometry {
  const hx = widthX / 2;
  const hz = depthZ / 2;
  const c = Math.min(chamfer, hx * 0.45, hz * 0.45);
  const s = new Shape();
  s.moveTo(-hx + c, -hz);
  s.lineTo(hx - c, -hz);
  s.lineTo(hx, -hz + c);
  s.lineTo(hx, hz - c);
  s.lineTo(hx - c, hz);
  s.lineTo(-hx + c, hz);
  s.lineTo(-hx, hz - c);
  s.lineTo(-hx, -hz + c);
  s.closePath();

  const geo = new ExtrudeGeometry(s, {
    depth: Math.max(0.005, heightY - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1
  });
  // Center extrusion along Z, then rotate so extrusion lies along Y
  geo.center();
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Hollow chamfered frame ring (for launch-adapter / bus stiffening collars).
 */
export function createChamferedRingGeometry(
  widthX: number,
  heightY: number,
  depthZ: number,
  chamfer: number,
  wall: number
): BufferGeometry {
  const hx = widthX / 2;
  const hz = depthZ / 2;
  const c = Math.min(chamfer, hx * 0.45, hz * 0.45);
  const outer = new Shape();
  outer.moveTo(-hx + c, -hz);
  outer.lineTo(hx - c, -hz);
  outer.lineTo(hx, -hz + c);
  outer.lineTo(hx, hz - c);
  outer.lineTo(hx - c, hz);
  outer.lineTo(-hx + c, hz);
  outer.lineTo(-hx, hz - c);
  outer.lineTo(-hx, -hz + c);
  outer.closePath();

  const ihx = hx - wall;
  const ihz = hz - wall;
  const ic = Math.max(0.01, c - wall * 0.65);
  const hole = new Shape();
  hole.moveTo(-ihx + ic, -ihz);
  hole.lineTo(ihx - ic, -ihz);
  hole.lineTo(ihx, -ihz + ic);
  hole.lineTo(ihx, ihz - ic);
  hole.lineTo(ihx - ic, ihz);
  hole.lineTo(-ihx + ic, ihz);
  hole.lineTo(-ihx, ihz - ic);
  hole.lineTo(-ihx, -ihz + ic);
  hole.closePath();
  outer.holes.push(hole);

  const geo = new ExtrudeGeometry(outer, {
    depth: heightY,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Double-walled parabolic reflector dish opening along +Y (or rotated in scene).
 * Includes a rolled outer stiffening rim lip and a stepped backing hub so
 * silhouettes from behind, edge-on, and front all read as solid aerospace hardware.
 */
export function createParabolicDishGeometry(
  radius: number,
  depth: number,
  thickness = 0.011,
  radialSegments = 48
): BufferGeometry {
  const steps = 16;
  const pts: Vector2[] = [];

  // Inner concave parabola from center (slightly flattened hub) to rim
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = Math.max(0.002, t * radius);
    const y = t * t * depth;
    pts.push(new Vector2(r, y));
  }
  // Rolled stiffening lip at outer rim
  pts.push(new Vector2(radius + thickness * 0.55, depth + thickness * 0.45));
  pts.push(new Vector2(radius + thickness * 0.55, depth - thickness * 0.85));
  pts.push(new Vector2(radius - thickness * 0.15, depth - thickness * 1.15));

  // Outer convex shell back to hub
  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    const r = Math.max(0.002, t * radius);
    const y = t * t * depth - thickness * (1 + (1 - t) * 0.45);
    pts.push(new Vector2(r, y));
  }

  // Stepped rear backing hub boss for boom mount
  pts.push(new Vector2(radius * 0.24, -thickness * 1.55));
  pts.push(new Vector2(radius * 0.22, -thickness * 2.9));
  pts.push(new Vector2(0.002, -thickness * 2.9));

  const geo = new LatheGeometry(pts, radialSegments);
  // Rotate so dish boresight points along +Z
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Double-walled Rao-style parabolic apogee thruster bell nozzle.
 * Axis runs along -X from throat (x=0) to exit plane (x=-length).
 */
export function createThrusterBellGeometry(
  throatR: number,
  exitR: number,
  length: number,
  radialSegments = 36
): BufferGeometry {
  const steps = 14;
  const wall = 0.008;
  const pts: Vector2[] = [];

  // Inner bell profile (from throat down to exit lip)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * length;
    // Parabolic expansion flare
    const r = throatR + (exitR - throatR) * Math.pow(t, 0.72);
    pts.push(new Vector2(r, y));
  }
  // Exit stiffening lip
  pts.push(new Vector2(exitR + wall * 1.35, -length));
  pts.push(new Vector2(exitR + wall * 1.35, -length + wall * 1.6));
  pts.push(new Vector2(exitR + wall * 0.7, -length + wall * 2.2));

  // Outer bell profile returning up to throat
  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    const y = -t * length;
    const r = throatR + (exitR - throatR) * Math.pow(t, 0.72) + wall;
    pts.push(new Vector2(r, y));
  }
  // Close slightly inward at throat mount
  pts.push(new Vector2(throatR * 0.65, 0));

  const geo = new LatheGeometry(pts, radialSegments);
  // Rotate so nozzle exhaust points along -X
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Returns position, quaternion-friendly Euler, and length for a straight strut
 * connecting two 3D points. Useful for clean dish tripods, yokes, and booms.
 */
export interface StrutTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  length: number;
}

export function strutBetween(
  a: [number, number, number],
  b: [number, number, number]
): StrutTransform {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  const mid: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  // Default CylinderGeometry aligns with +Y. Compute yaw/pitch to align +Y with (dx, dy, dz).
  const horiz = Math.hypot(dx, dz);
  const rx = Math.atan2(horiz, dy);
  const ry = Math.atan2(dx, dz);
  return { position: mid, rotation: [rx, ry, 0], length };
}
