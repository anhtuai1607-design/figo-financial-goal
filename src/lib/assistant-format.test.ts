import test from "node:test";
import assert from "node:assert/strict";
import { cleanAssistantText, parseAssistantBlocks, parseInlineRuns } from "./assistant-format";

test("parseInlineRuns separates plain text, bold highlights, italic, and inline code", () => {
  const runs = parseInlineRuns("Cắt giảm **800.000 đ/tháng** cho mục `Ăn uống` *ưu tiên*.");
  assert.deepEqual(runs, [
    { type: "text", value: "Cắt giảm " },
    { type: "bold", value: "800.000 đ/tháng" },
    { type: "text", value: " cho mục " },
    { type: "code", value: "Ăn uống" },
    { type: "text", value: " " },
    { type: "italic", value: "ưu tiên" },
    { type: "text", value: "." },
  ]);
});

test("parseAssistantBlocks extracts headings, bullet lists, numbered lists, and paragraphs", () => {
  const md = [
    "### Kế hoạch tiết kiệm 3.000.000 đ/tháng",
    "",
    "Dựa trên sổ thu chi của bạn:",
    "- **Ăn uống**: giảm từ 3.000.000 đ xuống **2.200.000 đ**.",
    "- **Cà phê**: pha tại nhà 3 buổi/tuần, tiết kiệm **450.000 đ**.",
    "",
    "1. Chuyển **3.000.000 đ** vào quỹ ngay ngày nhận lương.",
    "2. Đặt hạn mức ngân sách chi hằng ngày **120.000 đ/ngày**.",
  ].join("\n");

  const blocks = parseAssistantBlocks(md);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0]?.type, "heading");
  assert.equal(blocks[1]?.type, "paragraph");
  assert.equal(blocks[2]?.type, "bullet-list");
  assert.equal(blocks[3]?.type, "ordered-list");
  if (blocks[2]?.type === "bullet-list") {
    assert.equal(blocks[2].items.length, 2);
  }
  if (blocks[3]?.type === "ordered-list") {
    assert.equal(blocks[3].items.length, 2);
  }
});

test("cleanAssistantText converts raw LaTeX formulas into readable Vietnamese text and bold highlights", () => {
  const raw =
    "- Khoảng cách cần bù để đạt mục tiêu:\n$$\\text{Mục tiêu tiết kiệm} (3.000.000 \\text{ đ}) - \\text{Thặng dư hiện tại} (0 \\text{ đ}) = \\mathbf{3.000.000 \\text{ đ}}$$";

  const cleaned = cleanAssistantText(raw);
  assert.equal(
    cleaned,
    "- Khoảng cách cần bù để đạt mục tiêu:\nMục tiêu tiết kiệm (3.000.000 đ) - Thặng dư hiện tại (0 đ) = **3.000.000 đ**",
  );
  assert.ok(!cleaned.includes("$$"));
  assert.ok(!cleaned.includes("\\text"));
  assert.ok(!cleaned.includes("\\mathbf"));

  const blocks = parseAssistantBlocks(raw);
  assert.equal(blocks[1]?.type, "paragraph");
  if (blocks[1]?.type === "paragraph") {
    assert.deepEqual(blocks[1].runs, [
      { type: "text", value: "Mục tiêu tiết kiệm (3.000.000 đ) - Thặng dư hiện tại (0 đ) = " },
      { type: "bold", value: "3.000.000 đ" },
    ]);
  }
});

test("cleanAssistantText handles fractions, inline math, and preserves USD amounts like $100", () => {
  const raw =
    "Mức cần dành mỗi ngày: $\\frac{3.000.000 \\text{ đ}}{30} = 100.000 \\text{ đ}$ (khoảng $120/tháng nếu quy đổi).";
  const cleaned = cleanAssistantText(raw);
  assert.equal(
    cleaned,
    "Mức cần dành mỗi ngày: 3.000.000 đ / 30 = 100.000 đ (khoảng $120/tháng nếu quy đổi).",
  );
});

test("parseAssistantBlocks parses Markdown comparison tables alongside headings and lists", () => {
  const md = [
    "### So sánh dòng máy",
    "| Mẫu máy | Giá tham khảo | Điểm nổi bật |",
    "| --- | --- | --- |",
    "| **iPhone 16** | ~20.990.000 đ | Chip A18, gọn nhẹ |",
    "| **iPhone 16 Pro** | ~27.990.000 đ | Màn hình 120Hz |",
    "",
    "- Nên chọn máy chính hãng VN/A.",
  ].join("\n");

  const blocks = parseAssistantBlocks(md);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0]?.type, "heading");
  assert.equal(blocks[1]?.type, "table");
  assert.equal(blocks[2]?.type, "bullet-list");
  if (blocks[1]?.type === "table") {
    assert.equal(blocks[1].headers.length, 3);
    assert.equal(blocks[1].rows.length, 2);
    assert.deepEqual(blocks[1].rows[0]?.[0], [{ type: "bold", value: "iPhone 16" }]);
  }
});
