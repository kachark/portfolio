<script lang="ts">
  // Instant-photo card taped to the inside of the cabin window.
  // Contract: props `photo?: string` (image URL; none -> blank faintly toned card),
  // `label: string`, optional `hovered?: boolean` and `atmosphere?: string`.
  // Renders a card of POLAROID_SIZE centred at the origin in the XY plane,
  // facing +Z (the cabin side), with translucent tape and gentle curl/warp.
  // Backlit by the planet through the glass. No position/tilt of its own.
  import { T, useTask } from '@threlte/core';
  import {
    CanvasTexture,
    Color,
    DoubleSide,
    LinearFilter,
    LinearMipmapLinearFilter,
    PlaneGeometry,
    SRGBColorSpace
  } from 'three';
  import { POLAROID_SIZE } from './layout';

  let {
    photo,
    label,
    hovered = false,
    atmosphere = '#8fb6e8'
  }: {
    photo?: string;
    label: string;
    hovered?: boolean;
    atmosphere?: string;
  } = $props();

  const [W, H] = POLAROID_SIZE;

  // Deterministic pseudo-random helper seeded from the card label so each
  // polaroid has its own subtle curl, tape layout, and handwriting angle.
  function hashStr(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  }

  function makeNoise(seed: number) {
    let s = Math.floor(seed * 1e6) + 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967295;
    };
  }

  // Exact curl function shared by front, back, and tape placement so nothing clips
  function curlZ(u: number, v: number, seed: number): number {
    // Clamp inputs so fractional powers never produce NaN from floating-point drift
    const au = Math.max(0, Math.min(1, Math.abs(u)));
    const cv = Math.max(0, Math.min(1, v));
    const bow = 0.011 + (seed - 0.5) * 0.005;
    const twist = (hashStr(label + ':t') - 0.5) * 0.016;
    const cornerLift = 0.009 * Math.pow(au, 1.65) * Math.pow(cv, 1.25);
    const bottomCurl = bow * Math.pow(cv, 1.75);
    const asymTwist = twist * u * Math.pow(cv, 1.2);
    const softArch = 0.0026 * (1 - au * au) * Math.sin(cv * Math.PI);
    return bottomCurl + cornerLift + asymTwist + softArch;
  }

  function buildWarpedCardGeometry(zOffset: number, seed: number): PlaneGeometry {
    const geo = new PlaneGeometry(W, H, 20, 24);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = x / (W * 0.5);
      const v = (H * 0.5 - y) / H; // 0 at top edge, 1 at bottom edge
      pos.setZ(i, curlZ(u, v, seed) + zOffset);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Card front, card back (dark chemical backing layer), and thin translucent tape strip
  function createTapeTexture(seed: number): CanvasTexture {
    const tw = 256;
    const th = 96;
    const c = document.createElement('canvas');
    c.width = tw;
    c.height = th;
    const g = c.getContext('2d')!;
    const rand = makeNoise(seed + 0.37);

    // Clip serrated dispenser-cut edges on left & right
    g.beginPath();
    const teeth = 9;
    for (let i = 0; i <= teeth; i++) {
      const py = (i / teeth) * th;
      const px = i % 2 === 0 ? 6 + rand() * 5 : 16 + rand() * 4;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    for (let i = teeth; i >= 0; i--) {
      const py = (i / teeth) * th;
      const px = i % 2 === 0 ? tw - 6 - rand() * 5 : tw - 16 - rand() * 4;
      g.lineTo(px, py);
    }
    g.closePath();
    g.clip();

    // Pale frosted matte tape body with translucent adhesive streaks
    const grad = g.createLinearGradient(0, 0, tw, th);
    grad.addColorStop(0, 'rgba(235, 228, 208, 0.84)');
    grad.addColorStop(0.45, 'rgba(245, 240, 226, 0.68)');
    grad.addColorStop(1, 'rgba(228, 220, 198, 0.82)');
    g.fillStyle = grad;
    g.fillRect(0, 0, tw, th);

    // Faint longitudinal tape creases / adhesive variation
    for (let i = 0; i < 20; i++) {
      const y = rand() * th;
      g.fillStyle =
        rand() > 0.5
          ? `rgba(255,255,255,${0.08 + rand() * 0.14})`
          : `rgba(165,152,130,${0.06 + rand() * 0.1})`;
      g.fillRect(0, y, tw, 1 + rand() * 3.5);
    }

    // Subtle frosted edge highlight
    g.strokeStyle = 'rgba(255, 252, 244, 0.55)';
    g.lineWidth = 2;
    g.strokeRect(0, 1, tw, th - 2);

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }

  // Build front albedo + backlit emissive map (+ optional loaded photo image)
  const CW = 512;
  const CH = Math.round((CW * H) / W); // ~612
  const PAD_X = Math.round(CW * 0.068);
  const PAD_TOP = Math.round(CW * 0.072);
  const PHOTO_S = CW - PAD_X * 2; // square photo area!

  function drawCardCanvases(
    colorCanvas: HTMLCanvasElement,
    emissiveCanvas: HTMLCanvasElement,
    img: HTMLImageElement | null,
    caption: string,
    seed: number
  ) {
    const cg = colorCanvas.getContext('2d')!;
    const eg = emissiveCanvas.getContext('2d')!;
    const rand = makeNoise(seed);

    // --- 1. Card paper background (off-white warm instant film border) ---
    const bgGrad = cg.createLinearGradient(0, 0, CW, CH);
    bgGrad.addColorStop(0, '#eee9dd');
    bgGrad.addColorStop(0.55, '#e8e1d2');
    bgGrad.addColorStop(1, '#dfd7c6');
    cg.fillStyle = bgGrad;
    cg.fillRect(0, 0, CW, CH);

    // Delicate paper fiber speckle
    for (let i = 0; i < 1600; i++) {
      const px = rand() * CW;
      const py = rand() * CH;
      const a = 0.015 + rand() * 0.03;
      cg.fillStyle = rand() > 0.5 ? `rgba(255,252,245,${a})` : `rgba(110,98,80,${a})`;
      cg.fillRect(px, py, 1.5, 1.5);
    }

    // Very soft edge wear shadow along outer border
    cg.strokeStyle = 'rgba(105, 92, 74, 0.22)';
    cg.lineWidth = 6;
    cg.strokeRect(3, 3, CW - 6, CH - 6);

    // --- 2. Backlit emissive base (warm paper glow + atmosphere bleed, darker photo pocket) ---
    const eGrad = eg.createRadialGradient(
      CW * 0.5,
      CH * 0.44,
      PHOTO_S * 0.28,
      CW * 0.5,
      CH * 0.5,
      CH * 0.72
    );
    eGrad.addColorStop(0, '#cfc9bc');
    eGrad.addColorStop(0.6, '#e2dacb');
    eGrad.addColorStop(1, '#fff8ea');
    eg.fillStyle = eGrad;
    eg.fillRect(0, 0, CW, CH);

    // --- 3. Square photo window ---
    cg.save();
    cg.beginPath();
    cg.rect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);
    cg.clip();

    if (img) {
      // Center-crop ('cover') supplied photo into square aperture
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const scale = Math.max(PHOTO_S / iw, PHOTO_S / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      cg.drawImage(img, PAD_X + (PHOTO_S - dw) / 2, PAD_TOP + (PHOTO_S - dh) / 2, dw, dh);
      // Slight film density & subtle light leak inside backlit emissive layer
      eg.fillStyle = '#383d46';
      eg.fillRect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);
      eg.globalAlpha = 0.24;
      eg.drawImage(img, PAD_X + (PHOTO_S - dw) / 2, PAD_TOP + (PHOTO_S - dh) / 2, dw, dh);
      eg.globalAlpha = 1;
    } else {
      // Blank faintly toned instant-film placeholder (no stock or generated images)
      const pGrad = cg.createLinearGradient(PAD_X, PAD_TOP, PAD_X + PHOTO_S, PAD_TOP + PHOTO_S);
      pGrad.addColorStop(0, '#363d48');
      pGrad.addColorStop(0.5, '#272c36');
      pGrad.addColorStop(1, '#1d222a');
      cg.fillStyle = pGrad;
      cg.fillRect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);

      // Gentle radial tone suggesting backlit emulsion film depth
      const glow = cg.createRadialGradient(
        PAD_X + PHOTO_S * 0.48,
        PAD_TOP + PHOTO_S * 0.46,
        PHOTO_S * 0.05,
        PAD_X + PHOTO_S * 0.5,
        PAD_TOP + PHOTO_S * 0.5,
        PHOTO_S * 0.72
      );
      glow.addColorStop(0, 'rgba(148, 162, 184, 0.25)');
      glow.addColorStop(0.65, 'rgba(84, 94, 110, 0.1)');
      glow.addColorStop(1, 'rgba(12, 14, 19, 0.32)');
      cg.fillStyle = glow;
      cg.fillRect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);

      // Fine matte film grain
      for (let i = 0; i < 1400; i++) {
        const px = PAD_X + rand() * PHOTO_S;
        const py = PAD_TOP + rand() * PHOTO_S;
        const a = 0.02 + rand() * 0.035;
        cg.fillStyle = rand() > 0.5 ? `rgba(210,220,235,${a})` : `rgba(8,10,14,${a})`;
        cg.fillRect(px, py, 2, 2);
      }

      // Emissive map for blank photo: darker central emulsion with faint soft light bleed near edges
      eg.fillStyle = '#252a33';
      eg.fillRect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);
      const pe = eg.createRadialGradient(
        PAD_X + PHOTO_S * 0.48,
        PAD_TOP + PHOTO_S * 0.48,
        PHOTO_S * 0.04,
        PAD_X + PHOTO_S * 0.5,
        PAD_TOP + PHOTO_S * 0.5,
        PHOTO_S * 0.68
      );
      pe.addColorStop(0, 'rgba(120, 138, 168, 0.28)');
      pe.addColorStop(1, 'rgba(30, 36, 46, 0.05)');
      eg.fillStyle = pe;
      eg.fillRect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);
    }
    cg.restore();

    // Subtle recessed inner bevel shadow where card frame overlaps photo square
    cg.strokeStyle = 'rgba(15, 14, 18, 0.52)';
    cg.lineWidth = 4;
    cg.strokeRect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);
    cg.strokeStyle = 'rgba(255, 252, 245, 0.35)';
    cg.lineWidth = 1.5;
    cg.strokeRect(PAD_X - 2, PAD_TOP - 2, PHOTO_S + 4, PHOTO_S + 4);

    // Thin dark double-layer seam right around photo window in emissive map
    eg.strokeStyle = 'rgba(42, 42, 48, 0.65)';
    eg.lineWidth = 7;
    eg.strokeRect(PAD_X, PAD_TOP, PHOTO_S, PHOTO_S);

    // --- 4. Handwritten caption in bottom margin ---
    if (caption) {
      const textX = CW * 0.5 + (seed - 0.5) * 14;
      const textY = PAD_TOP + PHOTO_S + (CH - (PAD_TOP + PHOTO_S)) * 0.54;
      const angle = (hashStr(caption + ':a') - 0.5) * 0.055;

      const drawCaption = (ctx: CanvasRenderingContext2D, color: string) => {
        ctx.save();
        ctx.translate(textX, textY);
        ctx.rotate(angle);
        ctx.font = `500 ${Math.round(CW * 0.095)}px "Noteworthy", "Bradley Hand", "Segoe Print", "Apple Chancery", cursive`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(caption, 0, 0);
        // Subtle second slight pass gives organic felt-pen ink depth
        ctx.globalAlpha = 0.25;
        ctx.fillText(caption, 0.6, 0.4);
        ctx.restore();
      };

      drawCaption(cg, '#26252d');
      drawCaption(eg, '#18181c');
    }
  }

  // Deterministic per-card variation (computed reactively whenever label changes)
  const seed = $derived(hashStr(label || 'polaroid'));
  const frontGeo = $derived(buildWarpedCardGeometry(0, seed));
  const backGeo = $derived(buildWarpedCardGeometry(-0.002, seed));
  const tapeTex = $derived(createTapeTexture(seed));

  // Tape arrangement: alternate nicely between 1 centered strip and 2 angled corner strips
  const tapeStrips = $derived.by(() => {
    const useTwoCorners =
      label === 'London' ||
      label === 'New York' ||
      (label !== 'Switzerland' && label !== 'Boston' && seed < 0.5);
    if (!useTwoCorners) {
      return [
        {
          pos: [(seed - 0.5) * 0.025, H * 0.5 - 0.008, 0.0022] as [number, number, number],
          rotZ: (seed - 0.5) * 0.14,
          size: [0.135, 0.032] as [number, number]
        }
      ];
    }
    return [
      {
        pos: [-W * 0.36, H * 0.468, 0.0024] as [number, number, number],
        rotZ: 0.46 + (seed - 0.5) * 0.14,
        size: [0.105, 0.028] as [number, number]
      },
      {
        pos: [W * 0.36, H * 0.468, 0.0024] as [number, number, number],
        rotZ: -0.48 - (seed - 0.5) * 0.12,
        size: [0.105, 0.028] as [number, number]
      }
    ];
  });

  // Backlit card canvases & textures (updated reactively on label or photo load)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = CW;
  colorCanvas.height = CH;
  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = CW;
  emissiveCanvas.height = CH;

  const colorTex = new CanvasTexture(colorCanvas);
  colorTex.colorSpace = SRGBColorSpace;
  colorTex.minFilter = LinearMipmapLinearFilter;
  colorTex.magFilter = LinearFilter;

  const emissiveTex = new CanvasTexture(emissiveCanvas);
  emissiveTex.colorSpace = SRGBColorSpace;
  emissiveTex.minFilter = LinearMipmapLinearFilter;
  emissiveTex.magFilter = LinearFilter;

  $effect(() => {
    let cancelled = false;
    const currentLabel = label;
    const currentSeed = seed;
    const currentPhoto = photo;

    // Immediately draw blank/caption state
    drawCardCanvases(colorCanvas, emissiveCanvas, null, currentLabel, currentSeed);
    colorTex.needsUpdate = true;
    emissiveTex.needsUpdate = true;

    if (currentPhoto) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        drawCardCanvases(colorCanvas, emissiveCanvas, img, currentLabel, currentSeed);
        colorTex.needsUpdate = true;
        emissiveTex.needsUpdate = true;
      };
      img.src = currentPhoto;
    }

    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const fg = frontGeo;
    const bg = backGeo;
    const tt = tapeTex;
    return () => {
      fg.dispose();
      bg.dispose();
      tt.dispose();
    };
  });

  $effect(() => {
    return () => {
      colorTex.dispose();
      emissiveTex.dispose();
    };
  });

  // Warm off-white paper tinted subtly by the planet atmosphere behind the glass
  const emissiveTint = $derived(new Color(atmosphere).lerp(new Color('#f5efe0'), 0.58).getStyle());

  // Smooth hover lift animation (subtle tactile lift away from the glass)
  let liftZ = $state(0);
  let liftRotX = $state(0);
  let glow = $state(0.42);

  useTask((delta) => {
    const k = 1 - Math.exp(-10 * delta);
    const targetZ = hovered ? 0.022 : 0;
    const targetRotX = hovered ? -0.055 : 0;
    const targetGlow = hovered ? 0.64 : 0.42;
    if (
      Math.abs(targetZ - liftZ) > 0.0001 ||
      Math.abs(targetRotX - liftRotX) > 0.0001 ||
      Math.abs(targetGlow - glow) > 0.001
    ) {
      liftZ += (targetZ - liftZ) * k;
      liftRotX += (targetRotX - liftRotX) * k;
      glow += (targetGlow - glow) * k;
    }
  });
</script>

<T.Group position.z={liftZ} rotation.x={liftRotX}>
  <!-- Card front face: off-white instant film paper + photo square + backlit glow -->
  <T.Mesh geometry={frontGeo}>
    <T.MeshStandardMaterial
      color="#fffaf0"
      map={colorTex}
      emissive={emissiveTint}
      emissiveMap={emissiveTex}
      emissiveIntensity={glow}
      roughness={0.86}
      metalness={0.02}
    />
  </T.Mesh>

  <!-- Card back face: matte dark instant-film chemical backing (facing the glass) -->
  <T.Mesh geometry={backGeo}>
    <T.MeshStandardMaterial color="#24252a" roughness={0.95} metalness={0.02} side={DoubleSide} />
  </T.Mesh>

  <!-- Translucent frosted tape strip(s) holding the card onto the glass -->
  {#each tapeStrips as t, i (i)}
    <T.Mesh position={t.pos} rotation.z={t.rotZ} rotation.x={-0.04}>
      <T.PlaneGeometry args={t.size} />
      <T.MeshStandardMaterial
        color="#f5efe0"
        map={tapeTex}
        emissive={emissiveTint}
        emissiveIntensity={0.22}
        transparent
        opacity={0.5}
        roughness={0.58}
        metalness={0.02}
        depthWrite={false}
        side={DoubleSide}
      />
    </T.Mesh>
  {/each}
</T.Group>
