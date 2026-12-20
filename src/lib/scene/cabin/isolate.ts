import { on } from 'svelte/events';

/**
 * Attachment for DOM placed in the scene with <HTML transform>: keeps its
 * pointer input from also reaching Threlte's raycaster (which would select the
 * cabin object behind it). Uses svelte's on(), so delegated handlers inside
 * the node still run before propagation stops.
 */
export function isolatePointer(node: HTMLElement) {
  const events = [
    'pointerdown',
    'pointermove',
    'pointerup',
    'click',
    'dblclick',
    'contextmenu'
  ] as const;
  const cleanups = events.map((event) => on(node, event, (e) => e.stopPropagation()));
  return () => cleanups.forEach((cleanup) => cleanup());
}
