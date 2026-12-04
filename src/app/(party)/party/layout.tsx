import type { Metadata } from "next";
import localFont from "next/font/local";
import "../../party.css";
import { shellFrame } from "@/lib/party/shell";
import { PartyShell } from "@/components/party/party-shell";
import { Live } from "@/components/live";

// Bundled, not fetched: Nirnside has to work with no network at all.
const body = localFont({
  variable: "--font-party-body",
  display: "swap",
  src: [
    { path: "../../fonts/sora-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/sora-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/sora-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});
const display = localFont({
  variable: "--font-party-display",
  display: "swap",
  src: [{ path: "../../fonts/marcellus-latin-400-normal.woff2", weight: "400", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Nirnside — your party",
  description: "Your Elder Scrolls Online characters and account, out of game and on your own machine.",
};

/**
 * The Party look's own root layout. Only the light roster columns are read
 * here; each page loads the one character or account section it shows.
 */
export default function PartyLayout({ children }: { children: React.ReactNode }) {
  const { account, members, disabled } = shellFrame();
  return (
    <html lang="en" className={`party ${body.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full">
        <PartyShell account={account} members={members} disabled={disabled}>
          {children}
        </PartyShell>
        <Live />
      </body>
    </html>
  );
}
