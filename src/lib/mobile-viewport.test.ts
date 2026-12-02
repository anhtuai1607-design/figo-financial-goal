import test from "node:test";
import assert from "node:assert/strict";
import { isKeyboardLikelyOpen, isTextEditableTarget } from "./mobile-viewport";

test("isTextEditableTarget identifies text inputs and textareas cleanly", () => {
  assert.equal(isTextEditableTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isTextEditableTarget({ tagName: "INPUT", getAttribute: () => "text" }), true);
  assert.equal(isTextEditableTarget({ tagName: "INPUT", getAttribute: () => null }), true);
  assert.equal(isTextEditableTarget({ tagName: "INPUT", getAttribute: () => "checkbox" }), false);
  assert.equal(isTextEditableTarget({ tagName: "BUTTON" }), false);
  assert.equal(isTextEditableTarget(null), false);
});

test("isKeyboardLikelyOpen detects mobile keyboard via visualViewport shrink or focused text input", () => {
  assert.equal(
    isKeyboardLikelyOpen({
      baselineHeight: 844,
      currentVisualHeight: 500,
      hasEditableFocus: false,
      isCompactViewport: true,
    }),
    true,
  );
  assert.equal(
    isKeyboardLikelyOpen({
      baselineHeight: 844,
      currentVisualHeight: 844,
      hasEditableFocus: true,
      isCompactViewport: true,
    }),
    true,
  );
  assert.equal(
    isKeyboardLikelyOpen({
      baselineHeight: 844,
      currentVisualHeight: 844,
      hasEditableFocus: false,
      isCompactViewport: true,
    }),
    false,
  );
  assert.equal(
    isKeyboardLikelyOpen({
      baselineHeight: 900,
      currentVisualHeight: 600,
      hasEditableFocus: true,
      isCompactViewport: false,
    }),
    false,
  );
});
