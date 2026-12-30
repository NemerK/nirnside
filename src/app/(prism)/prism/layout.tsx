import type { CSSProperties } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../../prism.css";
import { AetherMap } from "@/components/aether/map";
import { AetherShell } from "@/components/aether/shell";
import { AspectFrameProvider } from "@/components/aspect/frame";
import { Live } from "@/components/live";
import { ASPECT_LIGHT, aspectClass } from "@/lib/aspect/classes";
import { resetClock } from "@/lib/db/game-knowledge";
import { officialRoles } from "@/lib/db/roles";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { shellFrame } from "@/lib/party/shell";
import { linesShown } from "@/lib/aspect/lines";
import { getPreferences } from "@/lib/prefs/store";
import { PRISM_ROOT } from "@/lib/prism/links";

// Bundled, not fetched: Nirnside has to work with no network at all.
// Aether's two faces for everything, and Cinzel for one thing: a character's name on their stage (see prism.css).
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
const cinzel = localFont({
  variable: "--font-aspect-display",
  display: "swap",
  src: [{ path: "../../fonts/cinzel-latin-wght-normal.woff2", weight: "400 900", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — Prism",
  description: "Your Elder Scrolls Online account as one space you move through, each character in their class's own light, on your own machine.",
};

export const viewport: Viewport = { themeColor: "#12141a" };

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/**
 * The Prism look's root layout. Prism is two looks as one (owner, 30
 * December 2026): Aether's frame, map and flights, and Aspect's stage on a
 * character's card. So this is Aether's layout at Prism's addresses, with
 * what the stage needs beside it: each character's role, the effects'
 * setting, and each character's class light for the field behind their
 * card. The document is Aether's (`aether`) and Prism's (`prism`) at once,
 * so everything Aether's stylesheet says holds, and prism.css adds to it.
 * Dark only, as Aspect is: a class's light needs the dark.
 */
export default function PrismLayout({ children }: { children: React.ReactNode }) {
  const { account, members, disabled } = shellFrame();
  const clock = safe(() => resetClock(account?.region === "NA" ? "NA" : "EU"), "EU" as const);
  const reset = account ? { at: nextEsoResetAt(currentUnix(), clock), hourUtc: dailyResetHourUtc(clock) } : null;
  const roles = safe(() => officialRoles(), {});
  const prefs = safe(() => getPreferences(), null);
  const ambient = prefs?.aspectAmbient ?? true;
  const lines = prefs ? linesShown(prefs) : "class";
  const lights: Record<string, { a: string; b: string }> = {};
  for (const m of members) {
    const cls = aspectClass(m.className);
    if (cls) lights[m.id] = ASPECT_LIGHT[cls];
  }
  return (
    <html lang="en" className={`aether prism ${display.variable} ${text.variable} ${cinzel.variable} h-full antialiased`} data-mode="dark" style={{ colorScheme: "dark" } as CSSProperties}>
      <body className="min-h-full">
        <AetherShell account={account} members={members} disabled={disabled} reset={reset} mode={null} look="prism" lights={lights} map={<AetherMap root={PRISM_ROOT} />}>
          <AspectFrameProvider members={members} roles={roles} ambient={ambient} lines={lines}>
            {children}
          </AspectFrameProvider>
        </AetherShell>
        <Live />
      </body>
    </html>
  );
}
