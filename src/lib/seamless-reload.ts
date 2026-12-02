import { toast } from "sonner";
import {
  ASSISTANT_DRAFT_KEY,
  canAttemptAutoReload,
  markAutoReloadTime,
  readLastAutoReloadTime,
} from "./app-updater";
import { flushCloudSync } from "./cloud-sync";
import { clearPendingSync } from "./snapshot-migration";

const ACTIVITY_KEY = "figo_last_active";

function refreshActivityStamp(): void {
  try {
    if (window.sessionStorage.getItem(ACTIVITY_KEY)) {
      window.sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()));
    }
  } catch {
    /* ignore */
  }
}

export async function performSafeSeamlessReload(reason: "update" | "chunk"): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const now = Date.now();
  if (!canAttemptAutoReload(readLastAutoReloadTime(), now)) return false;

  markAutoReloadTime(now);
  refreshActivityStamp();
  await flushCloudSync();

  toast.info(
    reason === "chunk"
      ? "Đang đồng bộ phiên bản mới nhất…"
      : "FiGo vừa cập nhật phiên bản mới, đang làm mới mượt mà…",
    { duration: 2200 },
  );

  window.setTimeout(() => {
    window.location.reload();
  }, 450);
  return true;
}

export function clearSessionUserArtifacts(): void {
  clearPendingSync();
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ASSISTANT_DRAFT_KEY);
  } catch {
    /* ignore */
  }
}
