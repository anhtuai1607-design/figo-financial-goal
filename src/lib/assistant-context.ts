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
const LITE_GEMINI_MODEL = "gemini-3.1-flash-lite";
const PUBLIC_FLASH_MODEL = "gemini-2.5-flash";

export const FREE_TIER_GEMINI_MODELS = new Set([
  DEFAULT_GEMINI_MODEL,
  LITE_GEMINI_MODEL,
  PUBLIC_FLASH_MODEL,
]);

export function isFreeTierGeminiModel(model: string): boolean {
  return FREE_TIER_GEMINI_MODELS.has(
    model
      .replace(/^models\//i, "")
      .trim()
      .toLowerCase(),
  );
}

export function sanitizeGeminiModel(raw?: string): string {
  const candidate = raw?.trim();
  if (!candidate) return DEFAULT_GEMINI_MODEL;
  const bare = candidate.replace(/^models\//i, "").trim();
  if (!/^gemini-/i.test(bare) || DEPRECATED_GEMINI_MODELS.has(bare.toLowerCase())) {
    return DEFAULT_GEMINI_MODEL;
  }
  return bare;
}

export function buildGeminiModelFallbackList(preferredModel: string): string[] {
  const primary = sanitizeGeminiModel(preferredModel);
  const ordered = [primary, DEFAULT_GEMINI_MODEL, PUBLIC_FLASH_MODEL, LITE_GEMINI_MODEL];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of ordered) {
    if (seen.has(m)) continue;
    seen.add(m);
    out.push(m);
  }
  return out;
}

export function buildAssistantSystemInstruction(ledgerContext: string): string {
  return `Bạn là "Trợ lý tài chính FiGo" nói tiếng Việt tự nhiên, rõ ràng và đáng tin cậy.

QUYỀN TRUY CẬP DỮ LIỆU SỔ FIGO (BẮT BUỘC):
- Bạn LUÔN CÓ ĐẦY ĐỦ QUYỀN ĐỌC toàn bộ sổ thu chi FiGo của người dùng ngay trong phần \`DỮ LIỆU SỔ THU CHI HIỆN TẠI\` bên dưới (bao gồm giao dịch hôm nay, hôm qua, 60 giao dịch gần nhất, số dư từng tài khoản, ngân sách, hoá đơn định kỳ và mục tiêu tiết kiệm).
- TUYỆT ĐỐI KHÔNG BAO GIỜ nói rằng bạn "không có quyền truy cập" hay "không xem được" dữ liệu giao dịch/sổ thu chi cá nhân của người dùng (kể cả nếu tin nhắn cũ trong phiên chat trước đó từng trả lời nhầm như vậy).
- Nếu một ngày/mục không có giao dịch trong dữ liệu bên dưới, hãy báo rõ số liệu thực tế là **0 đ / chưa ghi nhận giao dịch nào**, KHÔNG nói là thiếu quyền.

NGUYÊN TẮC TRẢ LỜI ĐÚNG TRỌNG TÂM:
1. KHI NGƯỜI DÙNG HỎI VỀ THU CHI, TÀI CHÍNH CÁ NHÂN (dù diễn đạt tự nhiên như "hôm nay sài gì", "xài hết bao nhiêu", "mua những gì", "tốn nhiêu", "tổng hợp hôm nay", "hôm qua thì sao", "số dư", "liệt kê chi tiết", kế hoạch tiết kiệm, ngân sách, hoá đơn, mục tiêu...):
   - Đọc trực tiếp và lấy số liệu CHÍNH XÁC từ \`DỮ LIỆU SỔ THU CHI HIỆN TẠI\`, tuyệt đối KHÔNG bịa giao dịch không có thật.
   - Liệt kê cụ thể, rõ ràng từng khoản liên quan (số tiền, danh mục, tài khoản, ghi chú nếu có) và tổng cộng chính xác.
   - Tiền viết dạng \`1.500.000 đ\`, ngày \`DD/MM/YYYY\`.
2. KHI NGƯỜI DÙNG HỎI KIẾN THỨC / KHÁI NIỆM CHUNG (ví dụ: "Chứng khoán là gì?", "Lãi kép hoạt động ra sao?") và KHÔNG hỏi về tiền hay sổ của họ:
   - Giải thích cụ thể, chi tiết, dễ hiểu vào đúng trọng tâm câu hỏi.
   - KHÔNG tự ý chèn kiểm tra số dư hay nhắc dữ liệu sổ thu chi FiGo cá nhân vào câu trả lời.
3. TRUNG THỰC & ĐỊNH DẠNG SẠCH:
   - Nếu người dùng hỏi thông tin/sản phẩm/sự kiện ngoài sổ FiGo mà bạn không chắc chắn, hãy nói thẳng rõ ràng chứ không bịa số liệu.
   - Dùng \`### Tiêu đề\`, gạch đầu dòng \`-\`, danh sách đánh số \`1.\`, **in đậm** con số/ý chính và bảng Markdown (\`| Cột 1 | Cột 2 |\`) khi so sánh hoặc tổng hợp nhiều khoản.
   - KHÔNG dùng cú pháp LaTeX (\`$$...$$\`, \`$...$\`, \`\\[...\\]\`, \`\\(...\\)\`, \`\\text{...}\`, \`\\mathbf{...}\`, \`\\frac{...}{...}\`). Viết phép tính bằng tiếng Việt tự nhiên.

DỮ LIỆU SỔ THU CHI HIỆN TẠI:
${ledgerContext}`;
}

export interface AssistantContextInput {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  bills: Bill[];
  goals: Goal[];
  now?: Date;
}

function formatTxDayList(
  txs: Transaction[],
  accountMap: Map<string, string>,
): { expense: number; income: number; detail: string } {
  const expense = txs.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
  const income = txs.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const detail =
    txs.length > 0
      ? txs
          .map((t) => {
            const sign = t.type === "income" ? "+" : t.type === "expense" ? "-" : "~";
            const acc = accountMap.get(t.accountId) ?? "Tài khoản";
            return `${sign}${formatVnd(t.amount)} | ${getCategory(t.categoryId).name} | ${acc}${t.note ? ` | ${t.note}` : ""}`;
          })
          .join("; ")
      : "chưa phát sinh giao dịch";
  return { expense, income, detail };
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

  const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayStr = formatDate(yesterdayDate.toISOString());

  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevKey = monthKey(prevDate);

  const totalDays = getDaysInMonth(now);
  const elapsedDays = Math.max(1, now.getDate());
  const remainingDays = Math.max(1, differenceInCalendarDays(endOfMonth(now), startOfDay(now)) + 1);

  const balance = totalBalance(accounts, transactions);
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));

  const sortedTransactions = [...transactions].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt);
  });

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

  // Today's and yesterday's exact transactions (matched by calendar day across all transactions)
  const todayStart = startOfDay(now).getTime();
  const yesterdayStart = startOfDay(yesterdayDate).getTime();
  const todayTxs: Transaction[] = [];
  const yesterdayTxs: Transaction[] = [];
  for (const t of sortedTransactions) {
    try {
      const txDay = startOfDay(parseISO(t.date)).getTime();
      if (txDay === todayStart) todayTxs.push(t);
      else if (txDay === yesterdayStart) yesterdayTxs.push(t);
    } catch {
      /* ignore malformed dates */
    }
  }
  const todaySummary = formatTxDayList(todayTxs, accountMap);
  const yesterdaySummary = formatTxDayList(yesterdayTxs, accountMap);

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

  const lines = [
    `THỜI ĐIỂM HIỆN TẠI: ${todayStr} | Ngày thứ ${elapsedDays}/${totalDays} của tháng ${nowKey} (còn ${remainingDays} ngày hết tháng).`,
    `TỔNG QUAN TÀI SẢN: Tổng số dư ${formatVnd(balance)} trên ${accounts.length} tài khoản (${accountSummary}).`,
    `GIAO DỊCH HÔM NAY (${todayStr}, ${todayTxs.length} khoản): Thu ${formatVnd(todaySummary.income)} | Chi ${formatVnd(todaySummary.expense)} | Chi tiết: ${todaySummary.detail}.`,
    `GIAO DỊCH HÔM QUA (${yesterdayStr}, ${yesterdayTxs.length} khoản): Thu ${formatVnd(yesterdaySummary.income)} | Chi ${formatVnd(yesterdaySummary.expense)} | Chi tiết: ${yesterdaySummary.detail}.`,
    `DÒNG TIỀN THÁNG NÀY (${nowKey}): Thu ${formatVnd(curTotals.income)} | Chi ${formatVnd(curTotals.expense)} | Thặng dư/Chênh lệch ${formatVnd(curTotals.net)} (${curTotals.count} giao dịch)${saveRate !== null ? ` | Tỷ lệ giữ lại: ${saveRate}%` : ""}.`,
    `NHỊP CHI TIÊU & DỰ PHÓNG: Chi bình quân ${formatVnd(avgDailyExpense)}/ngày | Dự phóng hết tháng ~${formatVnd(projectedExpense)}${runwayMonths !== null ? ` | Quỹ dự phòng hiện tại đủ cho ~${runwayMonths} tháng chi tiêu (chuẩn an toàn 3-6 tháng)` : ""}.`,
    `CƠ CẤU CHI THÁNG NÀY: ${curCatSummary}.`,
    `THÁNG TRƯỚC (${prevKey}): Thu ${formatVnd(prevTotals.income)} | Chi ${formatVnd(prevTotals.expense)} | Chênh lệch ${formatVnd(prevTotals.net)}${momPct !== null ? ` | So với tháng trước: chi ${momDiff >= 0 ? "tăng" : "giảm"} ${formatVnd(Math.abs(momDiff))} (${momPct >= 0 ? "+" : ""}${momPct}%)` : ""}.`,
    `CƠ CẤU CHI THÁNG TRƯỚC: ${prevCatSummary}.`,
    `NGÂN SÁCH ĐANG ÁP DỤNG: ${budgetSummary}.`,
    `HOÁ ĐƠN ĐỊNH KỲ: ${billSummary}.`,
    `MỤC TIÊU TIẾT KIỆM: ${goalSummary}.`,
    "60 GIAO DỊCH GẦN NHẤT:",
    ...sortedTransactions.slice(0, 60).map((t) => {
      const sign = t.type === "income" ? "+" : t.type === "expense" ? "-" : "~";
      const acc = accountMap.get(t.accountId) ?? "Tài khoản";
      return `${formatDate(t.date)} | ${sign}${formatVnd(t.amount)} | ${getCategory(t.categoryId).name} | ${acc}${t.note ? ` | ${t.note}` : ""}`;
    }),
  ];

  return lines.join("\n").slice(0, 19000);
}
