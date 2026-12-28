/**
 * Where you are in Aether, and how you get from one place to another.
 *
 * Aether is the look that is felt in the moving (owner, 28 December 2026:
 * "when I said OS I don't mean the look, more so the feel when navigating
 * stuff"; of zooming, one big map and a stack of cards he picked all three,
 * "go wild"). So every address is a **place** with a depth:
 *
 *   0  the map: every part of Nirnside as a tile, seen from above
 *   1  a part (Roster, Dailies, the Library)
 *   2  something inside a part (one character, the Library's sets)
 *   3  something inside that (one set)
 *
 * and a **move** is decided by the two places alone, whatever caused it (a
 * click, a key, the search, the browser's back): going deeper dives in,
 * going up comes back out, a neighbour glides in from its side. That is
 * what makes it feel like one space: the same two places always move the
 * same way. Pure, so it can be tested; the engine
 * (components/aether/engine.ts) only draws what this decides.
 */

export const MAP = "/aether";

export interface Place {
  /** The place's own address: tabs and views inside it share it. */
  key: string;
  depth: number;
  /** The place one level up; null for the map. */
  parent: string | null;
  /** The part of Nirnside it belongs to, as its depth-1 address; null for the map. */
  root: string | null;
}

/** Settings is its own space with its own way in (docs/NIRNSIDE.md §7): nothing flies there. */
export const SETTINGS = "/aether/setup";

export function placeOf(pathname: string): Place {
  const clean = (pathname.split(/[?#]/)[0] || "").replace(/\/+$/, "");
  const parts = clean.split("/").filter(Boolean);
  if (parts[0] !== "aether" || parts.length === 1) return { key: MAP, depth: 0, parent: null, root: null };
  // A character is one place whatever tab of theirs is open, and stands on the roster.
  if (parts[1] === "c" && parts[2]) return { key: `/aether/c/${parts[2]}`, depth: 2, parent: "/aether/characters", root: "/aether/characters" };
  const depth = parts.length - 1;
  return {
    key: `/${parts.join("/")}`,
    depth,
    parent: depth === 1 ? MAP : `/${parts.slice(0, -1).join("/")}`,
    root: `/aether/${parts[1]}`,
  };
}

/** Every place above this one, from the map down to its parent. */
export function ancestors(place: Place): string[] {
  const up: string[] = [];
  let at = place.parent;
  while (at) {
    up.unshift(at);
    at = placeOf(at).parent;
  }
  return up;
}

export type Move =
  /** The same place: a tab or a view inside it. Nothing flies. */
  | "stay"
  /** From the map into a place: the map is dived into. */
  | "open"
  /** Back out to the map: the place shrinks into its tile. */
  | "close"
  /** Deeper, from a place into something inside it. */
  | "push"
  /** Back up to a place above. */
  | "pop"
  /** To a neighbour on the same level. */
  | "glide"
  /** Anywhere else (the search, a link across parts). */
  | "leap";

export function moveBetween(from: Place, to: Place): Move {
  if (from.key === to.key) return "stay";
  if (to.depth === 0) return "close";
  if (from.depth === 0) return "open";
  if (ancestors(from).includes(to.key)) return "pop";
  if (ancestors(to).includes(from.key)) return "push";
  if (from.parent === to.parent) return "glide";
  return "leap";
}

/**
 * Which side a neighbour comes from: 1 from the right, -1 from the left.
 * `order` is the neighbours as they stand side by side (the parts as the
 * map lists them, the roster's characters); a place it does not know comes
 * from the right.
 */
export function glideSide(from: Place, to: Place, order: readonly string[]): 1 | -1 {
  const a = order.indexOf(from.key);
  const b = order.indexOf(to.key);
  if (a < 0 || b < 0) return 1;
  return b < a ? -1 : 1;
}

/** The neighbours of a place in `order`: who stands to its left and to its right. */
export function neighbours(key: string, order: readonly string[]): { left: string | null; right: string | null } {
  const at = order.indexOf(key);
  if (at < 0) return { left: null, right: null };
  return { left: order[at - 1] ?? null, right: order[at + 1] ?? null };
}

/** How many places the cards remember. */
export const CARDS_KEPT = 8;

/**
 * The cards: the places opened lately, newest last, each once. The map is
 * not a card (it is what the cards lie on), and neither is Settings.
 */
export function withCard(cards: readonly string[], key: string): string[] {
  if (key === MAP || key === SETTINGS) return [...cards];
  return [...cards.filter((k) => k !== key), key].slice(-CARDS_KEPT);
}

/** A name for a place nobody has named: its last word, as a title. */
export function placeWord(key: string): string {
  const last = decodeURIComponent(key.split("/").filter(Boolean).pop() ?? "");
  const words = last.replace(/[-_]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Nirnside";
}
