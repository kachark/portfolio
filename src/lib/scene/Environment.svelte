<script lang="ts">
  // A dim procedural environment for reflections. Metal shows little but what
  // it reflects; with nothing to reflect it renders black against black space.
  // This one is what a craft out here would actually see: dark sky above, the
  // planet's glow below, and the sun.
  import { useThrelte } from '@threlte/core';
  import {
    CanvasTexture,
    EquirectangularReflectionMapping,
    PMREMGenerator,
    SRGBColorSpace,
    type Texture
  } from 'three';
  import { PLANET_POSITION, SUN_DIRECTION } from './layout';

  let { atmosphere = '#7fb2ff', intensity = 1.1 }: { atmosphere?: string; intensity?: number } =
    $props();

  const { scene, renderer } = useThrelte();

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
    sky.addColorStop(0, '#05070b');
    sky.addColorStop(0.5, '#0b0f17');
    sky.addColorStop(1, '#05070b');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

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
    sun.addColorStop(0, '#fff8ee');
    sun.addColorStop(1, '#fff8ee00');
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
