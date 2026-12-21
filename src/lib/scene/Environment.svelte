<script lang="ts">
  // A dim procedural environment for reflections. Metal shows little but what
  // it reflects; with nothing to reflect it renders black against black space.
  // This one is what a craft out here would actually see: dark sky above, the
  // planet's glow below, the sun, and behind the viewer the lit cabin (DL-06:
  // a warm room in a cold void), so metal near the glass reflects the room.
  import { useThrelte } from '@threlte/core';
  import {
    CanvasTexture,
    EquirectangularReflectionMapping,
    PMREMGenerator,
    SRGBColorSpace,
    type Texture
  } from 'three';
  import { cabin } from '$lib/theme/tokens';
  import { PLANET_POSITION, SUN_DIRECTION } from './layout';

  let { atmosphere = '#7fb2ff', intensity = 1.1 }: { atmosphere?: string; intensity?: number } =
    $props();

  const { scene, renderer } = useThrelte();

  /** Deep space toward the horizon, and toward the poles. */
  const VOID_HORIZON = '#0b0f17';
  const VOID_POLE = '#05070b';
  const SUN = '#fff8ee';
  /** How far round from straight behind the viewer the cabin's glow reaches. */
  const CABIN_SPREAD = 0.42;

  /** Equirect pixel for a world direction (three.js convention). */
  function toUv(x: number, y: number, z: number, w: number, h: number): [number, number] {
    const u = 0.5 + Math.atan2(x, -z) / (2 * Math.PI);
    const v = 0.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI;
    return [u * w, v * h];
  }

  function paint(air: string): Texture {
    const w = 256;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d')!;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, VOID_POLE);
    sky.addColorStop(0.5, VOID_HORIZON);
    sky.addColorStop(1, VOID_POLE);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    // The cabin, behind the viewer and a little below eye level: walnut lit
    // by the sodium lamp. Straight behind (+Z) is the equirect's seam, u = 0
    // and u = 1, so paint it at both edges.
    const [, cy] = toUv(0, -0.15, 1, w, h);
    for (const x of [0, w]) {
      const room = g.createRadialGradient(x, cy, 0, x, cy, w * CABIN_SPREAD);
      room.addColorStop(0, cabin.walnut);
      room.addColorStop(0.5, `${cabin.soot}cc`);
      room.addColorStop(1, `${cabin.soot}00`);
      g.fillStyle = room;
      g.fillRect(0, 0, w, h);
    }

    // The planet: a broad glow toward it, tinted by its atmosphere.
    const p = PLANET_POSITION.clone().normalize();
    const [px, py] = toUv(p.x, p.y, p.z, w, h);
    const planet = g.createRadialGradient(px, py, 0, px, py, h * 0.55);
    planet.addColorStop(0, air);
    planet.addColorStop(0.6, `${air}55`);
    planet.addColorStop(1, '#00000000');
    g.fillStyle = planet;
    g.fillRect(0, 0, w, h);

    // The sun: small and hot.
    const s = SUN_DIRECTION;
    const [sx, sy] = toUv(s.x, s.y, s.z, w, h);
    const sun = g.createRadialGradient(sx, sy, 0, sx, sy, 10);
    sun.addColorStop(0, SUN);
    sun.addColorStop(1, `${SUN}00`);
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);

    const tex = new CanvasTexture(canvas);
    tex.mapping = EquirectangularReflectionMapping;
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }

  $effect(() => {
    const source = paint(atmosphere);
    const pmrem = new PMREMGenerator(renderer);
    const env = pmrem.fromEquirectangular(source).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    source.dispose();
    pmrem.dispose();
    return () => {
      if (scene.environment === env) scene.environment = null;
      env.dispose();
    };
  });
</script>
