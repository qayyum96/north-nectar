/**
 * After a new deploy, a tab opened on the previous version can ask for script files that no
 * longer exist ("ChunkLoadError"). Reloading fetches the new version. Done at most once a minute
 * per tab, so a real, persistent error never turns into a reload loop.
 */
const KEY = "nn-chunk-reload";

export function isChunkLoadError(error: unknown): boolean {
  const e = error as { name?: unknown; message?: unknown } | null;
  const text = `${String(e?.name ?? "")} ${String(e?.message ?? "")}`;
  return /ChunkLoadError|Loading chunk|Failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    text,
  );
}

/** Whether this error should be answered with a reload (a chunk error not retried in the last minute). */
export function shouldReloadForChunkError(error: unknown): boolean {
  if (typeof window === "undefined" || !isChunkLoadError(error)) return false;
  try {
    return Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) >= 60_000;
  } catch {
    return false;
  }
}

/** Notes the attempt and reloads the page. */
export function reloadForChunkError(): void {
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
}
