import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../../ledger.css";
import { shellFrame } from "@/lib/party/shell";
import { LedgerShell } from "@/components/ledger/shell";

// Bundled, not fetched: Nirnside has to work with no network at all.
const body = localFont({
  variable: "--font-ledger-body",
  display: "swap",
  src: [{ path: "../../fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2", weight: "200 800", style: "normal" }],
});
const display = localFont({
  variable: "--font-ledger-display",
  display: "swap",
  src: [{ path: "../../fonts/literata-latin-opsz-normal.woff2", weight: "200 900", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — Ledger",
  description: "Your Elder Scrolls Online characters and account, out of game and on your own machine.",
};

// The browser chrome follows the page: paper by day, graphite by night.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8f7" },
    { media: "(prefers-color-scheme: dark)", color: "#1b201f" },
  ],
};

/**
 * The Ledger look's own root layout. Like Party's, it reads only the light
 * roster columns (lib/party/shell.ts); each page loads what it shows.
 */
export default function LedgerLayout({ children }: { children: React.ReactNode }) {
  const { account, members, disabled } = shellFrame();
  return (
    <html lang="en" className={`ledger ${body.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        <LedgerShell account={account} members={members} disabled={disabled}>
          {children}
        </LedgerShell>
      </body>
    </html>
  );
}
