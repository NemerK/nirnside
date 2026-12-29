import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import "../../metro.css";
import { MetroShell } from "@/components/metro/shell";
import { Live } from "@/components/live";
import { METRO_MODE_COOKIE, METRO_MODE_SCRIPT, metroMode } from "@/lib/metro/mode";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { shellFrame } from "@/lib/party/shell";

// Bundled, not fetched: Nirnside has to work with no network at all.
// Overpass for everything: a face drawn from the alphabet of road signs (see metro.css).
const sign = localFont({
  variable: "--font-metro-text",
  display: "swap",
  src: [{ path: "../../fonts/overpass-latin-wght-normal.woff2", weight: "100 900", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — Metro",
  description: "Your Elder Scrolls Online account as a transit system: lines, stations and a departure board, in light and in dark, on your own machine.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8ebf2" },
    { media: "(prefers-color-scheme: dark)", color: "#12141a" },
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
 * The Metro look's root layout: the frame's roster read (lib/party/shell.ts),
 * the reset clock, and light or dark. A chosen mode is drawn by the server;
 * "auto" is settled before the first paint by a line in the head.
 */
export default async function MetroLayout({ children }: { children: React.ReactNode }) {
  const mode = metroMode((await cookies()).get(METRO_MODE_COOKIE)?.value);
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const reset = account ? { at: nextEsoResetAt(currentUnix(), clock), hourUtc: dailyResetHourUtc(clock) } : null;
  return (
    <html lang="en" className={`metro ${sign.variable} h-full antialiased`} data-mode={mode === "auto" ? undefined : mode} suppressHydrationWarning>
      <head>{mode === "auto" ? <script dangerouslySetInnerHTML={{ __html: METRO_MODE_SCRIPT }} /> : null}</head>
      <body className="min-h-full">
        <MetroShell account={account} members={members} disabled={disabled} reset={reset} mode={mode}>
          {children}
        </MetroShell>
        <Live />
      </body>
    </html>
  );
}
