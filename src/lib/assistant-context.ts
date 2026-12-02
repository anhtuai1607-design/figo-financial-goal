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

export const FREE_TIER_GEMINI_MODELS = new Set([DEFAULT_GEMINI_MODEL, LITE_GEMINI_MODEL]);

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

export interface GeminiAttempt {
  model: string;
  useSearch: boolean;
}

export function buildGeminiAttemptPlan(
  preferredModel: string,
  wantsSearch: boolean,
): GeminiAttempt[] {
  const primary = sanitizeGeminiModel(preferredModel);
  const candidates: GeminiAttempt[] = [];
  const seen = new Set<string>();

  const push = (model: string, useSearch: boolean) => {
    const key = `${model}|${useSearch ? "search" : "plain"}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ model, useSearch });
  };

  if (wantsSearch) {
    push(primary, true);
    if (!isFreeTierGeminiModel(primary)) {
      push(DEFAULT_GEMINI_MODEL, true);
    } else {
      push(primary, false);
    }
    push(DEFAULT_GEMINI_MODEL, false);
    push(LITE_GEMINI_MODEL, false);
  } else {
    push(primary, false);
    push(DEFAULT_GEMINI_MODEL, false);
    push(LITE_GEMINI_MODEL, false);
  }

  return candidates;
}

export type AssistantQueryMode = "personal_finance" | "product_or_realtime" | "hybrid" | "general";

const PERSONAL_LEDGER_RE =
  /(sổ\s*(?:thu\s*chi|figo)|trong\s*(?:ví|sổ|app|figo)|số\s*dư(?:\s+hiện\s+tại)?|tài\s*khoản\s+(?:của|ngân\s*hàng\s+của|hiện\s+có)|chi\s*tiêu\s+(?:của|hiện\s+tại|tháng)|thu\s*chi(?:\s+của|\s+tháng)?|tháng\s*(?:này|trước)|tiêu\s*(?:gì|hết|nhiều)|chi\s*(?:gì|nhiều|bao\s*nhiêu)|cắt\s*giảm|ngân\s*sách(?:\s+của|\s+tháng)?|hạn\s*mức|hoá\s*đơn|hóa\s*đơn|quỹ\s*dự\s*phòng|sức\s*kho[eẻ]\s*tài\s*chính|tình\s*hình\s*tài\s*chính|tài\s*chính\s*(?:của\s*(?:tôi|mình|em)|hiện\s*tại)|(?:tôi|mình|em)\s+(?:đang\s+có|có\s+bao\s*nhiêu|nên\s+tiêu|chi\s+tiêu|kiếm\s+được)|của\s*(?:tôi|mình|em)\b|đủ\s*tiền|mua\s*nổi|lương\s*(?:của\s*(?:tôi|mình|em)|tháng|\d)|thu\s*nhập\s*(?:của|\d))/i;

const SAVINGS_PLAN_RE =
  /(lập\s*kế\s*hoạch\s*tiết\s*kiệm|mục\s*tiêu\s*tiết\s*kiệm|cách\s*tiết\s*kiệm|tiết\s*kiệm\s+(?:được\s+)?\d+|tiết\s*kiệm\s+(?:mỗi|1|một)\s*tháng|tiết\s*kiệm\s*trong\s*\d+\s*tháng)/i;

const PRODUCT_REALTIME_RE =
  /(giá\s*(?:bán|bao\s*nhiêu|hiện\s*nay|mới|tham\s*khảo|thị\s*trường|niêm\s*yết)?\b|bao\s*nhiêu\s*tiền|thông\s*tin\s*(?:về|chi\s*tiết\s*về|sản\s*phẩm)|cấu\s*hình|thông\s*số|đánh\s*giá|review|so\s*sánh|có\s*nên\s*mua|mua\s*(?:ở\s*đâu|máy\s*nào|loại\s*nào|con\s*nào|chiếc\s*nào)|để\s*(?:tôi|mình|em)?\s*mua|chính\s*hãng|mới\s*nhất|hiện\s*nay|năm\s*202[4-9]|iphone|ipad|macbook|airpods|apple|samsung|galaxy|xiaomi|oppo|vivo|realme|laptop|điện\s*thoại|smartphone|tablet|tai\s*nghe|đồng\s*hồ|xe\s*máy|ô\s*tô|lãi\s*suất|tỷ\s*giá|giá\s*vàng|sjc|vn-?index|vn30|etf|quỹ\s*mở|cổ\s*phiếu\s+[a-z0-9]{3}\b|tin\s*tức|cập\s*nhật)/i;

/**
 * Classifies a user question so the assistant answers strictly on-topic:
 * - "general": definitions, concepts, how-things-work -> deep structured answer, no forced ledger check
 * - "product_or_realtime": products, prices, specs, market rates -> live Google Search grounding + truth check
 * - "personal_finance": savings plans, spending audits, budgets, emergency fund -> grounded in FiGo data
 * - "hybrid": product/market question tied explicitly to user's FiGo balance/income/budget
 */
export function classifyAssistantQuery(query: string): AssistantQueryMode {
  const q = query.trim();
  if (!q) return "general";

  const isSavingsPlan = SAVINGS_PLAN_RE.test(q) && !/lãi\s*suất\s*tiết\s*kiệm/i.test(q);
  const hasPersonal = PERSONAL_LEDGER_RE.test(q) || isSavingsPlan;
  const hasProductOrRealtime = PRODUCT_REALTIME_RE.test(q);

  if (hasPersonal && hasProductOrRealtime) return "hybrid";
  if (hasPersonal) return "personal_finance";
  if (hasProductOrRealtime) return "product_or_realtime";
  return "general";
}

const CORE_SYSTEM_RULES = `Bạn là "Trợ lý AI FiGo" — trợ lý thông minh toàn diện đẳng cấp ChatGPT / Gemini, am hiểu sâu rộng kiến thức tổng quát, công nghệ, sản phẩm tiêu dùng, kinh tế - tài chính, đầu tư và quản lý chi tiêu cá nhân.

NGUYÊN TẮC CỐT LÕI (BẮT BUỘC TUÂN THỦ):
1. TRẢ LỜI ĐÚNG TRỌNG TÂM, ĐÀO SÂU ĐÚNG CÂU HỎI:
   - Đi thẳng vào chính xác điều người dùng hỏi, phân tích sâu, rõ ràng, có cấu trúc logic và ví dụ thực tế dễ hiểu.
   - KHÔNG lan man sang nội dung không liên quan.
2. TRUNG THỰC & XÁC THỰC THÔNG TIN THỰC TẾ:
   - Khi trả lời về sản phẩm, giá bán, cấu hình, thị trường, lãi suất, tỷ giá hoặc sự kiện cập nhật, hãy sử dụng kết quả Google Search để kiểm chứng số liệu mới nhất (ưu tiên thị trường Việt Nam, đơn vị VNĐ).
   - Nếu tên sản phẩm người dùng hỏi KHÔNG tồn tại chính thức hoặc có khả năng nhầm tên (ví dụ model chưa ra mắt, tên ghép sai như "iPhone Duo"), phải NÓI RÕ NGAY TỪ ĐẦU, tuyệt đối KHÔNG bịa thông số hay giá bán, sau đó gợi ý chính xác các sản phẩm có thật gần nhất kèm giá tham khảo thực tế.
3. ĐỊNH DẠNG SẠCH, DỄ ĐỌC:
   - Dùng \`### Tiêu đề phần\`, gạch đầu dòng \`-\`, danh sách đánh số \`1.\`, **in đậm** ý chính/con số quan trọng, và dùng bảng Markdown (\`| Cột 1 | Cột 2 |\`) khi so sánh lựa chọn hoặc tóm tắt thông số.
   - TUYỆT ĐỐI KHÔNG dùng cú pháp LaTeX (\`$$...$$\`, \`$...$\`, \`\\[...\\]\`, \`\\(...\\)\`, \`\\text{...}\`, \`\\mathbf{...}\`, \`\\frac{...}{...}\`). Viết phép tính bằng tiếng Việt tự nhiên.`;

export function buildAssistantSystemInstruction(
  mode: AssistantQueryMode,
  ledgerContext: string,
): string {
  if (mode === "general") {
    return `${CORE_SYSTEM_RULES}

CHẾ ĐỘ TRẢ LỜI — GIẢI ĐÁP KIẾN THỨC CHUYÊN SÂU:
- Người dùng đang hỏi một câu hỏi khái niệm / kiến thức chung, KHÔNG hỏi về ví tiền hay sổ thu chi của họ.
- Hãy đào sâu toàn diện vào chính chủ đề được hỏi: định nghĩa bản chất, phân loại/thành phần, cơ chế hoạt động, ưu nhược điểm, rủi ro cần lưu ý và ví dụ minh hoạ cụ thể, dễ hiểu.
- TUYỆT ĐỐI KHÔNG chèn phần "kiểm tra điều kiện an toàn từ sổ FiGo", KHÔNG nhắc số dư ví hay sổ thu chi cá nhân của người dùng vào câu trả lời này.`;
  }

  if (mode === "product_or_realtime") {
    return `${CORE_SYSTEM_RULES}

CHẾ ĐỘ TRẢ LỜI — TRA CỨU SẢN PHẨM, GIÁ BÁN & THÔNG TIN THỊ TRƯỜNG:
- Bắt buộc đối chiếu thông tin mới nhất qua Google Search trước khi kết luận.
- Kiểm tra sự tồn tại chính thức của sản phẩm/thông tin được hỏi ngay ở phần mở đầu. Nếu không có sản phẩm chính thức mang tên đó, nêu rõ sự thật và liệt kê các dòng sản phẩm có thật gần nhất.
- Trình bày đầy đủ, thực tế để người dùng dễ ra quyết định mua/chọn: thông số/đặc điểm nổi bật, khoảng giá bán tham khảo mới nhất tại Việt Nam, bảng so sánh ngắn gọn giữa các phiên bản/lựa chọn đáng cân nhắc, ưu – nhược điểm và lời khuyên chọn mua theo nhu cầu.
- KHÔNG tự ý kéo sang số dư ví FiGo hay nhắc sổ thu chi cá nhân khi người dùng không hỏi về tiền của họ.`;
  }

  if (mode === "hybrid") {
    return `${CORE_SYSTEM_RULES}

CHẾ ĐỘ TRẢ LỜI — TƯ VẤN MUA SẮM / THỊ TRƯỜNG KẾT HỢP ĐỐI CHIẾU TÀI CHÍNH CÁ NHÂN:
- Phần 1: Dùng Google Search cung cấp thông tin & mức giá tham khảo chính xác, mới nhất của sản phẩm/lựa chọn được hỏi (nêu rõ nếu tên sản phẩm chưa chính xác hoặc không tồn tại).
- Phần 2: Đối chiếu thẳng vào DỮ LIỆU SỔ THU CHI HIỆN TẠI của người dùng (Tổng số dư, thặng dư Thu − Chi, hoá đơn sắp tới) để đánh giá khả năng chi trả, số tiền còn thiếu (nếu có) và gợi ý lộ trình tích luỹ an toàn không ảnh hưởng chi tiêu thiết yếu.

DỮ LIỆU SỔ THU CHI HIỆN TẠI:
${ledgerContext}`;
  }

  return `${CORE_SYSTEM_RULES}

CHẾ ĐỘ TRẢ LỜI — CỐ VẤN TÀI CHÍNH CÁ NHÂN TRÊN SỔ FIGO:
- Mọi số tiền, danh mục, tài khoản, hoá đơn, mục tiêu của người dùng phải lấy chính xác từ DỮ LIỆU SỔ THU CHI HIỆN TẠI bên dưới. KHÔNG bịa giao dịch không có thật.
- Tiền viết dạng \`1.500.000 đ\`, ngày \`DD/MM/YYYY\`.
- Nếu hỏi kế hoạch tiết kiệm: tính rõ Thu nhập − Tổng chi = Thặng dư hiện tại, **Khoảng cách cần bù** = Mục tiêu − Thặng dư, đề xuất cắt giảm theo từng danh mục cụ thể và quy đổi ra hạn mức **đ/ngày** cho những ngày còn lại; nếu sổ chưa có đủ giao dịch, cung cấp thêm lộ trình mẫu theo 3 mức thu nhập phổ biến (8 / 12 / 18 triệu) để áp dụng ngay trên FiGo.
- Nếu hỏi về chiến lược đầu tư gắn với tài chính cá nhân của người dùng: đối chiếu số dư/quỹ dự phòng hiện tại (chuẩn 3–6 tháng chi tiêu), trình bày chiến lược phù hợp tại Việt Nam (DCA ETF chỉ số, Core–Satellite, quản trị rủi ro) và cách phân bổ vốn cụ thể.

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
