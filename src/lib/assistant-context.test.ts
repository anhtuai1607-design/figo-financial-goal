import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAssistantContext,
  buildAssistantSystemInstruction,
  buildGeminiModelFallbackList,
  classifyAssistantQuery,
  isFreeTierGeminiModel,
  sanitizeGeminiModel,
} from "./assistant-context";

test("sanitizeGeminiModel rejects deprecated and non-Gemini models and maps to gemini-4-hydrogen", () => {
  assert.equal(sanitizeGeminiModel(undefined), "gemini-4-hydrogen");
  assert.equal(sanitizeGeminiModel(""), "gemini-4-hydrogen");
  assert.equal(sanitizeGeminiModel("gpt-4o-mini"), "gemini-4-hydrogen");
  assert.equal(sanitizeGeminiModel("gemini-1.5-flash"), "gemini-4-hydrogen");
  assert.equal(sanitizeGeminiModel("models/gemini-2.0-flash"), "gemini-4-hydrogen");
  assert.equal(sanitizeGeminiModel("gemini-pro"), "gemini-4-hydrogen");
  assert.equal(sanitizeGeminiModel("models/gemini-4-hydrogen"), "gemini-4-hydrogen");
  assert.equal(sanitizeGeminiModel("gemini-4-neon"), "gemini-4-neon");
  assert.equal(isFreeTierGeminiModel("gemini-4-hydrogen"), true);
  assert.equal(isFreeTierGeminiModel("gemini-3.1-flash-lite"), true);
  assert.equal(isFreeTierGeminiModel("gemini-4-neon"), false);
});

test("buildGeminiModelFallbackList returns clean deduplicated fallback order", () => {
  assert.deepEqual(buildGeminiModelFallbackList("gemini-4-neon"), [
    "gemini-4-neon",
    "gemini-4-hydrogen",
    "gemini-2.5-flash",
    "gemini-3.1-flash-lite",
  ]);

  assert.deepEqual(buildGeminiModelFallbackList("gemini-4-hydrogen"), [
    "gemini-4-hydrogen",
    "gemini-2.5-flash",
    "gemini-3.1-flash-lite",
  ]);
});

test("classifyAssistantQuery routes personal_finance and general queries cleanly", () => {
  assert.equal(classifyAssistantQuery("Chứng khoán là gì?"), "general");
  assert.equal(classifyAssistantQuery("Giải thích lãi kép hoạt động ra sao"), "general");
  assert.equal(
    classifyAssistantQuery("Lãi suất tiết kiệm Vietcombank hiện nay bao nhiêu?"),
    "general",
  );
  assert.equal(
    classifyAssistantQuery("Lập kế hoạch tiết kiệm 3 triệu/tháng từ chi tiêu hiện tại"),
    "personal_finance",
  );
  assert.equal(classifyAssistantQuery("Tiết kiệm 3 triệu trong 1 tháng"), "personal_finance");
  assert.equal(
    classifyAssistantQuery("Tháng này tôi tiêu nhiều nhất vào đâu?"),
    "personal_finance",
  );
  assert.equal(classifyAssistantQuery("hôm nay tôi tiêu hết bao nhiêu tiền?"), "personal_finance");
  assert.equal(
    classifyAssistantQuery("Hiện nay tôi còn bao nhiêu tiền trong ví?"),
    "personal_finance",
  );
  assert.equal(
    classifyAssistantQuery("Tôi muốn mua iPhone 16 Pro, số dư của tôi có đủ tiền không?"),
    "personal_finance",
  );
});

test("buildAssistantSystemInstruction scopes ledger context only to personal_finance mode", () => {
  const sampleLedger = "TỔNG QUAN TÀI SẢN: Tổng số dư 0 đ";
  const generalPrompt = buildAssistantSystemInstruction("general", sampleLedger);
  assert.doesNotMatch(generalPrompt, /DỮ LIỆU SỔ THU CHI HIỆN TẠI/);
  assert.match(generalPrompt, /KHÔNG tự ý chèn kiểm tra số dư/);

  const personalPrompt = buildAssistantSystemInstruction("personal_finance", sampleLedger);
  assert.match(personalPrompt, /DỮ LIỆU SỔ THU CHI HIỆN TẠI:\nTỔNG QUAN TÀI SẢN/);
});

test("buildAssistantContext precomputes surplus, emergency runway, per-account balances, and unpaid bills", () => {
  const ctx = buildAssistantContext({
    now: new Date("2026-11-15T10:00:00.000Z"),
    accounts: [
      { id: "a1", name: "Vietcombank", type: "bank", initialBalance: 10_000_000, color: "1" },
      { id: "a2", name: "Tiền mặt", type: "cash", initialBalance: 2_000_000, color: "2" },
    ],
    transactions: [
      {
        id: "t1",
        type: "income",
        amount: 12_000_000,
        categoryId: "luong",
        accountId: "a1",
        date: "2026-11-05T08:00:00.000Z",
        note: "Lương tháng 11",
        createdAt: "2026-11-05T08:00:00.000Z",
      },
      {
        id: "t2",
        type: "expense",
        amount: 3_000_000,
        categoryId: "an_uong",
        accountId: "a1",
        date: "2026-11-15T09:00:00.000Z",
        note: "Ăn uống siêu thị",
        createdAt: "2026-11-15T09:00:00.000Z",
      },
    ],
    budgets: [{ id: "b1", categoryId: "an_uong", limit: 4_000_000, month: "*" }],
    bills: [
      {
        id: "bill1",
        name: "Tiền trọ",
        amount: 2_500_000,
        categoryId: "nha_o",
        accountId: "a1",
        dueDay: 20,
        reminder: true,
        paidMonths: [],
      },
      {
        id: "bill2",
        name: "Đã xoá",
        amount: 500_000,
        categoryId: "hoa_don",
        accountId: "a1",
        dueDay: 10,
        reminder: false,
        paidMonths: ["2026-11"],
        trashedAt: "2026-11-11T00:00:00.000Z",
      },
    ],
    goals: [
      {
        id: "g1",
        name: "Quỹ dự phòng",
        target: 30_000_000,
        saved: 12_000_000,
        deadline: "2027-05-15",
        emoji: "shield",
        createdAt: "2026-10-01T00:00:00.000Z",
      },
    ],
  });

  assert.match(ctx, /Vietcombank \(bank\): 19\.000\.000 đ/);
  assert.match(ctx, /Tiền mặt \(cash\): 2\.000\.000 đ/);
  assert.match(ctx, /Tổng số dư 21\.000\.000 đ/);
  assert.match(
    ctx,
    /Thu 12\.000\.000 đ \| Chi 3\.000\.000 đ \| Thặng dư\/Chênh lệch 9\.000\.000 đ/,
  );
  assert.match(ctx, /Tỷ lệ giữ lại: 75%/);
  assert.match(ctx, /Tổng hoá đơn chưa trả tháng này: 2\.500\.000 đ/);
  assert.doesNotMatch(ctx, /Đã xoá/);
  assert.match(ctx, /Quỹ dự phòng: 12\.000\.000 đ\/30\.000\.000 đ/);
});
