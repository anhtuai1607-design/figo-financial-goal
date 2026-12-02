import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { createSafeStorage } from "./safe-storage";
import { CURRENT_SNAPSHOT_VERSION, migrateUserSnapshot } from "./snapshot-migration";
import type {
  Account,
  Bill,
  Budget,
  ChatSession,
  CustomCategory,
  Goal,
  Transaction,
} from "./types";
import { applyCustomCategories } from "./categories";
import { uid, toVnd } from "./format";
import { accountBalance } from "./finance";

interface FiGoState {
  hydrated: boolean;
  userName: string;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: Bill[];
  goals: Goal[];
  pinHash: string | null;
  assistantSessions: ChatSession[];
  setAssistantSessions: (list: ChatSession[]) => void;
  customCategories: CustomCategory[];
  setCustomCats: (list: CustomCategory[]) => void;

  setPin: (hash: string | null) => void;
  ensureWallet: () => string;
  payBill: (id: string, month: string, accountId: string) => void;
  setHydrated: () => void;
  setUserName: (n: string) => void;

  addAccount: (a: Omit<Account, "id">) => void;
  updateAccount: (id: string, a: Partial<Account>) => void;
  removeAccount: (id: string) => void;

  addTransaction: (t: Omit<Transaction, "id" | "createdAt">) => Transaction;
  updateTransaction: (id: string, t: Partial<Transaction>) => void;
  removeTransaction: (id: string) => void;

  upsertBudget: (b: Omit<Budget, "id"> & { id?: string }) => void;
  removeBudget: (id: string) => void;

  addBill: (b: Omit<Bill, "id" | "paidMonths">) => void;
  updateBill: (id: string, b: Partial<Bill>) => void;
  trashBill: (id: string) => void;
  restoreBill: (id: string) => void;
  emptyBillTrash: (ids: string[]) => void;
  removeBill: (id: string) => void;
  toggleBillPaid: (id: string, month: string, createTx: boolean) => boolean;

  addGoal: (g: Omit<Goal, "id" | "createdAt" | "saved">) => void;
  updateGoal: (id: string, g: Partial<Goal>) => void;
  removeGoal: (id: string) => void;
  depositGoal: (id: string, amount: number, accountId: string) => string | null;
  hiddenCategories: string[];
  setHiddenCats: (ids: string[]) => void;

  resetAll: () => void;
}

export const WALLET_ID = "figo_wallet";

const empty = {
  accounts: [],
  transactions: [],
  budgets: [],
  bills: [],
  goals: [],
  assistantSessions: [],
  customCategories: [],
  hiddenCategories: [],
};

export const useFiGo = create<FiGoState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      userName: "bạn",
      // Start empty: random IDs at module load crash the server. Data loads after sign-in.
      accounts: [],
      transactions: [],
      budgets: [],
      bills: [],
      goals: [],
      assistantSessions: [],
      setAssistantSessions: (list) => set({ assistantSessions: list.slice(0, 30) }),
      customCategories: [],
      setCustomCats: (list) => set({ customCategories: list }),
      hiddenCategories: [],
      setHiddenCats: (ids) => set({ hiddenCategories: ids }),
      pinHash: null,

      setPin: (pinHash) => set({ pinHash }),
      ensureWallet: () => {
        if (!get().accounts.some((a) => a.id === WALLET_ID))
          set((s) => ({
            accounts: [
              { id: WALLET_ID, name: "Ví FiGo", type: "ewallet", initialBalance: 0, color: "2" },
              ...s.accounts,
            ],
          }));
        return WALLET_ID;
      },
      payBill: (id, month, accountId) => {
        const bill = get().bills.find((b) => b.id === id);
        if (!bill || bill.paidMonths.includes(month)) return;
        set((s) => ({
          bills: s.bills.map((x) =>
            x.id === id ? { ...x, paidMonths: [...x.paidMonths, month] } : x,
          ),
        }));
        get().addTransaction({
          type: "expense",
          amount: bill.amount,
          categoryId: bill.categoryId,
          accountId,
          date: new Date().toISOString(),
          note: `Thanh toán hoá đơn: ${bill.name}`,
        });
      },
      setHydrated: () => set({ hydrated: true }),
      setUserName: (userName) => set({ userName }),

      addAccount: (a) => set((s) => ({ accounts: [...s.accounts, { ...a, id: uid() }] })),
      updateAccount: (id, a) =>
        set((s) => ({ accounts: s.accounts.map((x) => (x.id === id ? { ...x, ...a } : x)) })),
      removeAccount: (id) =>
        set((s) => ({
          accounts: s.accounts.filter((x) => x.id !== id),
          transactions: s.transactions.filter((t) => t.accountId !== id && t.toAccountId !== id),
        })),

      addTransaction: (t) => {
        const tx: Transaction = {
          ...t,
          amount: toVnd(t.amount),
          id: uid(),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({
          transactions: [tx, ...s.transactions].sort((a, b) => b.date.localeCompare(a.date)),
        }));
        return tx;
      },
      updateTransaction: (id, t) =>
        set((s) => ({
          transactions: s.transactions
            .map((x) => (x.id === id ? { ...x, ...t, amount: toVnd(t.amount ?? x.amount) } : x))
            .sort((a, b) => b.date.localeCompare(a.date)),
        })),
      removeTransaction: (id) =>
        set((s) => {
          const tx = s.transactions.find((x) => x.id === id);
          const [billId, billMonth] = tx?.billKey?.split(":") ?? [];
          return {
            transactions: s.transactions.filter((x) => x.id !== id),
            // Xoá khoản chi của hoá đơn thì hoá đơn kỳ đó cũng trở lại "chưa trả".
            bills: billId
              ? s.bills.map((b) =>
                  b.id === billId
                    ? { ...b, paidMonths: b.paidMonths.filter((m) => m !== billMonth) }
                    : b,
                )
              : s.bills,
            // Xoá khoản nạp quỹ thì trừ lại số tiền đã tích luỹ trong mục tiêu để hai bên luôn khớp nhau.
            goals: tx?.goalId
              ? s.goals.map((g) =>
                  g.id === tx.goalId ? { ...g, saved: Math.max(0, toVnd(g.saved - tx.amount)) } : g,
                )
              : s.goals,
          };
        }),

      upsertBudget: (b) =>
        set((s) => {
          const existing = s.budgets.find(
            (x) => x.id === b.id || (x.categoryId === b.categoryId && x.month === b.month),
          );
          if (existing)
            return {
              budgets: s.budgets.map((x) =>
                x.id === existing.id ? { ...x, ...b, id: existing.id } : x,
              ),
            };
          return { budgets: [...s.budgets, { ...b, id: uid() }] };
        }),
      removeBudget: (id) => set((s) => ({ budgets: s.budgets.filter((x) => x.id !== id) })),

      addBill: (b) => set((s) => ({ bills: [...s.bills, { ...b, id: uid(), paidMonths: [] }] })),
      updateBill: (id, b) =>
        set((s) => ({ bills: s.bills.map((x) => (x.id === id ? { ...x, ...b } : x)) })),
      trashBill: (id) =>
        set((s) => ({
          bills: s.bills.map((x) =>
            x.id === id ? { ...x, trashedAt: new Date().toISOString() } : x,
          ),
        })),
      restoreBill: (id) =>
        set((s) => ({
          bills: s.bills.map((x) => {
            if (x.id !== id) return x;
            const { trashedAt: _removed, ...rest } = x;
            return rest;
          }),
        })),
      emptyBillTrash: (ids) =>
        set((s) => {
          const drop = new Set(ids);
          return { bills: s.bills.filter((x) => !drop.has(x.id)) };
        }),
      removeBill: (id) => set((s) => ({ bills: s.bills.filter((x) => x.id !== id) })),
      toggleBillPaid: (id, month, createTx) => {
        const bill = get().bills.find((b) => b.id === id);
        if (!bill) return false;
        const paid = bill.paidMonths.includes(month);
        if (paid) {
          // Bỏ đánh dấu: hoàn lại khoản chi đã ghi cho kỳ này.
          const key = `${id}:${month}`;
          const note = `Thanh toán hoá đơn: ${bill.name}`;
          set((s) => {
            let list = s.transactions.filter((t) => t.billKey !== key);
            if (list.length === s.transactions.length) {
              // Giao dịch cũ (tạo trước khi có mã liên kết): gỡ khoản khớp gần nhất.
              const last = [...s.transactions]
                .reverse()
                .find(
                  (t) =>
                    t.note === note && t.accountId === bill.accountId && t.amount === bill.amount,
                );
              if (last) list = s.transactions.filter((t) => t.id !== last.id);
            }
            return {
              transactions: list,
              bills: s.bills.map((x) =>
                x.id === id ? { ...x, paidMonths: x.paidMonths.filter((m) => m !== month) } : x,
              ),
            };
          });
          return false;
        }
        set((s) => ({
          bills: s.bills.map((x) =>
            x.id === id ? { ...x, paidMonths: [...x.paidMonths, month] } : x,
          ),
        }));
        if (createTx) {
          get().addTransaction({
            type: "expense",
            amount: bill.amount,
            categoryId: bill.categoryId,
            accountId: bill.accountId,
            date: new Date().toISOString(),
            note: `Thanh toán hoá đơn: ${bill.name}`,
            billKey: `${id}:${month}`,
          });
        }
        return true;
      },

      addGoal: (g) =>
        set((s) => ({
          goals: [...s.goals, { ...g, saved: 0, id: uid(), createdAt: new Date().toISOString() }],
        })),
      updateGoal: (id, g) =>
        set((s) => ({ goals: s.goals.map((x) => (x.id === id ? { ...x, ...g } : x)) })),
      removeGoal: (id) => set((s) => ({ goals: s.goals.filter((x) => x.id !== id) })),
      depositGoal: (id, amount, accountId) => {
        const goal = get().goals.find((g) => g.id === id);
        if (!goal) return "Không tìm thấy mục tiêu.";
        const acc = get().accounts.find((a) => a.id === accountId);
        if (!acc) return "Vui lòng chọn tài khoản để nạp tiền.";
        const remaining = Math.max(0, goal.target - goal.saved);
        if (amount > remaining)
          return remaining === 0
            ? "Mục tiêu này đã đủ tiền."
            : `Mục tiêu chỉ còn cần ${remaining.toLocaleString("vi-VN")} đ.`;
        const balance = accountBalance(acc, get().transactions);
        if (amount > balance)
          return `Số dư ${acc.name} không đủ (còn ${balance.toLocaleString("vi-VN")} đ).`;
        set((s) => ({
          goals: s.goals.map((x) => (x.id === id ? { ...x, saved: toVnd(x.saved + amount) } : x)),
        }));
        get().addTransaction({
          type: "expense",
          amount,
          categoryId: "tiet_kiem",
          accountId,
          date: new Date().toISOString(),
          note: `Nạp quỹ: ${goal.name}`,
          goalId: id,
        });
        return null;
      },

      resetAll: () => set({ ...empty, pinHash: null }),
    }),
    {
      name: "figo-v1",
      version: CURRENT_SNAPSHOT_VERSION,
      storage: createJSONStorage(() => createSafeStorage()),
      skipHydration: true,
      migrate: (persisted) => migrateUserSnapshot(persisted),
      partialize: (s) => ({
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
      }),
    },
  ),
);

// Giữ danh sách danh mục tự tạo luôn khớp với kho dữ liệu (kể cả khi dữ liệu mới tải từ cloud về).
let lastCustom: unknown;
let lastHidden: unknown;
useFiGo.subscribe((s) => {
  if (s.customCategories !== lastCustom || s.hiddenCategories !== lastHidden) {
    lastCustom = s.customCategories;
    lastHidden = s.hiddenCategories;
    applyCustomCategories(s.customCategories, s.hiddenCategories);
  }
});
