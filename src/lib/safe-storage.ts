import type { StateStorage } from "zustand/middleware";

/**
 * Strip heavy base64 image blobs ONLY from the ephemeral sessionStorage backup
 * if the browser throws QuotaExceededError (commonly 5 MB on mobile Android/iOS).
 * In-memory Zustand state and Supabase cloud sync remain 100% intact.
 */
export function compactPersistedPayload(rawValue: string): string | null {
  try {
    const parsed = JSON.parse(rawValue) as {
      state?: {
        transactions?: Array<Record<string, unknown>>;
        goals?: Array<Record<string, unknown>>;
        [k: string]: unknown;
      };
      version?: number;
    };
    if (!parsed || typeof parsed !== "object" || !parsed.state) return null;

    const nextState = { ...parsed.state };
    if (Array.isArray(nextState.transactions)) {
      nextState.transactions = nextState.transactions.map((t) => {
        if (typeof t["receipt"] === "string" && t["receipt"].length > 4096) {
          const { receipt: _drop, ...rest } = t;
          return rest;
        }
        return t;
      });
    }
    if (Array.isArray(nextState.goals)) {
      nextState.goals = nextState.goals.map((g) => {
        if (typeof g["image"] === "string" && g["image"].length > 4096) {
          const { image: _drop, ...rest } = g;
          return rest;
        }
        return g;
      });
    }
    return JSON.stringify({ ...parsed, state: nextState });
  } catch {
    return null;
  }
}

export function createSafeStorage(
  getBacking: () => Storage | undefined = () =>
    typeof window !== "undefined" ? window.sessionStorage : undefined,
): StateStorage {
  return {
    getItem: (name) => {
      try {
        return getBacking()?.getItem(name) ?? null;
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      const storage = getBacking();
      if (!storage) return;
      try {
        storage.setItem(name, value);
      } catch {
        // QuotaExceededError or private mode restriction: retry compacted without inline base64 blobs
        const compacted = compactPersistedPayload(value);
        if (compacted) {
          try {
            storage.setItem(name, compacted);
            return;
          } catch {
            // Fall through quietly; in-memory store & cloud sync still preserve user data
          }
        }
      }
    },
    removeItem: (name) => {
      try {
        getBacking()?.removeItem(name);
      } catch {
        /* ignore */
      }
    },
  };
}
