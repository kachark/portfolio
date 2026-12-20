import { getContext, setContext } from 'svelte';

/**
 * Set by the scan around the object component it re-renders as a hologram.
 * An object's own screen tags (e.g. the poodle's LOST CARGO) check it so they
 * show on the real object outside, not on its scan.
 */
const KEY = Symbol('scan');
export const markScan = () => setContext(KEY, true);
export const inScan = (): boolean => getContext<boolean>(KEY) ?? false;
