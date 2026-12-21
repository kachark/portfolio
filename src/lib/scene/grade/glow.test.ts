import { Camera, Mesh, Raycaster } from 'three';
import { describe, expect, it } from 'vitest';
import { GLOW_LAYER, glow } from './glow';

describe('glow', () => {
  it('adds the glow layer and keeps the object on the default layer', () => {
    const mesh = new Mesh();
    glow(mesh);
    expect(mesh.layers.isEnabled(GLOW_LAYER)).toBe(true);
    expect(mesh.layers.isEnabled(0)).toBe(true);
  });

  it('is seen by a camera set to the glow layer, and still raycast as before', () => {
    const mesh = new Mesh();
    glow(mesh);
    const camera = new Camera();
    camera.layers.set(GLOW_LAYER);
    expect(mesh.layers.test(camera.layers)).toBe(true);
    expect(mesh.layers.test(new Raycaster().layers)).toBe(true);
  });

  it('leaves unmarked objects out of the glow render', () => {
    const camera = new Camera();
    camera.layers.set(GLOW_LAYER);
    expect(new Mesh().layers.test(camera.layers)).toBe(false);
  });
});
