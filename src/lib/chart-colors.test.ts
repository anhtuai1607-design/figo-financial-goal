import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "./categories";
import { getSliceColorSpec, sliceColor, TREND_COLORS } from "./chart-colors";

test("chart-colors produces bright, non-muddy colors across all built-in categories", () => {
  for (const cat of CATEGORIES) {
    const spec = getSliceColorSpec(cat.hue);
    assert.ok(
      spec.lightness >= 0.7,
      `Category ${cat.id} (hue ${cat.hue}) should have bright lightness >= 0.7, got ${spec.lightness}`,
    );
    assert.ok(
      spec.chroma >= 0.15,
      `Category ${cat.id} (hue ${cat.hue}) should have vivid chroma >= 0.15, got ${spec.chroma}`,
    );
    assert.match(spec.fill, /^oklch\(/);
  }
});

test("chart-colors keeps null (Khác) slice crisp and neutral without dark tones", () => {
  const other = getSliceColorSpec(null);
  assert.ok(other.lightness >= 0.72);
  assert.ok(other.chroma <= 0.05);
  assert.equal(sliceColor(null), other.fill);
});

test("chart-colors normalizes negative and >360 hues cleanly", () => {
  assert.equal(sliceColor(-20), sliceColor(340));
  assert.equal(sliceColor(395), sliceColor(35));
  assert.ok(TREND_COLORS.income.startsWith("#"));
  assert.ok(TREND_COLORS.expense.startsWith("#"));
});
