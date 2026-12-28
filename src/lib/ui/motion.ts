/**
 * How the app moves (owner, 28 December 2026: Settings' animation style,
 * adopted by the rest of the app; "I don't mean change how Orrery looks,
 * just the animation style and how smooth it feels").
 *
 * Settings set the language: a highlight that glides from where you were to
 * where you are, a page that arrives from the side you moved towards, and
 * the things on it a beat apart. This file is the part of it that can be
 * decided without a browser: which way a page arrives, and the timings.
 * `components/motion.tsx` does the moving. Nothing here or there changes how
 * anything looks at rest.
 */

/** One menu or row of tabs on the page, and which of its links is the current one (-1: none). */
export interface NavMark {
  /** What tells this menu from the others: its label, and its place among menus of the same label. */
  key: string;
  index: number;
  /** Which way its links run. */
  axis: "x" | "y";
}

export interface Arrival {
  axis: "x" | "y";
  /** 1: moved towards the end of the menu (the page comes from below, or from the right); -1: towards its start; 0: nowhere a menu shows. */
  dir: 1 | -1 | 0;
  /** The menu that decided it, by its key; null where none did. */
  by: string | null;
}

/**
 * Which way the new page arrives: decided by the first menu, in the page's
 * own order, whose current link moved. The main menu comes first, so going
 * from one section to another wins over a row of tabs that changed with it;
 * moving between a character's tabs is decided by the tabs.
 */
export function arrivalFrom(before: NavMark[], after: NavMark[]): Arrival {
  for (const now of after) {
    const was = before.find((m) => m.key === now.key);
    if (!was || was.index < 0 || now.index < 0 || was.index === now.index) continue;
    return { axis: now.axis, dir: now.index > was.index ? 1 : -1, by: now.key };
  }
  return { axis: "y", dir: 0, by: null };
}

/** The menus whose highlight has somewhere to glide from and to. */
export function glides(before: NavMark[], after: NavMark[]): string[] {
  return after.filter((now) => now.index >= 0 && before.some((was) => was.key === now.key && was.index >= 0 && was.index !== now.index)).map((m) => m.key);
}

/** Settings' own curves and times (`settings.css`), so the two cannot drift apart: a test reads both. */
export const MOTION = {
  ease: "cubic-bezier(0.2, 0.75, 0.2, 1)",
  spring: "cubic-bezier(0.3, 1.4, 0.45, 1)",
  /** The highlight's flight. */
  glideMs: 320,
  /** A page arriving from a side, and how far it comes. */
  arriveMs: 300,
  arrivePx: 22,
  /** A page arriving from nowhere in particular: it rises a little. */
  riseMs: 360,
  risePx: 10,
  /** Each block a beat after the one above it, up to this many beats. */
  beatMs: 45,
  beats: 7,
  /** Inkwash, the still look: one short fade and nothing else. */
  fadeMs: 180,
} as const;

/** What one block of an arriving page does: where it starts from, how long it takes, how long it waits. */
export function arrivalOf(arrival: Pick<Arrival, "axis" | "dir">, block: number): { translate: string; duration: number; delay: number } {
  const delay = Math.min(Math.max(block, 0), MOTION.beats) * MOTION.beatMs;
  if (arrival.dir === 0) return { translate: `0 ${MOTION.risePx}px`, duration: MOTION.riseMs, delay };
  const far = arrival.dir * MOTION.arrivePx;
  return { translate: arrival.axis === "x" ? `${far}px 0` : `0 ${far}px`, duration: MOTION.arriveMs, delay };
}
