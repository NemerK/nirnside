import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../../orrery.css";
import { shellFrame } from "@/lib/party/shell";
import { OrreryShell } from "@/components/orrery/shell";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";

// Bundled, not fetched: Nirnside has to work with no network at all.
const body = localFont({
  variable: "--font-orrery-body",
  display: "swap",
  src: [{ path: "../../fonts/figtree-latin-wght-normal.woff2", weight: "300 900", style: "normal" }],
});
const display = localFont({
  variable: "--font-orrery-display",
  display: "swap",
  src: [
    { path: "../../fonts/bodoni-moda-latin-opsz-normal.woff2", weight: "400 900", style: "normal" },
    { path: "../../fonts/bodoni-moda-latin-opsz-italic.woff2", weight: "400 900", style: "italic" },
  ],
});

export const metadata: Metadata = {
  title: "Nirnside — Orrery",
  description: "Your Elder Scrolls Online account in motion, out of game and on your own machine.",
};

export const viewport: Viewport = { themeColor: "#05070f" };

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** The Orrery look's root layout: the frame's roster read (lib/party/shell.ts) and the reset clock for the strip. */
export default function OrreryLayout({ children }: { children: React.ReactNode }) {
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const now = currentUnix();
  const reset = account ? { at: nextEsoResetAt(now, clock), hourUtc: dailyResetHourUtc(clock) } : null;
  return (
    <html lang="en" className={`orrery ${body.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        <OrreryShell account={account} members={members} disabled={disabled} reset={reset}>
          {children}
        </OrreryShell>
      </body>
    </html>
  );
}
