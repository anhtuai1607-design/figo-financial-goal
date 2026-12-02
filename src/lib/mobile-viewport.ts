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

export function useMobileViewport() {
  const [state, setState] = useState<{ keyboardOpen: boolean; visualHeight: number | null }>({
    keyboardOpen: false,
    visualHeight: null,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    let baselineHeight = window.innerHeight;
    let lastOrientationWidth = window.innerWidth;
    let focusTimer: ReturnType<typeof setTimeout> | undefined;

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
      const isCompactViewport = w < 1024;
      const hasEditableFocus = isTextEditableTarget(document.activeElement as HTMLElement | null);

      const keyboardOpen = isKeyboardLikelyOpen({
        baselineHeight,
        currentVisualHeight: visualHeight,
        hasEditableFocus,
        isCompactViewport,
      });

      setState((prev) =>
        prev.keyboardOpen === keyboardOpen && prev.visualHeight === visualHeight
          ? prev
          : { keyboardOpen, visualHeight },
      );
    };

    const onFocusChange = () => {
      clearTimeout(focusTimer);
      compute();
      // Recheck after iOS keyboard animation settles
      focusTimer = setTimeout(compute, 120);
    };

    compute();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", compute);
    window.addEventListener("resize", compute);
    document.addEventListener("focusin", onFocusChange);
    document.addEventListener("focusout", onFocusChange);

    return () => {
      clearTimeout(focusTimer);
      vv?.removeEventListener("resize", compute);
      window.removeEventListener("resize", compute);
      document.removeEventListener("focusin", onFocusChange);
      document.removeEventListener("focusout", onFocusChange);
    };
  }, []);

  return state;
}
