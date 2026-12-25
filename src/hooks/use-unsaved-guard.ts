"use client";

import { useCallback, useEffect } from "react";

const MESSAGE = "¿Descartar los cambios sin guardar?";

/**
 * Protects typed text: warns on reload/close and on in-app link clicks while dirty.
 * Returns a check for explicit cancels (pass it to Modal's onRequestClose).
 */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || link.getAttribute("href")!.startsWith("#")) return;
      if (!window.confirm(MESSAGE)) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
  return useCallback(() => !dirty || window.confirm(MESSAGE), [dirty]);
}
