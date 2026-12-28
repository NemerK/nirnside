/**
 * The looks, and the one rule for links they share: an address from another
 * look opens this look's page for the same thing, so a click never drops
 * the reader into a different look.
 *
 * Orrery, Lorebook, Inkwash and Aether keep Party's address layout under
 * their own root, so an Atlas address goes through Party's map first and a Party
 * address only changes prefix.
 */
import { toPartyHref } from "@/lib/party/links";

/** Every look's switcher lists these. */
export const LOOKS = [
  { id: "aether", label: "Aether", href: "/aether", blurb: "One space to move through: a map to dive into, cards that fly; light and dark" },
  { id: "inkwash", label: "Inkwash", href: "/inkwash", blurb: "Ink on paper, easy on the eyes: light and dark" },
  { id: "lorebook", label: "Lorebook", href: "/lorebook", blurb: "Stone, iron and bronze: the game's own materials" },
  { id: "orrery", label: "Orrery", href: "/orrery", blurb: "The night sky: your account in motion" },
  { id: "party", label: "Party", href: "/party", blurb: "Character first, night plum" },
  { id: "atlas", label: "Atlas", href: "/", blurb: "The original look" },
] as const;
export type LookId = (typeof LOOKS)[number]["id"];

/** The looks that live under an address of their own ("/orrery/…"): every one but Atlas, whose pages stand at the root. */
export const LOOK_ROOTS: readonly string[] = LOOKS.filter((l) => l.id !== "atlas").map((l) => l.id);

/**
 * The remembered look, as a cookie: `next.config.ts` reads it to redirect
 * the front door before a page is drawn. The database keeps the same
 * answer (`lib/db/look.ts`) for a browser that has lost the cookie.
 */
export const LOOK_COOKIE = "nirnside-look";

export function isLookId(value: unknown): value is LookId {
  return typeof value === "string" && LOOKS.some((l) => l.id === value);
}

/**
 * Where the app's own front door ("/", which is Atlas's home and what the
 * launcher opens) should send someone whose look is `look`: that look's
 * home, or null to stay (Atlas, or no look chosen yet).
 */
export function lookFrontDoor(look: LookId | null): string | null {
  if (!look || look === "atlas") return null;
  return LOOKS.find((l) => l.id === look)?.href ?? null;
}

/** The link mapper for a look rooted at `root` ("/orrery"). */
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
