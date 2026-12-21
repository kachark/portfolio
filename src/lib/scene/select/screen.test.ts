import { describe, expect, it } from 'vitest';
import { edgeMark, inside, ndcToPx, padBox, type Safe } from './screen';

const view = { x: 500, y: 400 };
const safe: Safe = { left: 20, top: 20, right: 980, bottom: 780 };

describe('ndcToPx', () => {
  it('maps the NDC corners to the window corners, y down', () => {
    expect(ndcToPx(-1, 1, 1000, 800)).toEqual({ x: 0, y: 0 });
    expect(ndcToPx(1, -1, 1000, 800)).toEqual({ x: 1000, y: 800 });
    expect(ndcToPx(0, 0, 1000, 800)).toEqual(view);
  });
});

describe('padBox', () => {
  it('pads on every side', () => {
    expect(padBox({ x: 100, y: 100, w: 80, h: 60 }, 10, 0)).toEqual({
      x: 90,
      y: 90,
      w: 100,
      h: 80
    });
  });
  it('grows a tiny box about its centre to the minimum', () => {
    const box = padBox({ x: 100, y: 100, w: 4, h: 4 }, 0, 44);
    expect(box).toEqual({ x: 80, y: 80, w: 44, h: 44 });
  });
});

describe('inside', () => {
  it('is inclusive at the rim and false beyond it', () => {
    expect(inside({ x: 20, y: 400 }, safe)).toBe(true);
    expect(inside({ x: 19, y: 400 }, safe)).toBe(false);
    expect(inside({ x: 500, y: 781 }, safe)).toBe(false);
  });
});

describe('edgeMark', () => {
  it('puts a target off the right side on the right rim, pointing right', () => {
    const m = edgeMark({ x: 2000, y: 400 }, false, safe, view);
    expect(m.at).toEqual({ x: 980, y: 400 });
    expect(m.angle).toBeCloseTo(0);
  });

  it('follows the bearing to a corner-ish target and clamps to the nearer rim', () => {
    const m = edgeMark({ x: 500 + 960, y: 400 - 2000 }, false, safe, view);
    expect(m.at.y).toBeCloseTo(20);
    expect(m.at.x).toBeGreaterThan(500);
    expect(m.at.x).toBeLessThan(980);
    expect(m.angle).toBeLessThan(0); // up and to the right, y down
  });

  it('flips a target behind the viewer', () => {
    // Behind and to the right projects to the left of the window centre.
    const m = edgeMark({ x: 300, y: 400 }, true, safe, view);
    expect(m.at.x).toBe(980);
  });

  it('aims from the centre of a safe area that is not centred in the window', () => {
    // A bottom sheet covers the lower 60%: the safe area is the top strip.
    const strip: Safe = { left: 0, top: 0, right: 1000, bottom: 320 };
    const m = edgeMark({ x: 500, y: 700 }, false, strip, view);
    expect(m.at).toEqual({ x: 500, y: 320 });
  });

  it('never divides by zero at dead centre', () => {
    const m = edgeMark(view, true, safe, view);
    expect(Number.isFinite(m.at.x) && Number.isFinite(m.at.y)).toBe(true);
  });
});
