import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clampFrameDelta, MAX_FRAME_DT, stepReelMomentum, wrapReelOffset } from "./reel-math";

describe("reel-math", () => {
  it("clamps large or invalid frame deltas so background tabs never cause jumps", () => {
    assert.equal(clampFrameDelta(16), 0.016);
    assert.equal(clampFrameDelta(5000), MAX_FRAME_DT);
    assert.equal(clampFrameDelta(-10), 0);
    assert.equal(clampFrameDelta(Number.NaN), 0);
  });

  it("wraps scroll offset seamlessly inside [0, loopWidth)", () => {
    assert.equal(wrapReelOffset(0, 1200), 0);
    assert.equal(wrapReelOffset(1250, 1200), 50);
    assert.equal(wrapReelOffset(-40, 1200), 1160);
    assert.equal(wrapReelOffset(2400, 1200), 0);
    assert.equal(wrapReelOffset(100, 0), 0);
  });

  it("decays momentum smoothly and snaps tiny velocities to zero", () => {
    const v1 = stepReelMomentum(300, 0.016);
    assert.ok(v1 < 300 && v1 > 200);
    const vTiny = stepReelMomentum(5, 0.1);
    assert.equal(vTiny, 0);
    assert.equal(stepReelMomentum(100, 0), 0);
  });
});
