import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  VERSION_CHECK_INTERVAL_MS,
  hasNewBuildVersion,
  shouldDeferAutoUpdate,
} from "@/lib/app-updater";
import { performSafeSeamlessReload } from "@/lib/seamless-reload";
import { useUI } from "@/lib/ui-store";

const CURRENT_BUILD_ID = typeof __APP_BUILD_ID__ !== "undefined" ? __APP_BUILD_ID__ : "dev";

function isAnyDialogOrInputActive(): boolean {
  if (typeof document === "undefined") return false;
  const txSheetOpen = useUI.getState().txSheetOpen;
  const hasOpenDialog = Boolean(
    txSheetOpen ||
    document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"]'),
  );
  const el = document.activeElement;
  const hasFocusedEditable = Boolean(
    el &&
    (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      el.tagName === "SELECT" ||
      (el as HTMLElement).isContentEditable),
  );
  return shouldDeferAutoUpdate({ hasOpenDialog, hasFocusedEditable });
}

async function fetchLatestBuildId(): Promise<string | null> {
  try {
    const res = await fetch(`/api/version?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = (await res.json()) as { buildId?: unknown };
      if (typeof data.buildId === "string" && data.buildId) return data.buildId;
    }
  } catch {
    /* fall back to static manifest */
  }
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = (await res.json()) as { buildId?: unknown };
      if (typeof data.buildId === "string" && data.buildId) return data.buildId;
    }
  } catch {
    /* ignore transient network errors */
  }
  return null;
}

/**
 * Tự động phát hiện khi web có bản deploy mới trên GitHub/Vercel hoặc khi chunk cũ hết hạn:
 * - Bảo toàn dữ liệu đang nhập (chờ người dùng đóng hộp thoại/gõ xong và flush cloud sync).
 * - Tự động cập nhật mượt mà, không bắt người dùng bấm F5/reset thủ công.
 */
export function AppUpdateWatcher() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const pendingRef = useRef(false);
  const applyingRef = useRef(false);
  const notifiedDeferRef = useRef(false);
  const checkInFlightRef = useRef(false);

  const tryApplyUpdate = async () => {
    if (!pendingRef.current || applyingRef.current) return;
    if (isAnyDialogOrInputActive()) {
      if (!notifiedDeferRef.current) {
        notifiedDeferRef.current = true;
        toast.info("Đã có bản cập nhật mới — FiGo sẽ tự làm mới ngay khi bạn thao tác xong.", {
          duration: 3500,
        });
      }
      return;
    }
    applyingRef.current = true;
    const ok = await performSafeSeamlessReload("update");
    if (!ok) applyingRef.current = false;
  };

  useEffect(() => {
    const onPreloadError = (event: Event) => {
      event.preventDefault();
      void performSafeSeamlessReload("chunk");
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);

  useEffect(() => {
    if (CURRENT_BUILD_ID === "dev") return;

    const checkVersion = async () => {
      if (checkInFlightRef.current || pendingRef.current) return;
      if (document.visibilityState !== "visible") return;
      checkInFlightRef.current = true;
      try {
        const remoteId = await fetchLatestBuildId();
        if (hasNewBuildVersion(CURRENT_BUILD_ID, remoteId)) {
          pendingRef.current = true;
          void tryApplyUpdate();
        }
      } finally {
        checkInFlightRef.current = false;
      }
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        if (pendingRef.current) void tryApplyUpdate();
        else void checkVersion();
      }
    };

    const onIdleOpportunity = () => {
      if (!pendingRef.current) return;
      window.setTimeout(() => {
        void tryApplyUpdate();
      }, 900);
    };

    const unsubUi = useUI.subscribe((s, prev) => {
      if (prev.txSheetOpen && !s.txSheetOpen && pendingRef.current) {
        window.setTimeout(() => {
          void tryApplyUpdate();
        }, 650);
      }
    });

    const interval = window.setInterval(() => {
      if (pendingRef.current) void tryApplyUpdate();
      else void checkVersion();
    }, VERSION_CHECK_INTERVAL_MS);

    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);
    window.addEventListener("online", onFocusOrVisible);
    window.addEventListener("focusout", onIdleOpportunity);

    return () => {
      unsubUi();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("focus", onFocusOrVisible);
      window.removeEventListener("online", onFocusOrVisible);
      window.removeEventListener("focusout", onIdleOpportunity);
    };
  }, []);

  useEffect(() => {
    if (pendingRef.current) {
      void tryApplyUpdate();
    }
  }, [pathname]);

  return null;
}
