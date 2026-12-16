/**
 * A skill line's abilities laid out as the game's Skills window lays them
 * out, for picking targets (owner, December 2026: pick abilities the way
 * the game shows them, several at once).
 *
 * Three groups in the game's order: the ultimate, the active skills, the
 * passives. An ultimate or active skill is one row: its base form, then
 * its morphs. A passive stands alone. Inside a group the catalog's own
 * order is kept, which is the game's.
 *
 * Pure: the choices of one line in, rows out.
 */
export interface BoardAbility {
  name: string;
  kind?: "ultimate" | "active" | "passive";
  /** The base skill this is a morph of; none for a base skill. */
  base?: string | null;
  order?: number;
}

export interface BoardRow<A> {
  base: A;
  morphs: A[];
}

export interface BoardGroup<A> {
  kind: "ultimate" | "active" | "passive";
  title: string;
  rows: BoardRow<A>[];
  /** Every ability in the group, row by row. */
  all: A[];
}

const GROUPS = [
  { kind: "ultimate", title: "Ultimate" },
  { kind: "active", title: "Active" },
  { kind: "passive", title: "Passive" },
] as const;

const key = (name: string) => name.trim().toLowerCase();

export function abilityBoard<A extends BoardAbility>(abilities: A[]): BoardGroup<A>[] {
  const sorted = [...abilities].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const bases = sorted.filter((a) => !a.base);
  const baseNames = new Set(bases.map((a) => key(a.name)));
  const rows = new Map<string, BoardRow<A>>();
  for (const b of bases) rows.set(key(b.name), { base: b, morphs: [] });
  for (const m of sorted) {
    if (!m.base) continue;
    const row = rows.get(key(m.base));
    if (row) row.morphs.push(m);
    // A morph whose base the catalog does not list stands as a row of its own.
    else if (!baseNames.has(key(m.name))) rows.set(key(m.name), { base: m, morphs: [] });
  }
  const out: BoardGroup<A>[] = [];
  for (const g of GROUPS) {
    const mine = [...rows.values()].filter((r) => (r.base.kind ?? "active") === g.kind);
    if (mine.length === 0) continue;
    out.push({ kind: g.kind, title: g.title, rows: mine, all: mine.flatMap((r) => [r.base, ...r.morphs]) });
  }
  return out;
}

/**
 * What "all" means in a group: every skill, by its first form. A target on
 * the first form is met by a morph of it too (`matchAbility` in progress.ts),
 * and a character can have only one morph of a skill, so ticking both morphs
 * of everything would be a plan nobody can finish. A morph is ticked by hand.
 */
export function skillsOf<A extends BoardAbility>(group: BoardGroup<A>): A[] {
  return group.rows.map((r) => r.base);
}

/**
 * What ticking "all" does to a selection: adds every name of the list, or,
 * when all of them are ticked already, takes them all out.
 */
export function toggleAll(selected: ReadonlySet<string>, names: string[]): Set<string> {
  const next = new Set(selected);
  const every = names.length > 0 && names.every((n) => next.has(n));
  for (const n of names) {
    if (every) next.delete(n);
    else next.add(n);
  }
  return next;
}

/**
 * When an ability target is reached, as the player chooses it (owner,
 * December 2026): when it is bought, or at its last rank. A target keeps
 * that as a rank: 1 is "bought" (a skill is at rank I from the moment its
 * point is spent, and a morph from the moment it is taken), 0 is "its last
 * rank" (`abilityGoalRank` reads 0 as the ability's cap). Ranks between,
 * set by the older editor, stay what they are.
 */
export type Reached = "bought" | "last" | "rank";

export function reachedOf(targetRank: number, cap: number | null): Reached {
  if (targetRank === 1) return "bought";
  if (targetRank === 0 || (cap != null && targetRank >= cap)) return "last";
  return "rank";
}

export function rankFor(reached: "bought" | "last"): number {
  return reached === "bought" ? 1 : 0;
}
