/**
 * The looks, and the one rule for links they share: an address from another
 * look opens this look's page for the same thing, so a click never drops
 * the reader into a different look.
 *
 * Ledger, Orrery and Lorebook keep Party's address layout under their own
 * root, so an Atlas address goes through Party's map first and a Party
 * address only changes prefix.
 */
import { toPartyHref } from "@/lib/party/links";

/** Every look's switcher lists these. */
export const LOOKS = [
  { id: "lorebook", label: "Lorebook", href: "/lorebook", blurb: "Stone, iron and bronze: the game's own materials" },
  { id: "orrery", label: "Orrery", href: "/orrery", blurb: "The night sky: your account in motion" },
  { id: "ledger", label: "Ledger", href: "/ledger", blurb: "Calm and tabular; follows Windows light and dark" },
  { id: "party", label: "Party", href: "/party", blurb: "Character first, night plum" },
  { id: "atlas", label: "Atlas", href: "/", blurb: "The original look" },
] as const;
export type LookId = (typeof LOOKS)[number]["id"];

/** The link mapper for a look rooted at `root` ("/ledger"). */
export function lookHref(root: string): (href: string) => string {
  return (href) => {
    if (href === root || href.startsWith(`${root}/`) || href.startsWith(`${root}?`)) return href;
    const party = toPartyHref(href);
    if (party === "/party" || party.startsWith("/party/") || party.startsWith("/party?") || party.startsWith("/party#")) {
      return `${root}${party.slice("/party".length)}`;
    }
    return href;
  };
}
