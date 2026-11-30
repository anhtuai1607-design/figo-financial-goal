export interface SliceColorSpec {
  fill: string;
  glow: string;
  lightness: number;
  chroma: number;
}

/**
 * Bảng màu tươi sáng, rực rỡ và trong trẻo cho biểu đồ Cơ cấu chi tiêu / thu nhập.
 * Tránh tuyệt đối các tông lightness thấp (<= 0.62) dễ gây cảm giác tối, đục hoặc thâm màu.
 */
export function getSliceColorSpec(hue: number | null): SliceColorSpec {
  if (hue === null || !Number.isFinite(hue)) {
    return {
      fill: "oklch(0.74 0.04 195)",
      glow: "rgba(100, 160, 165, 0.28)",
      lightness: 0.74,
      chroma: 0.04,
    };
  }

  const h = ((hue % 360) + 360) % 360;

  // Vàng / Cam / Hổ phách: giữ lightness cao (0.76 - 0.80) để luôn tươi vàng nắng chứ không xỉn nâu
  if (h >= 35 && h <= 88) {
    const lightness = h >= 55 ? 0.8 : 0.75;
    const chroma = 0.17;
    return {
      fill: `oklch(${lightness} ${chroma} ${h})`,
      glow: `oklch(${lightness} ${chroma} ${h} / 0.34)`,
      lightness,
      chroma,
    };
  }

  // Đỏ san hô / Hồng dâu: tươi tắn, nổi bật, không ngả tím bầm
  if (h >= 320 || h < 35) {
    const lightness = 0.71;
    const chroma = 0.18;
    return {
      fill: `oklch(${lightness} ${chroma} ${h})`,
      glow: `oklch(${lightness} ${chroma} ${h} / 0.34)`,
      lightness,
      chroma,
    };
  }

  // Xanh ngọc / Lục bảo / Bạc hà: đồng điệu bảng màu chủ đạo của FiGo
  if (h >= 140 && h <= 185) {
    const lightness = 0.73;
    const chroma = 0.17;
    return {
      fill: `oklch(${lightness} ${chroma} ${h})`,
      glow: `oklch(${lightness} ${chroma} ${h} / 0.34)`,
      lightness,
      chroma,
    };
  }

  // Xanh thiên thanh / Indigo / Tím sáng: nâng độ sáng lên 0.71-0.73 để trong veo
  const lightness = h >= 245 && h <= 285 ? 0.71 : 0.73;
  const chroma = 0.165;
  return {
    fill: `oklch(${lightness} ${chroma} ${h})`,
    glow: `oklch(${lightness} ${chroma} ${h} / 0.34)`,
    lightness,
    chroma,
  };
}

export function sliceColor(hue: number | null): string {
  return getSliceColorSpec(hue).fill;
}

export function sliceGlow(hue: number | null): string {
  return getSliceColorSpec(hue).glow;
}

export const TREND_COLORS = {
  income: "#10b981",
  expense: "#fb7185",
  planned: "#f59e0b",
} as const;
