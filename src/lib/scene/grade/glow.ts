import type { Object3D } from 'three';

/**
 * The three.js layer that marks an object as a light source for the grade's
 * bloom (see GlowBloomEffect). Only emitters belong on it: lamps, holograms,
 * engine plumes. Lit surfaces never do, however bright, so the planet stays
 * the brightest thing in frame without blooming.
 */
export const GLOW_LAYER = 10;

/**
 * Put an object on the glow layer (it stays on its other layers, so it still
 * renders and raycasts as before). Layers don't inherit: call it on each mesh.
 * Fits Threlte's `oncreate`: `<T.Mesh oncreate={glow}>`.
 */
export function glow(object: Object3D) {
  object.layers.enable(GLOW_LAYER);
}
