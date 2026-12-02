import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  clearPendingSync,
  hasPendingSync,
  markPendingSync,
  mergeSnapshotsSafe,
  migrateUserSnapshot,
  type FiGoSnapshot,
} from "./snapshot-migration";
import { useFiGo } from "./store";

type Snapshot = FiGoSnapshot;

function snapshot(): Snapshot {
  const s = useFiGo.getState();
  return {
    userName: s.userName,
    accounts: s.accounts,
    transactions: s.transactions,
    budgets: s.budgets,
    bills: s.bills,
    goals: s.goals,
    pinHash: s.pinHash,
    assistantSessions: s.assistantSessions,
    customCategories: s.customCategories,
    hiddenCategories: s.hiddenCategories,
  };
}

const time = (s: string) => new Date(s).getTime();

const SAVE_DEBOUNCE_MS = 300;
const CHECK_EVERY_MS = 4000;

let activeFlusher: (() => Promise<void>) | null = null;

/** Flush any pending local edits to cloud storage before an automatic app update reload. */
export async function flushCloudSync(): Promise<void> {
  if (!activeFlusher) return;
  try {
    await activeFlusher();
  } catch {
    /* ignore; pending flag stays set so next boot merges safely */
  }
}

export function useCloudSync(userId: string) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    let bc: BroadcastChannel | null = null;
    let realtimeCleanup: (() => void) | undefined;
    let lastName = "";
    let remoteStamp = ""; // updated_at của phiên bản cloud mà máy này đã tải/ghi gần nhất
    let applying = false; // đang áp dữ liệu từ cloud -> không ghi ngược lại
    let dirty = false; // có thay đổi trên máy chưa lưu thành công
    let timerPending = false; // đã hẹn lưu nhưng chưa đến giờ
    let saving = false; // đang lưu
    let savePromise: Promise<void> | null = null;
    let ticking = false; // đang kiểm tra bản mới

    const applyToStore = (saved: Partial<Snapshot>, fallbackName: string) => {
      const normalized = migrateUserSnapshot(saved, fallbackName);
      applying = true;
      useFiGo.setState(normalized);
      applying = false;
    };

    const notifySiblings = (stamp: string) => {
      try {
        bc?.postMessage({ type: "synced", updatedAt: stamp });
      } catch {
        /* ignore */
      }
    };

    const applyRemoteRow = (saved: Partial<Snapshot> | undefined, updatedAt: string) => {
      if (cancelled || !saved || !Array.isArray(saved.accounts)) return false;
      if (timerPending || saving || dirty) return false;
      if (remoteStamp && time(updatedAt) === time(remoteStamp)) return false;
      applyToStore(saved, useFiGo.getState().userName);
      remoteStamp = updatedAt;
      lastName = useFiGo.getState().userName;
      return true;
    };

    /** Tải bản đầy đủ từ cloud và áp vào màn hình. */
    const pull = async () => {
      const { data: row, error: e } = await supabase
        .from("user_data")
        .select("data, updated_at")
        .eq("user_id", userId)
        .maybeSingle();
      if (cancelled || e || !row) return;
      applyRemoteRow(row.data as Partial<Snapshot> | undefined, row.updated_at);
    };

    const runSave = async () => {
      if (savePromise) return savePromise;
      savePromise = (async () => {
        saving = true;
        try {
          // Trước khi ghi, kiểm tra xem thiết bị khác đã lưu bản mới hơn chưa.
          const { data: cur } = await supabase
            .from("user_data")
            .select("data, updated_at")
            .eq("user_id", userId)
            .maybeSingle();
          if (cancelled) return;
          if (cur && remoteStamp && time(cur.updated_at) !== time(remoteStamp)) {
            const remote = cur.data as Partial<Snapshot> | undefined;
            if (remote && Array.isArray(remote.accounts)) {
              const local = snapshot();
              applyToStore(mergeSnapshotsSafe(remote, local, local.userName), local.userName);
            }
          }
          const snap = snapshot();
          const stamp = new Date().toISOString();
          const { error: e } = await supabase
            .from("user_data")
            .upsert({ user_id: userId, data: snap as never, updated_at: stamp });
          if (e) {
            console.error("Sync failed", e.message);
            return; // dirty & pending sync flag stay true -> retried cleanly
          }
          remoteStamp = stamp;
          dirty = false;
          clearPendingSync();
          notifySiblings(stamp);
          if (snap.userName !== lastName) {
            lastName = snap.userName;
            await supabase
              .from("profiles")
              .update({ display_name: snap.userName })
              .eq("id", userId);
          }
        } finally {
          saving = false;
          savePromise = null;
        }
      })();
      return savePromise;
    };

    const flushNow = async () => {
      clearTimeout(timer);
      timerPending = false;
      if (dirty || savePromise) {
        await runSave();
      }
    };

    activeFlusher = flushNow;

    /** Kiểm tra nhanh hoặc đẩy thay đổi đang chờ. */
    const tick = async () => {
      if (cancelled || ticking || document.visibilityState !== "visible") return;
      if (timerPending || saving) return;
      ticking = true;
      try {
        if (dirty) {
          await runSave();
          return;
        }
        const { data, error: e } = await supabase
          .from("user_data")
          .select("updated_at")
          .eq("user_id", userId)
          .maybeSingle();
        if (cancelled || e || !data) return;
        if (remoteStamp && time(data.updated_at) === time(remoteStamp)) return;
        await pull();
      } finally {
        ticking = false;
      }
    };
    const kick = () => {
      void tick();
    };
    const flushOnHide = () => {
      if (cancelled) return;
      if (document.visibilityState === "hidden" && dirty) {
        clearTimeout(timer);
        timerPending = false;
        if (!saving) void runSave();
      } else if (document.visibilityState === "visible") {
        void tick();
      }
    };
    const flushOnPageHide = () => {
      if (cancelled || !dirty) return;
      markPendingSync(userId);
      clearTimeout(timer);
      timerPending = false;
      if (!saving) void runSave();
    };

    (async () => {
      // Khôi phục bản sao cục bộ trong tab (nếu có) trước khi đối chiếu cloud để không bao giờ mất thao tác vừa nhập.
      try {
        await useFiGo.persist.rehydrate();
      } catch {
        /* ignore */
      }

      const [{ data: row, error: e1 }, { data: profile }] = await Promise.all([
        supabase.from("user_data").select("data, updated_at").eq("user_id", userId).maybeSingle(),
        supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
      ]);
      if (cancelled) return;
      if (e1) {
        setError("Không tải được dữ liệu. Vui lòng thử lại.");
        return;
      }

      const displayName = profile?.display_name ?? "";
      const saved = row?.data as Partial<Snapshot> | undefined;
      const hadPending = hasPendingSync(userId);
      const localSnap = snapshot();

      if (row && saved && Array.isArray(saved.accounts)) {
        if (hadPending) {
          // Trước khi reload/cập nhật có thay đổi chưa kịp đẩy lên server -> gộp an toàn và lưu lại ngay.
          applyToStore(mergeSnapshotsSafe(saved, localSnap, displayName), displayName);
          remoteStamp = row.updated_at;
          dirty = true;
          await runSave();
        } else {
          applyToStore(saved, displayName);
          remoteStamp = row.updated_at;
        }
      } else {
        // Tài khoản mới: bắt đầu từ 0 đ (hoặc giữ thao tác vừa nhập nếu có pending), người dùng tự nhập dữ liệu thật.
        if (hadPending && (localSnap.accounts.length > 0 || localSnap.transactions.length > 0)) {
          applyToStore(localSnap, displayName);
        } else {
          useFiGo.setState({ userName: displayName });
        }
        const stamp = new Date().toISOString();
        await supabase
          .from("user_data")
          .upsert({ user_id: userId, data: snapshot() as never, updated_at: stamp });
        remoteStamp = stamp;
        clearPendingSync();
      }
      lastName = useFiGo.getState().userName;
      useFiGo.getState().setHydrated();
      setReady(true);

      unsub = useFiGo.subscribe(() => {
        if (applying) return;
        dirty = true;
        markPendingSync(userId);
        timerPending = true;
        clearTimeout(timer);
        timer = setTimeout(() => {
          timerPending = false;
          void runSave();
        }, SAVE_DEBOUNCE_MS);
      });

      // Đồng bộ tức thì giữa các tab cùng trình duyệt
      if (typeof BroadcastChannel !== "undefined") {
        try {
          bc = new BroadcastChannel(`figo-sync-${userId}`);
          bc.onmessage = () => {
            void pull();
          };
        } catch {
          bc = null;
        }
      }

      // Đồng bộ thời gian thực giữa các thiết bị (MacBook <-> iPad <-> iPhone) qua Supabase Realtime
      const clientWithRt = supabase as unknown as {
        channel?: (name: string) => {
          on: (
            event: string,
            filter: Record<string, string>,
            cb: (payload: { new?: { data?: Partial<Snapshot>; updated_at?: string } }) => void,
          ) => { subscribe: () => unknown };
        };
        removeChannel?: (ch: unknown) => void;
      };
      if (typeof clientWithRt.channel === "function") {
        try {
          const channel = clientWithRt
            .channel(`figo-user-data-${userId}`)
            .on(
              "postgres_changes",
              {
                event: "*",
                schema: "public",
                table: "user_data",
                filter: `user_id=eq.${userId}`,
              },
              (payload) => {
                const next = payload.new;
                if (next?.data && next.updated_at) {
                  const applied = applyRemoteRow(next.data, next.updated_at);
                  if (!applied && !dirty && !saving) void pull();
                } else {
                  void pull();
                }
              },
            )
            .subscribe();
          realtimeCleanup = () => {
            try {
              clientWithRt.removeChannel?.(channel);
            } catch {
              /* ignore */
            }
          };
        } catch {
          /* ignore if realtime unavailable */
        }
      }

      document.addEventListener("visibilitychange", flushOnHide);
      window.addEventListener("pagehide", flushOnPageHide);
      window.addEventListener("pageshow", kick);
      window.addEventListener("focus", kick);
      window.addEventListener("online", kick);
      poll = setInterval(kick, CHECK_EVERY_MS);
    })();

    return () => {
      cancelled = true;
      if (activeFlusher === flushNow) activeFlusher = null;
      unsub?.();
      bc?.close();
      realtimeCleanup?.();
      clearTimeout(timer);
      if (poll) clearInterval(poll);
      document.removeEventListener("visibilitychange", flushOnHide);
      window.removeEventListener("pagehide", flushOnPageHide);
      window.removeEventListener("pageshow", kick);
      window.removeEventListener("focus", kick);
      window.removeEventListener("online", kick);
    };
  }, [userId]);

  return { ready, error };
}
