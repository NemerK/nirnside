import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import "../../aether.css";
import { AetherMap } from "@/components/aether/map";
import { AetherShell } from "@/components/aether/shell";
import { Live } from "@/components/live";
import { AETHER_MODE_COOKIE, AETHER_MODE_SCRIPT, aetherMode } from "@/lib/aether/mode";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { shellFrame } from "@/lib/party/shell";

// Bundled, not fetched: Nirnside has to work with no network at all.
// Red Hat Display for names, titles and figures; Red Hat Text to read (see aether.css).
const display = localFont({
  variable: "--font-aether-display",
  display: "swap",
  src: [{ path: "../../fonts/red-hat-display-latin-wght-normal.woff2", weight: "300 900", style: "normal" }],
});
const text = localFont({
  variable: "--font-aether-text",
  display: "swap",
  src: [{ path: "../../fonts/red-hat-text-latin-wght-normal.woff2", weight: "300 700", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — Aether",
  description: "Your Elder Scrolls Online account as one space you move through: a map to dive into, cards that fly, in light and in dark, on your own machine.",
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
 * The Aether look's root layout: the frame's roster read (lib/party/shell.ts),
 * the reset clock, the map that lies under every card, and light or dark. A chosen mode is drawn by the server;
 * "auto" is settled before the first paint by a line in the head.
 */
export default async function AetherLayout({ children }: { children: React.ReactNode }) {
  const mode = aetherMode((await cookies()).get(AETHER_MODE_COOKIE)?.value);
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const reset = account ? { at: nextEsoResetAt(currentUnix(), clock), hourUtc: dailyResetHourUtc(clock) } : null;
  return (
    <html lang="en" className={`aether ${display.variable} ${text.variable} h-full antialiased`} data-mode={mode === "auto" ? undefined : mode} suppressHydrationWarning>
      <head>{mode === "auto" ? <script dangerouslySetInnerHTML={{ __html: AETHER_MODE_SCRIPT }} /> : null}</head>
      <body className="min-h-full">
        <AetherShell account={account} members={members} disabled={disabled} reset={reset} mode={mode} map={<AetherMap />}>
          {children}
        </AetherShell>
        <Live />
      </body>
    </html>
  );
}
