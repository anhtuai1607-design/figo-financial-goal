import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeTargetDimensions,
  getFileExtension,
  MAX_UPLOAD_BYTES,
  validateImageFile,
} from "./image-utils";

describe("image-utils (Android/mobile upload hardening)", () => {
  it("extracts lowercase extensions safely", () => {
    assert.equal(getFileExtension("IMG_20261129.JPG"), "jpg");
    assert.equal(getFileExtension("receipt.photo.webp"), "webp");
    assert.equal(getFileExtension("noext"), "");
    assert.equal(getFileExtension("trailing."), "");
  });

  it("accepts Android content:// images with empty MIME or application/octet-stream", () => {
    assert.deepEqual(
      validateImageFile({ name: "PXL_20261129_1023.jpg", type: "", size: 1_240_000 }),
      { ok: true, isHeicLike: false },
    );
    assert.deepEqual(
      validateImageFile({
        name: "Screenshot.png",
        type: "application/octet-stream",
        size: 512_000,
      }),
      { ok: true, isHeicLike: false },
    );
  });

  it("flags HEIC/HEIF photos cleanly and rejects 0-byte or oversized files", () => {
    assert.deepEqual(validateImageFile({ name: "IMG_001.HEIC", type: "", size: 2_000_000 }), {
      ok: true,
      isHeicLike: true,
    });
    const zeroByte = validateImageFile({ name: "cloud.jpg", type: "image/jpeg", size: 0 });
    assert.equal(zeroByte.ok, false);

    const tooLarge = validateImageFile({
      name: "108mp.jpg",
      type: "image/jpeg",
      size: MAX_UPLOAD_BYTES + 1,
    });
    assert.equal(tooLarge.ok, false);

    const nonImage = validateImageFile({
      name: "malware.apk",
      type: "application/vnd.android.package-archive",
      size: 1024,
    });
    assert.equal(nonImage.ok, false);
  });

  it("computes bounded aspect-ratio dimensions without upscaling or zeroing", () => {
    assert.deepEqual(computeTargetDimensions(4000, 3000, 1024), { width: 1024, height: 768 });
    assert.deepEqual(computeTargetDimensions(600, 400, 1024), { width: 600, height: 400 });
    assert.deepEqual(computeTargetDimensions(10000, 10, 100), { width: 100, height: 1 });
    assert.equal(computeTargetDimensions(0, 500, 1024), null);
    assert.equal(computeTargetDimensions(Number.NaN, 500, 1024), null);
  });
});
