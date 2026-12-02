import {
  differenceInCalendarDays,
  endOfMonth,
  getDaysInMonth,
  parseISO,
  startOfDay,
} from "date-fns";
import { getCategory } from "./categories";
import {
  accountBalance,
  activeBudgets,
  budgetProgress,
  categoryBreakdown,
  goalStats,
  inMonth,
  monthTotals,
  totalBalance,
} from "./finance";
import { formatDate, formatVnd, monthKey } from "./format";
import type { Account, Bill, Budget, Goal, Transaction } from "./types";

const DEPRECATED_GEMINI_MODELS = new Set([
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-pro",
  "gemini-2.0-flash",
  "gemini-2.0-pro",
  "gemini-2.0-flash-thinking",
]);

const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";

export function sanitizeGeminiModel(raw?: string): string {
  const candidate = raw?.trim();
  if (!candidate) return DEFAULT_GEMINI_MODEL;
  const bare = candidate.replace(/^models\//i, "");
  if (DEPRECATED_GEMINI_MODELS.has(bare.toLowerCase())) {
    return DEFAULT_GEMINI_MODEL;
  }
  return bare;
}

export interface AssistantContextInput {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: Bill[];
  goals: Goal[];
  now?: Date;
}

export function buildAssistantContext({
  accounts,
  transactions,
  budgets,
  bills,
  goals,
  now = new Date(),
}: AssistantContextInput): string {
  const todayIso = now.toISOString();
  const todayStr = formatDate(todayIso);
  const nowKey = monthKey(now);

  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevKey = monthKey(prevDate);

  const totalDays = getDaysInMonth(now);
  const elapsedDays = Math.max(1, now.getDate());
  const remainingDays = Math.max(1, differenceInCalendarDays(endOfMonth(now), startOfDay(now)) + 1);

  const balance = totalBalance(accounts, transactions);
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));

  const curTotals = monthTotals(transactions, nowKey);
  const prevTotals = monthTotals(transactions, prevKey);

  const curBreakdown = categoryBreakdown(transactions, nowKey);
  const prevBreakdown = categoryBreakdown(transactions, prevKey);

  const saveRate =
    curTotals.income > 0 ? Math.round((curTotals.net / curTotals.income) * 1000) / 10 : null;

  const avgDailyExpense = Math.round(curTotals.expense / elapsedDays);
  const projectedExpense = Math.round(avgDailyExpense * totalDays);

  const momDiff = curTotals.expense - prevTotals.expense;
  const momPct =
    prevTotals.expense > 0 ? Math.round((momDiff / prevTotals.expense) * 1000) / 10 : null;

  // Today's exact transactions
  const todayStart = startOfDay(now).getTime();
  const todayTxs = inMonth(transactions, nowKey).filter((t) => {
    try {
      return startOfDay(parseISO(t.date)).getTime() === todayStart;
    } catch {
      return false;
    }
  });
  const todayExpense = todayTxs
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);
  const todayIncome = todayTxs
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  // Emergency fund runway estimate
  const monthlyBurnBasis = curTotals.expense > 0 ? projectedExpense : prevTotals.expense;
  const runwayMonths =
    monthlyBurnBasis > 0 ? Math.round((balance / monthlyBurnBasis) * 10) / 10 : null;

  const accountSummary =
    accounts.length > 0
      ? accounts
          .map((a) => `${a.name} (${a.type}): ${formatVnd(accountBalance(a, transactions))}`)
          .join("; ")
      : "chưa có tài khoản";

  const curCatSummary =
    curBreakdown.length > 0
      ? curBreakdown.map((c) => `${c.name}: ${formatVnd(c.amount)} (${c.pct}%)`).join("; ")
      : "chưa có chi tiêu";

  const prevCatSummary =
    prevBreakdown.length > 0
      ? prevBreakdown
          .slice(0, 5)
          .map((c) => `${c.name}: ${formatVnd(c.amount)} (${c.pct}%)`)
          .join("; ")
      : "chưa có chi tiêu";

  const budgetSummary =
    activeBudgets(budgets, nowKey)
      .map((b) => {
        const p = budgetProgress(b, transactions, nowKey);
        const label = b.categoryId === "all" ? "Toàn bộ ví" : getCategory(b.categoryId).name;
        const dailyAllow = p.remaining > 0 ? Math.round(p.remaining / remainingDays) : 0;
        return `${label}: đã dùng ${formatVnd(p.spent)}/${formatVnd(b.limit)} (${p.pct}%, ${
          p.remaining >= 0
            ? `còn ${formatVnd(p.remaining)} ~ ${formatVnd(dailyAllow)}/ngày`
            : `vượt ${formatVnd(-p.remaining)}`
        })`;
      })
      .join("; ") || "chưa đặt hạn mức";

  const activeBills = bills.filter((b) => !b.trashedAt);
  const unpaidBills = activeBills.filter((b) => !b.paidMonths.includes(nowKey));
  const unpaidBillsTotal = unpaidBills.reduce((sum, b) => sum + b.amount, 0);
  const billSummary =
    activeBills.length > 0
      ? activeBills
          .map(
            (b) =>
              `${b.name} ${formatVnd(b.amount)} (ngày ${b.dueDay}, ${b.paidMonths.includes(nowKey) ? "đã trả" : "chưa trả"})`,
          )
          .join("; ") + ` | Tổng hoá đơn chưa trả tháng này: ${formatVnd(unpaidBillsTotal)}`
      : "không có";

  const goalSummary =
    goals.length > 0
      ? goals
          .map((g) => {
            const st = goalStats(g);
            return `${g.name}: ${formatVnd(g.saved)}/${formatVnd(g.target)} (${st.pct}%, còn thiếu ${formatVnd(st.remaining)}, hạn ${formatDate(g.deadline)}, cần góp ~${formatVnd(st.perMonth)}/tháng)`;
          })
          .join("; ")
      : "chưa có mục tiêu";

  const todayTxLines =
    todayTxs.length > 0
      ? todayTxs
          .map(
            (t) =>
              `${t.type === "income" ? "+" : t.type === "expense" ? "-" : "~"}${formatVnd(t.amount)} ${getCategory(t.categoryId).name}${t.note ? ` (${t.note})` : ""}`,
          )
          .join("; ")
      : "chưa phát sinh giao dịch";

  const lines = [
    `THỜI ĐIỂM HIỆN TẠI: ${todayStr} | Ngày thứ ${elapsedDays}/${totalDays} của tháng ${nowKey} (còn ${remainingDays} ngày hết tháng).`,
    `TỔNG QUAN TÀI SẢN: Tổng số dư ${formatVnd(balance)} trên ${accounts.length} tài khoản (${accountSummary}).`,
    `DÒNG TIỀN THÁNG NÀY (${nowKey}): Thu ${formatVnd(curTotals.income)} | Chi ${formatVnd(curTotals.expense)} | Thặng dư/Chênh lệch ${formatVnd(curTotals.net)} (${curTotals.count} giao dịch)${saveRate !== null ? ` | Tỷ lệ giữ lại: ${saveRate}%` : ""}.`,
    `NHỊP CHI TIÊU & DỰ PHÓNG: Chi bình quân ${formatVnd(avgDailyExpense)}/ngày | Dự phóng hết tháng ~${formatVnd(projectedExpense)}${runwayMonths !== null ? ` | Quỹ dự phòng hiện tại đủ cho ~${runwayMonths} tháng chi tiêu (chuẩn an toàn 3-6 tháng)` : ""}.`,
    `CƠ CẤU CHI THÁNG NÀY: ${curCatSummary}.`,
    `THÁNG TRƯỚC (${prevKey}): Thu ${formatVnd(prevTotals.income)} | Chi ${formatVnd(prevTotals.expense)} | Chênh lệch ${formatVnd(prevTotals.net)}${momPct !== null ? ` | So với tháng trước: chi ${momDiff >= 0 ? "tăng" : "giảm"} ${formatVnd(Math.abs(momDiff))} (${momPct >= 0 ? "+" : ""}${momPct}%)` : ""}.`,
    `CƠ CẤU CHI THÁNG TRƯỚC: ${prevCatSummary}.`,
    `GIAO DỊCH HÔM NAY (${todayStr}): Thu ${formatVnd(todayIncome)}, Chi ${formatVnd(todayExpense)} | Chi tiết: ${todayTxLines}.`,
    `NGÂN SÁCH ĐANG ÁP DỤNG: ${budgetSummary}.`,
    `HOÁ ĐƠN ĐỊNH KỲ: ${billSummary}.`,
    `MỤC TIÊU TIẾT KIỆM: ${goalSummary}.`,
    "60 GIAO DỊCH GẦN NHẤT:",
    ...transactions.slice(0, 60).map((t) => {
      const sign = t.type === "income" ? "+" : t.type === "expense" ? "-" : "~";
      const acc = accountMap.get(t.accountId) ?? "Tài khoản";
      return `${formatDate(t.date)} | ${sign}${formatVnd(t.amount)} | ${getCategory(t.categoryId).name} | ${acc}${t.note ? ` | ${t.note}` : ""}`;
    }),
  ];

  return lines.join("\n").slice(0, 19000);
}
