import { useEffect, useState } from "react";

const TEXT_INPUT_TYPES = new Set([
  "",
  "text",
  "search",
  "email",
  "password",
  "tel",
  "url",
  "number",
]);

export function isTextEditableTarget(
  el: {
    tagName?: string;
    getAttribute?: (name: string) => string | null;
    isContentEditable?: boolean;
  } | null,
): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = (el.tagName ?? "").toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const type = (el.getAttribute?.("type") ?? "").toLowerCase();
    return TEXT_INPUT_TYPES.has(type);
  }
  return false;
}

export function isKeyboardLikelyOpen(params: {
  baselineHeight: number;
  currentVisualHeight: number;
  hasEditableFocus: boolean;
  isCompactViewport: boolean;
}): boolean {
  const { baselineHeight, currentVisualHeight, hasEditableFocus, isCompactViewport } = params;
  if (!isCompactViewport) return false;
  if (baselineHeight > 0 && currentVisualHeight > 0 && baselineHeight - currentVisualHeight > 120) {
    return true;
  }
  return hasEditableFocus;
}

export function computeAssistantMobileFrame(params: {
  visualHeight: number;
  visualOffsetTop: number;
  headerHeight: number;
}): { top: number; height: number } {
  const safeOffsetTop = Math.max(0, Math.round(params.visualOffsetTop));
  const safeHeaderHeight = Math.max(44, Math.round(params.headerHeight));
  const topGap = 6;
  const bottomGap = 6;
  const available = Math.round(params.visualHeight) - safeHeaderHeight - topGap - bottomGap;
  return {
    top: safeOffsetTop + safeHeaderHeight + topGap,
    height: Math.max(200, available),
  };
}

export function useMobileViewport() {
  const [state, setState] = useState<{
    keyboardOpen: boolean;
    visualHeight: number | null;
    visualOffsetTop: number;
    isCompactViewport: boolean;
  }>({
    keyboardOpen: false,
    visualHeight: null,
    visualOffsetTop: 0,
    isCompactViewport: false,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    let baselineHeight = window.innerHeight;
    let lastOrientationWidth = window.innerWidth;
    let focusTimerShort: ReturnType<typeof setTimeout> | undefined;
    let focusTimerLong: ReturnType<typeof setTimeout> | undefined;

    const compute = () => {
      const w = window.innerWidth;
      if (Math.abs(w - lastOrientationWidth) > 40) {
        lastOrientationWidth = w;
        baselineHeight = window.innerHeight;
      } else if (window.innerHeight > baselineHeight) {
        baselineHeight = window.innerHeight;
      }

      const vv = window.visualViewport;
      const visualHeight = vv ? Math.round(vv.height) : window.innerHeight;
      const visualOffsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      const isCompactViewport = w < 1024;
      const hasEditableFocus = isTextEditableTarget(document.activeElement as HTMLElement | null);

      const keyboardOpen = isKeyboardLikelyOpen({
        baselineHeight,
        currentVisualHeight: visualHeight,
        hasEditableFocus,
        isCompactViewport,
      });

      setState((prev) =>
        prev.keyboardOpen === keyboardOpen &&
        prev.visualHeight === visualHeight &&
        prev.visualOffsetTop === visualOffsetTop &&
        prev.isCompactViewport === isCompactViewport
          ? prev
          : { keyboardOpen, visualHeight, visualOffsetTop, isCompactViewport },
      );
    };

    const onFocusChange = () => {
      clearTimeout(focusTimerShort);
      clearTimeout(focusTimerLong);
      compute();
      focusTimerShort = setTimeout(compute, 90);
      focusTimerLong = setTimeout(compute, 260);
    };

    compute();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", compute);
    vv?.addEventListener("scroll", compute);
    window.addEventListener("resize", compute);
    window.addEventListener("scroll", compute, { passive: true });
    document.addEventListener("focusin", onFocusChange);
    document.addEventListener("focusout", onFocusChange);

    return () => {
      clearTimeout(focusTimerShort);
      clearTimeout(focusTimerLong);
      vv?.removeEventListener("resize", compute);
      vv?.removeEventListener("scroll", compute);
      window.removeEventListener("resize", compute);
      window.removeEventListener("scroll", compute);
      document.removeEventListener("focusin", onFocusChange);
      document.removeEventListener("focusout", onFocusChange);
    };
  }, []);

  return state;
}
