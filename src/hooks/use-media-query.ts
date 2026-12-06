"use client";

import { useSyncExternalStore } from "react";

/**
 * Live result of a CSS media query. Returns `false` during SSR and the first
 * client render, so gate *optional* heavy UI with it (e.g. desktop-only charts)
 * rather than content that must be in the server HTML.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

/** Tailwind's `md` breakpoint: the desktop layout. */
export const DESKTOP_QUERY = "(min-width: 768px)";
