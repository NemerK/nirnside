/**
 * "Do I have it?", answered one way for the whole Library: a thing is had
 * in full, in part, not at all, or the save does not say. Pages turn their
 * own facts (pieces collected, characters who discovered a line, an owned
 * flag) into this, and one set of marks, counts and filters shows it.
 */

export type HaveState = "all" | "some" | "none" | "unknown";

/** `have` of `total`; null where no save has said. A total of zero is unknown, never "all". */
export function haveState(have: number | null | undefined, total: number | null | undefined): HaveState {
  if (have == null || total == null || total <= 0) return "unknown";
  if (have >= total) return "all";
  return have > 0 ? "some" : "none";
}

/** A yes or no fact as a state; null is unknown. */
export function ownedState(owned: boolean | null | undefined): HaveState {
  return owned == null ? "unknown" : owned ? "all" : "none";
}

export interface HaveTally {
  /** Things had in full. */
  have: number;
  /** Things had in part. */
  partly: number;
  /** Things whose state is known. */
  total: number;
}

export function haveTally(states: readonly HaveState[]): HaveTally {
  const tally = { have: 0, partly: 0, total: 0 };
  for (const s of states) {
    if (s === "unknown") continue;
    tally.total += 1;
    if (s === "all") tally.have += 1;
    else if (s === "some") tally.partly += 1;
  }
  return tally;
}

/** The filter a state sits under (the ids of `haveFilters`). */
export function haveTag(state: HaveState): string {
  return state === "all" ? "have" : state === "some" ? "partly" : state === "none" ? "missing" : "unknown";
}

/**
 * The chips for a list of things that can be had, in the words that fit
 * them ("Complete", "Owned", "Discovered"). "Partly" is only for things
 * that come in pieces.
 */
export function haveFilters(words: { have: string; partly?: string; missing: string }) {
  return [
    { id: "have", label: words.have },
    ...(words.partly ? [{ id: "partly", label: words.partly }] : []),
    { id: "missing", label: words.missing },
  ];
}

export interface HaveGroup<T> {
  name: string;
  items: T[];
  tally: HaveTally;
}

/**
 * Things gathered under their groups, in the groups' own order (the
 * game's, where it gives one), each group with how much of it is had.
 */
export function haveGroups<T extends { group: string; groupOrder?: number | null; state: HaveState }>(items: readonly T[]): HaveGroup<T>[] {
  const groups = new Map<string, { items: T[]; order: number }>();
  for (const item of items) {
    const g = groups.get(item.group) ?? { items: [], order: Number.POSITIVE_INFINITY };
    g.items.push(item);
    g.order = Math.min(g.order, item.groupOrder ?? Number.POSITIVE_INFINITY);
    groups.set(item.group, g);
  }
  return [...groups.entries()]
    .sort((a, b) => a[1].order - b[1].order || a[0].localeCompare(b[0]))
    .map(([name, g]) => ({ name, items: g.items, tally: haveTally(g.items.map((i) => i.state)) }));
}
