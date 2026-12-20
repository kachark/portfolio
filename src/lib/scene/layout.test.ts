import { describe, expect, it } from 'vitest';
import { CAMERA_FOV, CAMERA_FOV_MAX, fovForAspect } from './layout';

describe('fovForAspect', () => {
  it('keeps the base FOV at and above the design aspect', () => {
    expect(fovForAspect(16 / 10)).toBeCloseTo(CAMERA_FOV);
    expect(fovForAspect(21 / 9)).toBe(CAMERA_FOV);
  });
  it('widens on narrower windows, up to the cap', () => {
    const square = fovForAspect(1);
    expect(square).toBeGreaterThan(CAMERA_FOV);
    expect(square).toBeLessThan(CAMERA_FOV_MAX);
    expect(fovForAspect(0.45)).toBe(CAMERA_FOV_MAX);
  });
});
