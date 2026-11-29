import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../../lorebook.css";
import { shellFrame } from "@/lib/party/shell";
import { motionCharacters } from "@/lib/party/data";
import { LorebookShell, type LorebookStatus } from "@/components/lorebook/shell";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { idleSlots } from "@/lib/game/research";
import { presentResearch } from "@/lib/knowledge/present";
import { readSky } from "@/lib/orrery/events";

// Bundled, not fetched: Nirnside has to work with no network at all.
const body = localFont({
  variable: "--font-lore-body",
  display: "swap",
  src: [
    { path: "../../fonts/vollkorn-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "../../fonts/vollkorn-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
});
const display = localFont({
  variable: "--font-lore-display",
  display: "swap",
  src: [
    { path: "../../fonts/im-fell-english-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/im-fell-english-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
});

export const metadata: Metadata = {
  title: "Nirnside — Lorebook",
  description: "Your Elder Scrolls Online account as a bound book, out of game and on your own machine.",
};

// The window's chrome matches the binding.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2b1b15" },
    { media: "(prefers-color-scheme: dark)", color: "#120d0a" },
  ],
};

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/**
 * The Lorebook look's root layout: the frame's roster read
 * (lib/party/shell.ts), the reset clock, and the two counts the binding
 * shows on every page (timers that ran out, research slots idle).
 */
export default function LorebookLayout({ children }: { children: React.ReactNode }) {
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const now = currentUnix();
  const reset = account ? { at: nextEsoResetAt(now, clock), hourUtc: dailyResetHourUtc(clock) } : null;
  const status: LorebookStatus | null = account
    ? safe(() => {
        const moving = motionCharacters();
        return {
          ready: readSky(moving, now, clock, () => "").ready.length,
          idle: moving.reduce((n, c) => n + presentResearch(c.research).crafts.reduce((m, cr) => m + idleSlots(cr), 0), 0),
        };
      }, null)
    : null;
  return (
    <html lang="en" className={`lorebook ${body.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        <LorebookShell account={account} members={members} disabled={disabled} reset={reset} status={status}>
          {children}
        </LorebookShell>
      </body>
    </html>
  );
}
