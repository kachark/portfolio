/**
 * Screen geometry for the target reticle: pure functions, so the rules for
 * where brackets and edge markers go can be tested without a renderer.
 * Everything here is in CSS px with the origin at the window's top left.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The part of the window the scene is visible through (clear of the panel or sheet). */
export interface Safe {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** NDC (-1..1, y up) to window px (y down). */
export const ndcToPx = (x: number, y: number, width: number, height: number): Point => ({
  x: ((x + 1) / 2) * width,
  y: ((1 - y) / 2) * height
});

/**
 * Grow a box to at least `min` on each side, about its centre, after padding
 * it: small, distant targets still get a box worth seeing and hitting.
 */
export function padBox(box: Rect, pad: number, min: number): Rect {
  let { x, y, w, h } = { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad };
  if (w < min) [x, w] = [x - (min - w) / 2, min];
  if (h < min) [y, h] = [y - (min - h) / 2, min];
  return { x, y, w, h };
}

/** Whether a point lies inside the safe area. */
export const inside = (p: Point, safe: Safe) =>
  p.x >= safe.left && p.x <= safe.right && p.y >= safe.top && p.y <= safe.bottom;

export interface EdgeMark {
  /** Where the marker sits, on the rim of the safe area. */
  at: Point;
  /** Bearing from the safe area's centre toward the target, radians (0 = right, y down). */
  angle: number;
}

/**
 * Where an edge marker goes for a target at `target` (window px): the point
 * where the ray from the safe area's centre toward the target crosses the
 * safe area's rim. A target behind the viewer projects mirrored through the
 * centre of the window, so its direction is flipped first.
 */
export function edgeMark(target: Point, behind: boolean, safe: Safe, view: Point): EdgeMark {
  const centre = { x: (safe.left + safe.right) / 2, y: (safe.top + safe.bottom) / 2 };
  let dx = target.x - centre.x;
  let dy = target.y - centre.y;
  if (behind) {
    // The projection of a point behind the camera lands mirrored through the
    // window's centre: its true bearing is from there, away from that point.
    dx = view.x - target.x;
    dy = view.y - target.y;
  }
  if (dx === 0 && dy === 0) dy = 1; // dead centre behind: say "below"
  const halfW = (safe.right - safe.left) / 2;
  const halfH = (safe.bottom - safe.top) / 2;
  const t = Math.min(dx ? halfW / Math.abs(dx) : Infinity, dy ? halfH / Math.abs(dy) : Infinity);
  return { at: { x: centre.x + dx * t, y: centre.y + dy * t }, angle: Math.atan2(dy, dx) };
}
