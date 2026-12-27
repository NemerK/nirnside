"use client";

import { AlertTriangle, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

/**
 * In every look's frame, when the save file on disk could not be read
 * (lib/db/health.ts: latestRead), or was read but has lost characters a
 * kept copy describes (keptNow): a small notice in the corner that says so
 * and leads to Setup, where Data health says what to do. Without it the
 * pages simply go on showing the save before, and nothing tells the player
 * why a logout changed nothing.
 *
 * It stands under the frame's top strip, clear of Orrery's dock and of
 * the rails, and not on Setup itself. It can be put away; it comes back
 * when the file is tried again and still cannot be read (`at` is that try).
 */
export function SaveUnread({ kind, at }: { kind: "cut" | "unread" | "fewer"; at: number }) {
  const [away, setAway] = useState<number | null>(null);
  const onSetup = /\/setup$/.test(usePathname() ?? "");
  if (away === at || onSetup) return null;
  return (
    <aside
      role="status"
      className="fixed right-4 top-[4.75rem] z-[70] flex w-[min(22rem,calc(100vw-2rem))] items-start gap-2.5 rounded-lg border border-danger/50 bg-surface px-3.5 py-3 text-[13px] shadow-lg"
    >
      <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-fg">
          {kind === "cut" ? "Your last save was cut short" : kind === "fewer" ? "Your last save lost characters" : "Your last save could not be read"}
        </p>
        <p className="mt-0.5 text-fg-muted">
          {kind === "fewer"
            ? "The game started the addon from nothing. Nirnside kept the save from before."
            : `${kind === "cut" ? "The game did not finish writing it. " : ""}Nirnside still shows the save before it.`}
        </p>
        <a href="/setup?s=data" className="mt-1 inline-block font-medium text-fg underline underline-offset-2">
          What to do
        </a>
      </div>
      <button
        type="button"
        onClick={() => setAway(at)}
        aria-label="Put this notice away"
        className="-mr-1 -mt-1 rounded p-1 text-fg-subtle hover:text-fg"
      >
        <X aria-hidden className="h-4 w-4" />
      </button>
    </aside>
  );
}
