/**
 * The cabin: what sits between the viewer and the window. Same coordinates as
 * ../layout.ts (camera at the origin looking down -Z, +Y up). Everything
 * outside the ship lies beyond WINDOW_Z.
 *
 * Seen from the camera: a window larger than the screen (its rim shows only
 * in the corners and at the sides), a curved commander's desk across the
 * bottom, a hologram manifest on the desk's left, a guitar figurine in the
 * middle, polaroids taped to the inside of the glass, and a robotic arm on
 * the right of the frame that swings a hologram projector into view.
 */
import { Euler, Vector3 } from 'three';

/** The glass, and the bulkhead around it. */
export const WINDOW_Z = -3;
export const WINDOW_CENTER = new Vector3(0, 0.3, WINDOW_Z);
export const WINDOW_RADIUS = 2.35;
/** How deep the window's rim is (the tunnel through the hull). */
export const WINDOW_DEPTH = 0.35;

/** Desk top: a slab whose front edge bows toward the viewer. */
export const DESK_Y = -0.78;
export const DESK_BACK_Z = -2.6;
export const DESK_FRONT_Z = -1.0;
export const DESK_HALF_WIDTH = 3.2;

/** Things on the desk: positions are where each sits on the desk top. */
export const EMITTER_POSITION = new Vector3(-0.8, DESK_Y, -1.7);
export const MUG_POSITION = new Vector3(-1.26, DESK_Y, -1.94);
export const BOBBLEHEAD_POSITION = new Vector3(-0.23, DESK_Y, -2.04);
/**
 * The bobblehead's size relative to the figurine (FIGURINE_HEIGHT): a
 * collectible a little shorter than the guitar beside it.
 */
export const BOBBLEHEAD_SCALE = 0.5;
export const FIGURINE_POSITION = new Vector3(0.15, DESK_Y, -2.0);
/** Figurine height, desk to headstock tip. */
export const FIGURINE_HEIGHT = 0.42;

/**
 * Polaroids on the inside of the glass, along the left of the rim, each with
 * its caption, its own small tilt and how it is taped up. Size is the photo
 * card's (w, h); facing the camera.
 */
export const POLAROID_SIZE: [number, number] = [0.36, 0.43];
/** One strip across the top edge, or two across the top corners. */
export type TapeStyle = 'centre' | 'corners';
export const POLAROIDS: { label: string; position: Vector3; tilt: number; tape: TapeStyle }[] = [
  {
    label: 'Switzerland',
    position: new Vector3(-1.88, 0.98, WINDOW_Z + 0.01),
    tilt: 0.1,
    tape: 'centre'
  },
  {
    label: 'London',
    position: new Vector3(-1.48, 1.14, WINDOW_Z + 0.012),
    tilt: -0.07,
    tape: 'corners'
  },
  {
    label: 'New York',
    position: new Vector3(-1.96, 0.48, WINDOW_Z + 0.014),
    tilt: -0.05,
    tape: 'corners'
  },
  {
    label: 'Boston',
    position: new Vector3(-1.08, 1.2, WINDOW_Z + 0.016),
    tilt: 0.08,
    tape: 'centre'
  }
];

/**
 * The robotic arm: its shoulder on a pedestal at the desk's back right
 * corner, against the window frame. Stowed, it folds the projector back
 * beside the pedestal.
 */
export const ARM_BASE = new Vector3(1.62, DESK_Y + 0.2, -2.38);
export const ARM_STOWED = new Vector3(1.95, DESK_Y + 0.3, -2.62);
/**
 * The arm's hologram projector, where the arm holds it while an entry is
 * selected: held above the desk, just left of the reading panel (docked on
 * the right of the screen), so the scan stands beside the panel, clear of the
 * desk figures, and the middle of the window stays clear for the locked object.
 */
export const PROJECTOR_OPEN = {
  position: new Vector3(0.3, -0.5, -1.6),
  rotation: new Euler(0, -0.2, 0)
};
/** Radius of the scan (the hologram of the selected object) above the projector. */
export const SCAN_RADIUS = 0.14;

/**
 * Camera poses: looking out, and settled a touch toward the scan while
 * something is selected (selecting never takes you away from the object).
 */
export const CAMERA_IDLE = { position: new Vector3(0, 0, 0), target: new Vector3(0, 0.05, -3) };
export const CAMERA_SCAN = {
  position: new Vector3(0.05, -0.02, 0),
  target: new Vector3(0.14, -0.03, -3)
};
