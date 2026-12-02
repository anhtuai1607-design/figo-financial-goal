import test from "node:test";
import assert from "node:assert/strict";
import {
  computeAssistantMobileFrame,
  isKeyboardLikelyOpen,
  isTextEditableTarget,
} from "./mobile-viewport";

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

test("computeAssistantMobileFrame keeps chat composer flush above keyboard even when iOS Safari pans visualViewport", () => {
  const frame = computeAssistantMobileFrame({
    visualHeight: 395,
    visualOffsetTop: 280,
    headerHeight: 58,
  });
  assert.equal(frame.top, 344);
  assert.equal(frame.height, 325);
  // Bottom of frame aligns just 6px above visual viewport bottom (280 + 395 = 675)
  assert.equal(frame.top + frame.height, 669);

  const zeroOffset = computeAssistantMobileFrame({
    visualHeight: 420,
    visualOffsetTop: -10,
    headerHeight: 58,
  });
  assert.equal(zeroOffset.top, 64);
  assert.equal(zeroOffset.height, 350);
});
