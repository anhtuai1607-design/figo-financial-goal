import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canAttemptAutoReload,
  hasNewBuildVersion,
  isChunkLoadError,
  shouldDeferAutoUpdate,
} from "./app-updater";

describe("app-updater", () => {
  it("detects new production build versions while ignoring dev or matching IDs", () => {
    assert.equal(hasNewBuildVersion("dev", "abc123"), false);
    assert.equal(hasNewBuildVersion("abc123", "dev"), false);
    assert.equal(hasNewBuildVersion("abc123", "abc123"), false);
    assert.equal(hasNewBuildVersion("abc123", ""), false);
    assert.equal(hasNewBuildVersion("abc123", null), false);
    assert.equal(hasNewBuildVersion("abc123", "def456"), true);
  });

  it("identifies stale Vite/Safari dynamic chunk errors accurately", () => {
    assert.equal(
      isChunkLoadError(
        new TypeError("Failed to fetch dynamically imported module: /assets/index.js"),
      ),
      true,
    );
    assert.equal(isChunkLoadError("Importing a module script failed."), true);
    assert.equal(isChunkLoadError(new Error("ChunkLoadError: Loading chunk 12 failed")), true);
    assert.equal(isChunkLoadError(new Error("Regular validation error")), false);
  });

  it("enforces reload cooldown and defers updates while user is typing or in a dialog", () => {
    assert.equal(canAttemptAutoReload(null, 20_000), true);
    assert.equal(canAttemptAutoReload(10_000, 15_000, 15_000), false);
    assert.equal(canAttemptAutoReload(10_000, 26_000, 15_000), true);

    assert.equal(shouldDeferAutoUpdate({ hasOpenDialog: false, hasFocusedEditable: false }), false);
    assert.equal(shouldDeferAutoUpdate({ hasOpenDialog: true, hasFocusedEditable: false }), true);
    assert.equal(shouldDeferAutoUpdate({ hasOpenDialog: false, hasFocusedEditable: true }), true);
    assert.equal(
      shouldDeferAutoUpdate({
        hasOpenDialog: false,
        hasFocusedEditable: false,
        hasInFlightRequest: true,
      }),
      true,
    );
  });
});
