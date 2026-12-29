import { PARTY_NAV, navItemVisible } from "@/components/party/areas";
import { dayWords } from "@/components/raids/words";
import { galleryTotals } from "@/lib/db/gallery";
import { gameRules } from "@/lib/db/game-knowledge";
import { formatNumber } from "@/lib/format";
import { readAccountCompanions } from "@/lib/game/companions";
import { libraryTallies } from "./library";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "./overview";
import { raidCalendarData } from "./raids";
import { roster } from "./data";

/**
 * How every part of Nirnside stands, in one line each: whether it needs
 * the player, and the one fact worth saying first. One read for the first
 * pages that list the parts (Metro's Service, Pulsar's Systems), so no two
 * of them can say different things about the same part.
 *
 * Every figure is one the part's own page shows, from the same readers,
 * as of each character's last save.
 */
export type PartState = "good" | "attention" | "unknown";

export interface PartStatus {
  /** The part's id in `PARTY_NAV`. */
  id: string;
  state: PartState;
  fact: string;
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Every part that has something to say, keyed by its id in the navigation. */
export function partStatus(): Record<string, PartStatus> {
  const a = account();
  if (!a) return {};
  const characters = safe(() => roster(), []);
  const rows = safe(() => rosterRows(a), []);
  const money = safe(() => treasury(a, characters), null);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const companions = safe(() => readAccountCompanions(a.companions ?? [], gameRules().companionMaxLevel), []);
  const calendar = safe(() => raidCalendarData(), null);
  const library = safe(() => libraryTallies(), null);
  const album = safe(() => galleryTotals(), { pictures: 0, starred: 0, newest: null });

  const idle = rows.reduce((n, r) => n + (r.research?.idle ?? 0), 0);
  const dailiesKnown = rows.some((r) => r.dailies != null);
  const dailiesLeft = rows.reduce((n, r) => n + (r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : 0), 0);
  const achDone = ach.reduce((n, t) => n + t.done, 0);
  const achTotal = ach.reduce((n, t) => n + t.total, 0);
  const plansMet = plans.filter((p) => p.all.done >= p.all.total).length;
  const nextRun = (calendar?.raids ?? []).filter((r) => r.next != null).sort((x, y) => x.next!.localeCompare(y.next!) || x.raid.time.localeCompare(y.raid.time))[0];
  const shards = rows.reduce((n, r) => n + (r.skyshards?.absorbed ?? 0), 0);
  const pct = (done: number, total: number) => (total > 0 ? Math.floor((done / total) * 100) : 0);

  const said: Record<string, [PartState, string]> = {
    inventory: ["good", money ? `${formatNumber(money.gold)} gold` : "Nothing read yet"],
    collections: ["good", col && col.pieces.total > 0 ? `${pct(col.pieces.collected, col.pieces.total)}% of set pieces collected` : "No set collection read yet"],
    achievements: ["good", achTotal > 0 ? `${achDone} of ${achTotal} tracked done` : "Nothing tracked yet"],
    dailies: !dailiesKnown ? ["unknown", "No save since the reset"] : dailiesLeft > 0 ? ["attention", `${dailiesLeft} tracked ${dailiesLeft === 1 ? "daily" : "dailies"} left today`] : ["good", "All tracked dailies done"],
    companions: ["good", `${companions.length} unlocked`],
    "skill-points": ["good", shards > 0 ? `${formatNumber(shards)} skyshards absorbed` : "Skyshards, quests and dungeons"],
    gallery: ["good", `${formatNumber(album.pictures)} ${album.pictures === 1 ? "picture" : "pictures"}`],
    characters: ["good", `${characters.length} characters`],
    knowledge: idle > 0 ? ["attention", `${idle} research ${idle === 1 ? "slot" : "slots"} idle`] : ["good", "Every research slot busy"],
    encyclopedia: ["good", library?.sets ? `${library.sets.have} of ${library.sets.total} sets complete` : "The live game, as scanned"],
    planner: plans.length === 0 ? ["unknown", "No plans set"] : plansMet < plans.length ? ["attention", `${plansMet} of ${plans.length} plans met`] : ["good", "Every plan met"],
    builds: ["good", "Gear, as planned"],
    raids: nextRun ? ["good", `${nextRun.raid.title}, ${dayWords(nextRun.next!)} at ${nextRun.raid.time}`] : ["unknown", "Nothing planned"],
  };
  return Object.fromEntries(Object.entries(said).map(([id, [state, fact]]) => [id, { id, state, fact }]));
}

/** What needs the player first, then what no save speaks of, then the rest; within each, the navigation's own order. */
export function partsInOrder(status: Record<string, PartStatus>, off: ReadonlySet<string>): { id: string; label: string; href: string; state: PartState; fact: string }[] {
  const order: PartState[] = ["attention", "unknown", "good"];
  return PARTY_NAV.flatMap((g) => g.items)
    .filter((i) => status[i.id] && navItemVisible(i, off as Set<string>))
    .map((i) => ({ id: i.id, label: i.label, href: i.href, state: status[i.id].state, fact: status[i.id].fact }))
    .sort((x, y) => order.indexOf(x.state) - order.indexOf(y.state));
}
