/**
 * What this visit has already shown the viewer, so the first-time hints
 * (an object tagged "select to open", the manifest's "select to open")
 * appear once per visit and then get out of the way. Kept in
 * sessionStorage: a new tab is a new visit.
 */
import { browser } from '$app/environment';

const KEY = 'porthole.visit';

type Visit = { hinted: boolean; locked: boolean };

function load(): Visit {
  if (!browser) return { hinted: false, locked: false };
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<Visit>;
    return { hinted: saved.hinted === true, locked: saved.locked === true };
  } catch {
    return { hinted: false, locked: false };
  }
}

export const visit = $state<Visit>(load());

/** Note that a hint has been shown or a target locked, for the rest of the visit. */
export function remember(key: keyof Visit) {
  if (visit[key]) return;
  visit[key] = true;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(visit));
  } catch {
    // Storage can be unavailable (private modes); the hint then shows again next load.
  }
}
