/** Pure math helpers for the seamless infinite Netflix-style feature reel. */

export const MAX_FRAME_DT = 0.05;

/** Clamp frame delta so tab switching or mobile sleep never causes a sudden jump. */
export function clampFrameDelta(dtMs: number): number {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return 0;
  return Math.min(MAX_FRAME_DT, dtMs / 1000);
}

/** Wrap scroll offset cleanly inside [0, loopWidth) without resetting or snapping. */
export function wrapReelOffset(offset: number, loopWidth: number): number {
  if (!Number.isFinite(offset) || !Number.isFinite(loopWidth) || loopWidth <= 0) {
    return 0;
  }
  const mod = offset % loopWidth;
  return mod < 0 ? mod + loopWidth : mod;
}

/** Decay horizontal drag release momentum smoothly toward zero. */
export function stepReelMomentum(
  velocityPxPerSec: number,
  dtSeconds: number,
  damping = 6.5,
): number {
  if (!Number.isFinite(velocityPxPerSec) || !Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return 0;
  }
  const next = velocityPxPerSec * Math.exp(-damping * dtSeconds);
  return Math.abs(next) < 8 ? 0 : next;
}
