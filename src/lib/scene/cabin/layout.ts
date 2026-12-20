/**
 * The cabin: what sits between the viewer and the window. Same coordinates as
 * ../layout.ts (camera at the origin looking down -Z, +Y up). Everything
 * outside the ship lies beyond WINDOW_Z.
 *
 * Seen from the camera: a window larger than the screen (its rim shows only
 * in the corners and at the sides), a curved commander's desk across the
 * bottom, a hologram manifest on the desk's left, a guitar figurine in the
 * middle, polaroids taped to the inside of the glass, and a robotic arm on
 * the right of the frame that swings a display panel into view.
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
export const FIGURINE_POSITION = new Vector3(0.15, DESK_Y, -2.0);
/** Figurine height, desk to headstock tip. */
export const FIGURINE_HEIGHT = 0.42;

/**
 * Polaroids on the inside of the glass, along the left of the rim, each with
 * its own small tilt. Size is the photo card's (w, h); facing the camera.
 */
export const POLAROID_SIZE: [number, number] = [0.36, 0.43];
export const POLAROIDS: { position: Vector3; tilt: number }[] = [
  { position: new Vector3(-1.88, 0.98, WINDOW_Z + 0.01), tilt: 0.1 },
  { position: new Vector3(-1.48, 1.14, WINDOW_Z + 0.012), tilt: -0.07 },
  { position: new Vector3(-1.96, 0.48, WINDOW_Z + 0.014), tilt: -0.05 },
  { position: new Vector3(-1.08, 1.2, WINDOW_Z + 0.016), tilt: 0.08 }
];

/** The robotic arm: its base on the right of the window frame. */
export const ARM_BASE = new Vector3(2.05, -0.25, -2.75);
/** Display panel (w, h) of its screen, and where the arm holds it when open. */
export const PANEL_SIZE: [number, number] = [1.05, 0.7];
/**
 * HTML on the panel's screen is laid out at SCREEN_PX css px and scaled to
 * PANEL_SIZE. (Threlte's <HTML transform> maps 1 css px to scale × 0.025
 * scene units.) 735 px wide reads near 1:1 from the CAMERA_PANEL pose.
 */
export const SCREEN_PX: [number, number] = [735, 490];
export const SCREEN_SCALE = PANEL_SIZE[0] / (SCREEN_PX[0] * 0.025);
export const PANEL_OPEN = {
  position: new Vector3(0.5, 0.02, -1.6),
  rotation: new Euler(0, -0.11, 0)
};

/** Camera poses: looking out, and turned toward the open panel. */
export const CAMERA_IDLE = { position: new Vector3(0, 0, 0), target: new Vector3(0, 0.05, -3) };
export const CAMERA_PANEL = {
  position: new Vector3(0.35, 0.02, -0.24),
  target: PANEL_OPEN.position.clone()
};
