import { unstable_isUnrecognizedActionError } from "next/navigation";

/**
 * A page opened before the shop was updated can't submit to the new version: Next.js gives each
 * build its own Server Action ids, and answers an old id with an error. A reload fixes it, so forms
 * keep what was typed, reload, and ask the visitor to press the button again.
 */
export const isStalePage = unstable_isUnrecognizedActionError;

/** For small forms with nothing worth keeping. */
export const STALE_PAGE_MESSAGE =
  "The shop was just updated. Please refresh this page and try again.";

const key = (form: string) => `nn-kept-${form}`;
const MAX_AGE_MS = 10 * 60_000;

/** Saves the form for the reload (this tab only) and reloads. False when it could not be saved. */
export function reloadKeeping(form: string, values: object): boolean {
  try {
    sessionStorage.setItem(key(form), JSON.stringify({ at: Date.now(), values }));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** What was typed before the reload, once; null when there is nothing (or it is old). */
export function takeKept<T extends object>(form: string): Partial<T> | null {
  try {
    const raw = sessionStorage.getItem(key(form));
    if (!raw) return null;
    sessionStorage.removeItem(key(form));
    const kept = JSON.parse(raw) as { at: number; values: Partial<T> };
    return Date.now() - kept.at < MAX_AGE_MS ? kept.values : null;
  } catch {
    return null;
  }
}
