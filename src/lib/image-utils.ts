/** Pure image upload validation & sizing helpers (Android/iOS/Desktop safe). */

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB raw input guard
export const DEFAULT_MAX_DATA_URL_BYTES = 260 * 1024; // Keep receipts/goals compact for storage & cloud sync

const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "bmp",
  "heic",
  "heif",
  "avif",
]);

export interface UploadFileMeta {
  name: string;
  type: string;
  size: number;
}

export type UploadValidationResult =
  { ok: true; isHeicLike: boolean } | { ok: false; reason: string };

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx < 0 || idx === name.length - 1) return "";
  return name.slice(idx + 1).toLowerCase();
}

/**
 * Validate an uploaded image file safely across Android, iOS, and Desktop browsers.
 * Android file pickers / content:// URIs frequently return an empty MIME type or
 * application/octet-stream even for valid JPG/PNG photos.
 */
export function validateImageFile(file: UploadFileMeta): UploadValidationResult {
  if (!file || typeof file.size !== "number" || Number.isNaN(file.size)) {
    return { ok: false, reason: "Không đọc được thông tin tệp ảnh." };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      reason: "Tệp ảnh trống hoặc chưa tải xong từ thư viện máy. Hãy chọn lại ảnh khác.",
    };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      reason: "Ảnh quá lớn (vượt quá 20 MB). Hãy chọn ảnh nhẹ hơn để tránh giật lag.",
    };
  }

  const mime = (file.type || "").toLowerCase().trim();
  const ext = getFileExtension(file.name || "");
  const isHeicLike =
    mime === "image/heic" || mime === "image/heif" || ext === "heic" || ext === "heif";

  if (mime.startsWith("image/")) {
    return { ok: true, isHeicLike };
  }

  // Android content:// URIs or file managers sometimes omit MIME or report octet-stream
  if ((!mime || mime === "application/octet-stream") && IMAGE_EXTENSIONS.has(ext)) {
    return { ok: true, isHeicLike };
  }

  return {
    ok: false,
    reason: "Định dạng tệp không phải ảnh hợp lệ (hỗ trợ JPG, PNG, WebP).",
  };
}

/** Compute bounded canvas dimensions without upscaling or producing NaN/0 dimensions. */
export function computeTargetDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } | null {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maxDimension) ||
    width <= 0 ||
    height <= 0 ||
    maxDimension <= 0
  ) {
    return null;
  }
  const longest = Math.max(width, height);
  const scale = Math.min(1, maxDimension / longest);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
