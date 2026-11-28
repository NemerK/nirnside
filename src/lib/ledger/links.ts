/**
 * Ledger's one rule for links, like Party's (lib/party/links.ts): an address
 * from another look opens the Ledger page for the same thing, so a click
 * never drops the reader into a different look.
 *
 * Ledger keeps Party's address layout under /ledger, so an Atlas address
 * goes through Party's map first and a Party address only changes prefix.
 */
import { toPartyHref } from "@/lib/party/links";

export const LEDGER_ROOT = "/ledger";

export function toLedgerHref(href: string): string {
  if (href === LEDGER_ROOT || href.startsWith(`${LEDGER_ROOT}/`) || href.startsWith(`${LEDGER_ROOT}?`)) return href;
  const party = toPartyHref(href);
  if (party === "/party" || party.startsWith("/party/") || party.startsWith("/party?") || party.startsWith("/party#")) {
    return `${LEDGER_ROOT}${party.slice("/party".length)}`;
  }
  return href;
}

/** The three looks, and where each one starts. */
export const LOOKS = [
  { id: "ledger", label: "Ledger", href: "/ledger", blurb: "Calm and tabular; follows Windows light and dark" },
  { id: "party", label: "Party", href: "/party", blurb: "Character first, night plum" },
  { id: "atlas", label: "Atlas", href: "/", blurb: "The original look" },
] as const;
export type LookId = (typeof LOOKS)[number]["id"];
