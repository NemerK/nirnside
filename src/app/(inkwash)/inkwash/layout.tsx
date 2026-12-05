import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import "../../inkwash.css";
import { InkwashShell } from "@/components/inkwash/shell";
import { Live } from "@/components/live";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { INKWASH_MODE_COOKIE, INKWASH_MODE_SCRIPT, inkwashMode } from "@/lib/inkwash/mode";
import { shellFrame } from "@/lib/party/shell";

// Bundled, not fetched: Nirnside has to work with no network at all.
// One family for everything: Atkinson Hyperlegible Next (see inkwash.css).
const face = localFont({
  variable: "--font-inkwash",
  display: "swap",
  src: [{ path: "../../fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2", weight: "200 800", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — Inkwash",
  description: "Your Elder Scrolls Online account in a look made to be easy on the eyes, in light and in dark, on your own machine.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eff1eb" },
    { media: "(prefers-color-scheme: dark)", color: "#141b18" },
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
 * The Inkwash look's root layout: the frame's roster read (lib/party/shell.ts),
 * the reset clock, and light or dark. A chosen mode is drawn by the server;
 * "auto" is settled before the first paint by a line in the head.
 */
export default async function InkwashLayout({ children }: { children: React.ReactNode }) {
  const mode = inkwashMode((await cookies()).get(INKWASH_MODE_COOKIE)?.value);
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const reset = account ? { at: nextEsoResetAt(currentUnix(), clock), hourUtc: dailyResetHourUtc(clock) } : null;
  return (
    <html lang="en" className={`inkwash ${face.variable} h-full antialiased`} data-mode={mode === "auto" ? undefined : mode} suppressHydrationWarning>
      <head>{mode === "auto" ? <script dangerouslySetInnerHTML={{ __html: INKWASH_MODE_SCRIPT }} /> : null}</head>
      <body className="min-h-full">
        <InkwashShell account={account} members={members} disabled={disabled} reset={reset} mode={mode}>
          {children}
        </InkwashShell>
        <Live />
      </body>
    </html>
  );
}
