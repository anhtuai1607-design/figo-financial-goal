import test from "node:test";
import assert from "node:assert/strict";
import { parseAssistantBlocks, parseInlineRuns } from "./assistant-format";

test("parseInlineRuns separates plain text, bold highlights, and inline code", () => {
  const runs = parseInlineRuns("Cắt giảm **800.000 đ/tháng** cho mục `Ăn uống`.");
  assert.deepEqual(runs, [
    { type: "text", value: "Cắt giảm " },
    { type: "bold", value: "800.000 đ/tháng" },
    { type: "text", value: " cho mục " },
    { type: "code", value: "Ăn uống" },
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
