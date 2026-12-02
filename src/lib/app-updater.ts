export const RELOAD_GUARD_KEY = "figo_auto_reload_at";
export const ASSISTANT_DRAFT_KEY = "figo_assistant_draft_v1";
export const RELOAD_COOLDOWN_MS = 15_000;
export const VERSION_CHECK_INTERVAL_MS = 45_000;

export function hasNewBuildVersion(currentBuildId: string, remoteBuildId: unknown): boolean {
  if (!currentBuildId || currentBuildId === "dev") return false;
  if (typeof remoteBuildId !== "string") return false;
  const current = currentBuildId.trim();
  const remote = remoteBuildId.trim();
  if (!remote || remote === "dev") return false;
  return remote !== current;
}

const CHUNK_ERROR_RE =
  /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|chunkloaderror|loading css chunk|unable to preload css/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const text =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : String(error);
  return CHUNK_ERROR_RE.test(text);
}

export function canAttemptAutoReload(
  lastReloadMs: number | null,
  nowMs: number,
  cooldownMs = RELOAD_COOLDOWN_MS,
): boolean {
  if (lastReloadMs === null || !Number.isFinite(lastReloadMs) || lastReloadMs <= 0) return true;
  return nowMs - lastReloadMs >= cooldownMs;
}

export function shouldDeferAutoUpdate(state: {
  hasOpenDialog: boolean;
  hasFocusedEditable: boolean;
  hasInFlightRequest?: boolean;
}): boolean {
  return Boolean(state.hasOpenDialog || state.hasFocusedEditable || state.hasInFlightRequest);
}

export function readLastAutoReloadTime(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function markAutoReloadTime(nowMs = Date.now()): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(nowMs));
  } catch {
    /* ignore */
  }
}
