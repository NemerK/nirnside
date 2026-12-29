"use client";

import { useEffect } from "react";

/** The scope has opened by now (pulsar.css): its rings, then its spokes. */
const SCOPE_DRAWN_MS = 1300;

/**
 * The scope opens once a window. This marks the document when it has, so
 * coming back to the page shows the scope at once (as Orrery's dial does;
 * owner, December 2026: everything in an instant).
 */
export function ScopeDrawn() {
  useEffect(() => {
    if (document.documentElement.dataset.scopeDrawn) return;
    const drawn = () => {
      document.documentElement.dataset.scopeDrawn = "1";
    };
    const timer = window.setTimeout(drawn, SCOPE_DRAWN_MS);
    return () => {
      window.clearTimeout(timer);
      // Left before it finished: it has been seen starting, and is not started again.
      drawn();
    };
  }, []);
  return null;
}
