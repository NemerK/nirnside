import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../../aspect.css";
import { shellFrame } from "@/lib/party/shell";
import { AspectShell } from "@/components/aspect/shell";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { Live } from "@/components/live";
import { officialRoles } from "@/lib/db/roles";
import { linesShown } from "@/lib/aspect/lines";
import { getPreferences } from "@/lib/prefs/store";

// Bundled, not fetched: Nirnside has to work with no network at all.
const text = localFont({
  variable: "--font-aspect-text",
  display: "swap",
  src: [{ path: "../../fonts/outfit-latin-wght-normal.woff2", weight: "100 900", style: "normal" }],
});
const display = localFont({
  variable: "--font-aspect-display",
  display: "swap",
  src: [{ path: "../../fonts/cinzel-latin-wght-normal.woff2", weight: "400 900", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — Aspect",
  description: "Your Elder Scrolls Online account, each character in their class's own light, out of game and on your own machine.",
};

export const viewport: Viewport = { themeColor: "#07080d" };

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** The Aspect look's root layout: the frame's roster read (lib/party/shell.ts), each character's role, the effects' setting and the reset clock for the readouts. Dark only. */
export default function AspectLayout({ children }: { children: React.ReactNode }) {
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const reset = account ? { at: nextEsoResetAt(currentUnix(), clock), hourUtc: dailyResetHourUtc(clock) } : null;
  const roles = safe(() => officialRoles(), {});
  const prefs = safe(() => getPreferences(), null);
  const ambient = prefs?.aspectAmbient ?? true;
  const lines = prefs ? linesShown(prefs) : "class";
  return (
    <html lang="en" className={`aspect ${text.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AspectShell account={account} members={members} roles={roles} ambient={ambient} lines={lines} disabled={disabled} reset={reset}>
          {children}
        </AspectShell>
        <Live />
      </body>
    </html>
  );
}
