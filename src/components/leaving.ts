"use client";

import { useLayoutEffect, type RefObject } from "react";
import { leaveBehind } from "@/lib/ui/leave";

/**
 * Give whatever `ref` holds a way out: when it is taken off the page, a copy
 * of it plays its leaving (lib/ui/leave.ts). `shown` is for a thing that
 * stays mounted and only stops being drawn (the search).
 */
export function useLeaving(ref: RefObject<HTMLElement | null>, shown = true): void {
  useLayoutEffect(() => {
    if (!shown) return;
    const node = ref.current;
    // Where it stands is noted now: by the time this is undone it may already be off the page (it is still whole, and a copy of it as it stood can be made).
    const home = node?.parentElement ?? null;
    return () => leaveBehind(node, home);
  }, [ref, shown]);
}
