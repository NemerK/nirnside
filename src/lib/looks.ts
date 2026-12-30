/**
 * The looks, and the one rule for links they share: an address from another
 * look opens this look's page for the same thing, so a click never drops
 * the reader into a different look.
 *
 * Orrery, Lorebook, Inkwash, Aether and the looks after them keep Party's address layout under
 * their own root, so an Atlas address goes through Party's map first and a Party
 * address only changes prefix.
 */
import { toPartyHref } from "@/lib/party/links";

/** Every look's switcher lists these. */
export const LOOKS = [
  { id: "prism", label: "Prism", href: "/prism", blurb: "Aether's map and flying cards, with each character in their class's and role's own light" },
  { id: "aspect", label: "Aspect", href: "/aspect", blurb: "Each character in their class's and role's own light" },
  { id: "pulsar", label: "Pulsar", href: "/pulsar", blurb: "A ship's console in the void: a scanner over everything on a timer" },
  { id: "metro", label: "Metro", href: "/metro", blurb: "Nirnside as a transit system: lines, stations, departures; light and dark" },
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
/** The look somebody who has never chosen one opens in (owner, 29 December 2026: "Orrery is default for now"). */
export const DEFAULT_LOOK: LookId = "orrery";

/**
 * Which looks the Look menu offers (owner, 29 December 2026: the player
 * picks "which themes you want in your selection tab"; Orrery and Aether
 * by default, the older ones kept in Settings; Aspect is the third since
 * 30 December 2026, in the place Pulsar had for a day, and Prism, the two
 * of them as one, the fourth: "as a fourth thingy, rather than replacing
 * any, so we have leeway to change or cancel"). Each is one of the
 * player's yes-or-no choices (`lib/prefs/list.ts`), named by `menuPref`.
 * The look in use is always in its own menu, and every look can always be
 * opened from Settings, so none can be lost.
 */
export const menuPref = (id: LookId) => `menu${id[0].toUpperCase()}${id.slice(1)}`;
export const LOOKS_IN_MENU: Record<LookId, boolean> = { prism: true, aspect: true, pulsar: false, aether: true, orrery: true, metro: false, inkwash: false, lorebook: false, party: false, atlas: false };

/** The looks a menu shows: those chosen (the defaults until the choices are known), and always the one in use. */
export function looksInMenu(current: LookId, prefs: Readonly<Record<string, boolean>> | null): (typeof LOOKS)[number][] {
  return LOOKS.filter((l) => l.id === current || (prefs?.[menuPref(l.id)] ?? LOOKS_IN_MENU[l.id]));
}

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
