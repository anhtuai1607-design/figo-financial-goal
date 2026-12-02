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

export type AssistantQueryMode = "personal_finance" | "general";

const PERSONAL_LEDGER_RE =
  /(sổ\s*(?:thu\s*chi|figo)|trong\s*(?:ví|sổ|app|figo)|số\s*dư(?:\s+hiện\s+(?:tại|nay))?|tài\s*khoản\s+(?:của|ngân\s*hàng\s+của|hiện\s+có)|chi\s*tiêu\s+(?:của|hiện\s+tại|hôm\s*nay|tuần|tháng)|thu\s*chi(?:\s+của|\s+tháng|\s+hôm\s*nay)?|hôm\s*nay\s+(?:tôi|mình|em)?\s*(?:đã\s+)?(?:tiêu|chi|thu)|tháng\s*(?:này|trước)|tiêu\s*(?:gì|hết|nhiều|bao\s*nhiêu)|chi\s*(?:gì|hết|nhiều|bao\s*nhiêu)|cắt\s*giảm|ngân\s*sách(?:\s+của|\s+tháng)?|hạn\s*mức|hoá\s*đơn|hóa\s*đơn|quỹ\s*dự\s*phòng|sức\s*kho[eẻ]\s*tài\s*chính|tình\s*hình\s*tài\s*chính|tài\s*chính\s*(?:của\s*(?:tôi|mình|em)|hiện\s*tại)|(?:tôi|mình|em)\s+(?:đang\s+có|còn\s+bao\s*nhiêu|có\s+bao\s*nhiêu|nên\s+tiêu|chi\s+tiêu|đã\s+tiêu|đã\s+chi|kiếm\s+được)|của\s*(?:tôi|mình|em)\b|đủ\s*tiền|mua\s*nổi|lương\s*(?:của\s*(?:tôi|mình|em)|tháng|\d)|thu\s*nhập\s*(?:của|\d))/i;

const SAVINGS_PLAN_RE =
  /(lập\s*kế\s*hoạch\s*tiết\s*kiệm|mục\s*tiêu\s*tiết\s*kiệm|cách\s*tiết\s*kiệm|tiết\s*kiệm\s+(?:được\s+)?\d+|tiết\s*kiệm\s+(?:mỗi|1|một)\s*tháng|tiết\s*kiệm\s*trong\s*\d+\s*tháng)/i;

/**
 * Classifies whether a question needs the user's FiGo ledger data or is a general question.
 */
export function classifyAssistantQuery(query: string): AssistantQueryMode {
  const q = query.trim();
  if (!q) return "general";
  const isSavingsPlan = SAVINGS_PLAN_RE.test(q) && !/lãi\s*suất\s*tiết\s*kiệm/i.test(q);
  return PERSONAL_LEDGER_RE.test(q) || isSavingsPlan ? "personal_finance" : "general";
}

const CORE_SYSTEM_RULES = `Bạn là "Trợ lý tài chính FiGo" nói tiếng Việt tự nhiên, rõ ràng và đáng tin cậy.

NGUYÊN TẮC TRẢ LỜI:
1. ĐÚNG TRỌNG TÂM & CHI TIẾT CỤ THỂ:
   - Trả lời thẳng vào đúng câu hỏi của người dùng, giải thích cụ thể, có cấu trúc rõ ràng và ví dụ dễ hiểu.
   - Không lan man sang nội dung không được hỏi.
   - Nếu người dùng hỏi về thông tin/sản phẩm/sự kiện mà bạn không có dữ liệu chắc chắn hoặc tên chưa rõ ràng, hãy nói thẳng rõ ràng chứ không tự suy đoán hay bịa số liệu.
2. ĐỊNH DẠNG SẠCH, DỄ ĐỌC:
   - Dùng \`### Tiêu đề\`, gạch đầu dòng \`-\`, danh sách đánh số \`1.\`, **in đậm** con số/ý chính và bảng Markdown (\`| Cột 1 | Cột 2 |\`) khi so sánh hoặc tóm tắt.
   - KHÔNG dùng cú pháp LaTeX (\`$$...$$\`, \`$...$\`, \`\\[...\\]\`, \`\\(...\\)\`, \`\\text{...}\`, \`\\mathbf{...}\`, \`\\frac{...}{...}\`). Viết phép tính bằng tiếng Việt tự nhiên.`;

export function buildAssistantSystemInstruction(
  mode: AssistantQueryMode,
  ledgerContext: string,
): string {
  if (mode === "general") {
    return `${CORE_SYSTEM_RULES}

CHẾ ĐỘ TRẢ LỜI — KIẾN THỨC & KHÁI NIỆM CHUNG:
- Người dùng đang hỏi câu hỏi kiến thức/khái niệm chung, KHÔNG hỏi về ví tiền hay sổ thu chi của họ.
- Giải thích cụ thể, chi tiết vào đúng chủ đề được hỏi (bản chất, cách hoạt động, ưu nhược điểm hoặc lưu ý thực tế).
- KHÔNG tự ý chèn kiểm tra số dư hay dữ liệu sổ thu chi cá nhân FiGo vào câu trả lời.`;
  }

  return `${CORE_SYSTEM_RULES}

CHẾ ĐỘ TRẢ LỜI — TÀI CHÍNH CÁ NHÂN TRÊN SỔ FIGO:
- Lấy số liệu chính xác từ DỮ LIỆU SỔ THU CHI HIỆN TẠI bên dưới, tuyệt đối KHÔNG bịa giao dịch không có thật.
- Tiền viết dạng \`1.500.000 đ\`, ngày \`DD/MM/YYYY\`.
- Trả lời cụ thể, chi tiết đúng phần người dùng hỏi (ví dụ: chi tiêu hôm nay, top danh mục chi tháng này, hoá đơn, mục tiêu, hoặc kế hoạch tiết kiệm theo hạn mức **đ/ngày**).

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
