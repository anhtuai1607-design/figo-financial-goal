import {
  computeTargetDimensions,
  DEFAULT_MAX_DATA_URL_BYTES,
  validateImageFile,
} from "./image-utils";

export interface CompressOptions {
  maxDimension?: number;
  quality?: number;
  maxDataUrlBytes?: number;
}

async function decodeWithImg(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = document.createElement("img");
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode-failed"));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

async function decodeImageSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {
            /* ignore */
          }
        },
      };
    } catch {
      // Fall back to HTMLImageElement if createImageBitmap rejects on this codec/platform
    }
  }
  return decodeWithImg(file);
}

/**
 * Thu nhỏ và nén ảnh an toàn trên Android, iOS và Desktop (trả về data URL JPEG nhỏ gọn).
 * Hỗ trợ tệp từ content:// URI thiếu MIME type, tránh tràn bộ nhớ với ảnh phân giải cao.
 */
export async function compressImage(
  file: File,
  maxOrOptions: number | CompressOptions = 960,
  legacyQuality = 0.76,
): Promise<string> {
  const opts: CompressOptions =
    typeof maxOrOptions === "number"
      ? { maxDimension: maxOrOptions, quality: legacyQuality }
      : maxOrOptions;

  const maxDimension = opts.maxDimension ?? 960;
  const startQuality = opts.quality ?? 0.76;
  const maxDataUrlBytes = opts.maxDataUrlBytes ?? DEFAULT_MAX_DATA_URL_BYTES;

  const check = validateImageFile({
    name: file.name || "",
    type: file.type || "",
    size: file.size,
  });
  if (!check.ok) {
    throw new Error(check.reason);
  }

  let decoded: Awaited<ReturnType<typeof decodeImageSource>>;
  try {
    decoded = await decodeImageSource(file);
  } catch {
    if (check.isHeicLike) {
      throw new Error(
        "Ảnh HEIC/HEIF chưa được trình duyệt hỗ trợ trực tiếp. Hãy chọn ảnh JPG/PNG hoặc ảnh chụp màn hình.",
      );
    }
    throw new Error("Không thể đọc tệp ảnh này. Tệp có thể bị lỗi hoặc chưa tải xong.");
  }

  try {
    const dims = computeTargetDimensions(decoded.width, decoded.height, maxDimension);
    if (!dims) {
      throw new Error("Kích thước ảnh không hợp lệ.");
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Trình duyệt không hỗ trợ xử lý ảnh.");
    }

    const render = (w: number, h: number, q: number): string => {
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(decoded.source, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", q);
    };

    const qualities = [startQuality, 0.62, 0.5, 0.4];
    let result = render(dims.width, dims.height, qualities[0]!);

    for (let i = 1; i < qualities.length && result.length > maxDataUrlBytes; i++) {
      result = render(dims.width, dims.height, qualities[i]!);
    }

    if (result.length > maxDataUrlBytes) {
      const compactDims = computeTargetDimensions(
        decoded.width,
        decoded.height,
        Math.min(640, maxDimension),
      );
      if (compactDims) {
        result = render(compactDims.width, compactDims.height, 0.52);
      }
    }

    // Release canvas backing buffer promptly on mobile RAM-constrained devices
    canvas.width = 0;
    canvas.height = 0;
    return result;
  } finally {
    decoded.cleanup();
  }
}
