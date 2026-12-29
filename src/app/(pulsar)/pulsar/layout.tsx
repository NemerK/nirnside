import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../../pulsar.css";
import { shellFrame } from "@/lib/party/shell";
import { PulsarShell } from "@/components/pulsar/shell";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { Live } from "@/components/live";

// Bundled, not fetched: Nirnside has to work with no network at all.
const text = localFont({
  variable: "--font-pulsar-text",
  display: "swap",
  src: [{ path: "../../fonts/exo-2-latin-wght-normal.woff2", weight: "100 900", style: "normal" }],
});
const display = localFont({
  variable: "--font-pulsar-display",
  display: "swap",
  src: [{ path: "../../fonts/oxanium-latin-wght-normal.woff2", weight: "200 800", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — Pulsar",
  description: "Your Elder Scrolls Online account on a scope, out of game and on your own machine.",
};

export const viewport: Viewport = { themeColor: "#03060b" };

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** The Pulsar look's root layout: the frame's roster read (lib/party/shell.ts) and the reset clock for the readouts. Dark only: a console in the void. */
export default function PulsarLayout({ children }: { children: React.ReactNode }) {
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const reset = account ? { at: nextEsoResetAt(currentUnix(), clock), hourUtc: dailyResetHourUtc(clock) } : null;
  return (
    <html lang="en" className={`pulsar ${text.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        <PulsarShell account={account} members={members} disabled={disabled} reset={reset}>
          {children}
        </PulsarShell>
        <Live />
      </body>
    </html>
  );
}
