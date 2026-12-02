import type {
  Account,
  Bill,
  Budget,
  ChatMsg,
  ChatSession,
  ChatSource,
  CustomCategory,
  Goal,
  Transaction,
} from "./types";

export const CURRENT_SNAPSHOT_VERSION = 2;
const PENDING_SYNC_KEY = "figo_pending_sync_v1";

export interface FiGoSnapshot {
  userName: string;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: Bill[];
  goals: Goal[];
  pinHash: string | null;
  assistantSessions: ChatSession[];
  customCategories: CustomCategory[];
  hiddenCategories: string[];
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function nonNegInt(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.round(n));
}

function finiteInt(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(n);
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function optStr(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function sanitizeAccount(raw: unknown): Account | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r["id"]).trim();
  const name = str(r["name"]).trim();
  if (!id || !name) return null;
  const t = str(r["type"]);
  const type: Account["type"] =
    t === "cash" || t === "bank" || t === "savings" || t === "ewallet" ? t : "bank";
  const bankBin = optStr(r["bankBin"]);
  const accountNumber = optStr(r["accountNumber"]);
  const holder = optStr(r["holder"]);
  return {
    id,
    name,
    type,
    initialBalance: finiteInt(r["initialBalance"], 0),
    color: str(r["color"], "1") || "1",
    ...(bankBin !== undefined ? { bankBin } : {}),
    ...(accountNumber !== undefined ? { accountNumber } : {}),
    ...(holder !== undefined ? { holder } : {}),
  };
}

function sanitizeTransaction(raw: unknown): Transaction | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r["id"]).trim();
  const accountId = str(r["accountId"]).trim();
  if (!id || !accountId) return null;
  const t = str(r["type"]);
  const type: Transaction["type"] =
    t === "income" || t === "expense" || t === "transfer" ? t : "expense";
  const date = str(r["date"]) || new Date().toISOString();
  const createdAt = str(r["createdAt"]) || date;
  const toAccountId = optStr(r["toAccountId"]);
  const note = typeof r["note"] === "string" && r["note"].length > 0 ? r["note"] : undefined;
  const receipt = optStr(r["receipt"]);
  const goalId = optStr(r["goalId"]);
  const billKey = optStr(r["billKey"]);
  return {
    id,
    type,
    amount: Math.max(1, nonNegInt(r["amount"], 0)) || 0,
    categoryId: str(r["categoryId"], type === "transfer" ? "transfer" : "khac_chi") || "khac_chi",
    accountId,
    ...(toAccountId !== undefined ? { toAccountId } : {}),
    date,
    ...(note !== undefined ? { note } : {}),
    ...(receipt !== undefined ? { receipt } : {}),
    ...(goalId !== undefined ? { goalId } : {}),
    ...(billKey !== undefined ? { billKey } : {}),
    createdAt,
  };
}

function sanitizeBudget(raw: unknown): Budget | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r["id"]).trim();
  const categoryId = str(r["categoryId"]).trim();
  const month = str(r["month"]).trim();
  if (!id || !categoryId || !month) return null;
  return {
    id,
    categoryId,
    limit: nonNegInt(r["limit"], 0),
    month,
  };
}

function sanitizeBill(raw: unknown): Bill | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r["id"]).trim();
  const name = str(r["name"]).trim();
  const accountId = str(r["accountId"]).trim();
  if (!id || !name) return null;
  const paidMonths = Array.isArray(r["paidMonths"])
    ? r["paidMonths"].filter((m): m is string => typeof m === "string" && m.length > 0)
    : [];
  const dueRaw = finiteInt(r["dueDay"], 1);
  const startMonth = optStr(r["startMonth"]);
  const trashedAt = optStr(r["trashedAt"]);
  const icon = optStr(r["icon"]);
  return {
    id,
    name,
    amount: nonNegInt(r["amount"], 0),
    categoryId: str(r["categoryId"], "dien_nuoc") || "dien_nuoc",
    accountId: accountId || "figo_wallet",
    dueDay: Math.min(31, Math.max(1, dueRaw)),
    reminder: typeof r["reminder"] === "boolean" ? r["reminder"] : true,
    paidMonths: [...new Set(paidMonths)],
    ...(startMonth !== undefined ? { startMonth } : {}),
    ...(trashedAt !== undefined ? { trashedAt } : {}),
    ...(icon !== undefined ? { icon } : {}),
  };
}

function sanitizeGoal(raw: unknown): Goal | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r["id"]).trim();
  const name = str(r["name"]).trim();
  if (!id || !name) return null;
  const createdAt = str(r["createdAt"]) || new Date().toISOString();
  const image = optStr(r["image"]);
  const accountId = optStr(r["accountId"]);
  return {
    id,
    name,
    target: Math.max(1, nonNegInt(r["target"], 1)),
    saved: nonNegInt(r["saved"], 0),
    deadline: str(r["deadline"]) || createdAt,
    emoji: str(r["emoji"], ""),
    ...(image !== undefined ? { image } : {}),
    ...(accountId !== undefined ? { accountId } : {}),
    createdAt,
  };
}

function sanitizeSources(raw: unknown): ChatSource[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: ChatSource[] = [];
  for (const item of raw) {
    const r = asRecord(item);
    if (!r) continue;
    const uri = str(r["uri"]).trim();
    const title = str(r["title"]).trim();
    if (!uri || !/^https?:\/\//i.test(uri)) continue;
    out.push({ title: title || uri, uri });
    if (out.length >= 6) break;
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeSession(raw: unknown): ChatSession | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r["id"]).trim();
  if (!id) return null;
  const messages: ChatMsg[] = Array.isArray(r["messages"])
    ? r["messages"]
        .map((m): ChatMsg | null => {
          const mr = asRecord(m);
          if (!mr) return null;
          const role = mr["role"] === "assistant" ? "assistant" : "user";
          const content = str(mr["content"]);
          if (!content) return null;
          const sources = sanitizeSources(mr["sources"]);
          return {
            role,
            content,
            ...(sources !== undefined ? { sources } : {}),
          };
        })
        .filter((m): m is ChatMsg => m !== null)
    : [];
  const createdAt = str(r["createdAt"]) || new Date().toISOString();
  const updatedAt = str(r["updatedAt"]) || createdAt;
  return {
    id,
    title: str(r["title"], "Cuộc trò chuyện") || "Cuộc trò chuyện",
    createdAt,
    updatedAt,
    messages,
  };
}

function sanitizeCustomCategory(raw: unknown): CustomCategory | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r["id"]).trim();
  const name = str(r["name"]).trim();
  if (!id || !name) return null;
  const t = str(r["type"]);
  const type: CustomCategory["type"] =
    t === "income" || t === "expense" || t === "transfer" ? t : "expense";
  return {
    id,
    name,
    type,
    icon: str(r["icon"], "tag"),
    hue: finiteInt(r["hue"], 0),
  };
}

function mapList<T>(raw: unknown, fn: (item: unknown) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw) {
    const clean = fn(item);
    if (clean) out.push(clean);
  }
  return out;
}

/**
 * Safely migrate & normalize any stored FiGo snapshot from older builds/schemas
 * without dropping existing accounts, transactions, budgets, bills, goals, or chat history.
 */
export function migrateUserSnapshot(raw: unknown, fallbackName = "bạn"): FiGoSnapshot {
  const rec = asRecord(raw) ?? {};
  const userName = str(rec["userName"]).trim() || fallbackName || "bạn";
  const pinHash = typeof rec["pinHash"] === "string" && rec["pinHash"] ? rec["pinHash"] : null;
  const hiddenCategories = Array.isArray(rec["hiddenCategories"])
    ? [
        ...new Set(
          rec["hiddenCategories"].filter((c): c is string => typeof c === "string" && c.length > 0),
        ),
      ]
    : [];

  return {
    userName,
    accounts: mapList(rec["accounts"], sanitizeAccount),
    transactions: mapList(rec["transactions"], sanitizeTransaction).sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
    budgets: mapList(rec["budgets"], sanitizeBudget),
    bills: mapList(rec["bills"], sanitizeBill),
    goals: mapList(rec["goals"], sanitizeGoal),
    pinHash,
    assistantSessions: mapList(rec["assistantSessions"], sanitizeSession)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 30),
    customCategories: mapList(rec["customCategories"], sanitizeCustomCategory),
    hiddenCategories,
  };
}

function mergeByIdLocalWins<T extends { id: string }>(remote: T[], local: T[]): T[] {
  const map = new Map<string, T>();
  for (const r of remote) map.set(r.id, r);
  for (const l of local) map.set(l.id, l);
  return [...map.values()];
}

/**
 * Merge a remote cloud snapshot with a local snapshot that still had pending/unflushed edits.
 * Local mutations take precedence on matching IDs while remote-only records are preserved.
 */
export function mergeSnapshotsSafe(
  remoteRaw: unknown,
  localRaw: unknown,
  fallbackName = "bạn",
): FiGoSnapshot {
  const remote = migrateUserSnapshot(remoteRaw, fallbackName);
  const local = migrateUserSnapshot(localRaw, remote.userName);

  const sessionMap = new Map<string, ChatSession>();
  for (const s of [...remote.assistantSessions, ...local.assistantSessions]) {
    const prev = sessionMap.get(s.id);
    if (!prev || s.updatedAt >= prev.updatedAt) sessionMap.set(s.id, s);
  }

  return {
    userName: local.userName !== "bạn" ? local.userName : remote.userName,
    accounts: mergeByIdLocalWins(remote.accounts, local.accounts),
    transactions: mergeByIdLocalWins(remote.transactions, local.transactions).sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
    budgets: mergeByIdLocalWins(remote.budgets, local.budgets),
    bills: mergeByIdLocalWins(remote.bills, local.bills),
    goals: mergeByIdLocalWins(remote.goals, local.goals),
    pinHash: local.pinHash ?? remote.pinHash,
    assistantSessions: [...sessionMap.values()]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 30),
    customCategories: mergeByIdLocalWins(remote.customCategories, local.customCategories),
    hiddenCategories: [...new Set([...remote.hiddenCategories, ...local.hiddenCategories])],
  };
}

export function markPendingSync(userId?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      PENDING_SYNC_KEY,
      JSON.stringify({ userId: userId ?? "", ts: Date.now() }),
    );
  } catch {
    /* ignore */
  }
}

export function clearPendingSync(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_SYNC_KEY);
  } catch {
    /* ignore */
  }
}

export function hasPendingSync(userId?: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.sessionStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return false;
    if (!userId) return true;
    try {
      const parsed = JSON.parse(raw) as { userId?: unknown };
      return parsed.userId === userId || parsed.userId === "";
    } catch {
      return true;
    }
  } catch {
    return false;
  }
}
