/**
 * A character's overview, presented for a look's character page: the worn
 * gear as tiles and the dailies they track. Party and Ledger both use it; the
 * set links point into whichever look asks (`toHref`).
 */
import { ARMOR_SLOTS, SLOT_LABEL, type WornSlot } from "@/lib/game/equipment";
import { baseSetName } from "@/lib/game/loadout";
import type { CharacterReading } from "@/lib/game/understand";
import { PLEDGE_GIVER_NAMES } from "@/lib/game/pledges";
import { WRIT_CRAFTS, WRIT_LABELS } from "@/lib/game/writs";
import { WORLD_BOSS_ZONES } from "@/lib/game/world-bosses";
import type { DailyCell, presentCharacterDailies } from "@/lib/dailies/present";
import { setHref } from "@/lib/db/catalog-queries";
import { loadSetHover } from "@/lib/catalog/hover-sets";
import { toPartyHref } from "@/lib/party/links";
import type { EquippedPiece, EquippedSet } from "@/components/party/equipped-panel";
import type { TodayRow } from "@/components/party/today-panel";
import type { Character } from "@/lib/snapshot/schema";
import { lookHref } from "@/lib/looks";
import { idleSlots } from "@/lib/game/research";
import { readCharacter } from "@/lib/game/understand";
import { abilityLines, classLines, gameRules, mundusTexts, resetClock } from "@/lib/db/game-knowledge";
import { getAccount, getDataSource } from "@/lib/db/queries";
import { listGoals } from "@/lib/db/goals";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { getDailyTracking } from "@/lib/db/daily-tracking";
import { rolesForCharacter } from "@/lib/roles/filter";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { communityPledgesForUnix } from "@/lib/game/pledges";
import { presentCharacterDailies as presentDailies } from "@/lib/dailies/present";
import { toGoalSubject } from "@/lib/goals/progress";
import { governs } from "@/lib/goals/effective";
import { buildGoalIndexes, characterGoalRows } from "@/lib/planner/data";
import { presentSheet } from "@/lib/party/sheet";
import { trackedFor } from "@/lib/party/daily-tracking";
import { readSky } from "@/lib/orrery/events";
import { presentResearch } from "@/lib/knowledge/present";
import type { GoalTier } from "@/lib/goals/types";


function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function todayState(status: DailyCell["status"]): TodayRow["state"] {
  if (status === "done" || status === "cooldown") return "done";
  if (status === "ready") return "ready";
  if (status === "accepted") return "accepted";
  if (status === "available") return "open";
  return "unknown";
}

/** Labels for the jewelry tiles. */
const JEWELRY_TILES: [WornSlot, string][] = [
  ["necklace", "Neck"],
  ["ring1", "Ring 1"],
  ["ring2", "Ring 2"],
];

/**
 * Armor, jewelry and both bars as tiles, with set counts and bonuses for the
 * hover card. Slots, bars and set counts come from the game model's reading
 * (worn slots by parseWornSlot; body pieces count on both bars, two-handers
 * count twice, perfected and normal pieces are one set).
 */
export function presentEquipped(c: Character, reading: CharacterReading, toHref: (href: string) => string = toPartyHref) {
  const hover = safe(() => loadSetHover().briefs, []);
  const brief = (name: string | null) => (name ? hover.find((b) => b.name.toLowerCase() === name.toLowerCase()) : undefined);
  const { loadout } = reading;
  const worn = c.equipped.map((e, i) => ({ e, piece: loadout.pieces[i] }));
  const countsFor = (bar: "front" | "back") => new Map(loadout.sets.map((s) => [s.name.toLowerCase(), s[bar]]));
  const withFront = countsFor("front");
  const withBack = countsFor("back");
  const countOf = (counts: Map<string, number>, setName: string | null | undefined) =>
    setName ? (counts.get(baseSetName(setName).toLowerCase()) ?? 0) : 0;
  const hrefFor = (name: string | null, setId?: number | null) =>
    name || setId != null ? toHref(safe(() => setHref({ name, setId: setId ?? null }), "")) || null : null;

  const tile = (e: Character["equipped"][number], label: string, counts: Map<string, number>): EquippedPiece => {
    const b = brief(e.setName);
    return {
      slot: e.slot,
      label,
      name: e.name,
      icon: e.icon ?? null,
      quality: e.quality ?? null,
      trait: e.trait ?? null,
      enchant: e.enchant ?? null,
      traitText: e.traitText ?? null,
      armor: e.armor ?? null,
      weaponPower: e.weaponPower ?? null,
      charges: e.maxCharges ? { now: e.charges ?? 0, max: e.maxCharges } : null,
      setName: e.setName ?? null,
      setHref: hrefFor(e.setName ?? null, e.setId),
      setCount: countOf(counts, e.setName),
      setMax: b?.maxEquip ?? 0,
      bonuses: b?.bonuses ?? [],
    };
  };

  const onBody = new Map(worn.filter((w) => w.piece.bar == null && w.piece.slot).map((w) => [w.piece.slot!, w.e]));
  const fill = (slots: [WornSlot, string][]) =>
    slots.map(([slot, label]) => {
      const e = onBody.get(slot);
      return e ? tile(e, label, withFront) : { empty: label };
    });
  const bar = (which: "front" | "back", counts: Map<string, number>) => {
    const list = worn.filter((w) => w.piece.bar === which);
    const main = list.find((w) => w.piece.slot === "mainhand" || w.piece.weight === 2) ?? list[0];
    const off = list.find((w) => w !== main);
    const two = !!main && main.piece.weight === 2;
    return [
      main ? tile(main.e, two ? "Two-handed" : "Main hand", counts) : { empty: "Main hand" },
      ...(two ? [] : [off ? tile(off.e, "Off hand", counts) : { empty: "Off hand" }]),
    ];
  };
  const sets: EquippedSet[] = loadout.sets
    .map((set) => ({
      name: set.name,
      href: hrefFor(set.name, set.setId),
      front: set.front,
      back: set.back !== set.front ? set.back : null,
      max: brief(set.name)?.maxEquip ?? 0,
    }))
    .sort((a, b) => b.front - a.front || a.name.localeCompare(b.name));
  return {
    armor: fill(ARMOR_SLOTS.map((slot) => [slot, SLOT_LABEL[slot]])),
    jewelry: fill(JEWELRY_TILES),
    front: bar("front", withFront),
    back: bar("back", withBack),
    sets,
    any: c.equipped.length > 0,
  };
}

/** The dailies one character tracks, as the Today list shows them. */
export function todayRows(dailies: ReturnType<typeof presentCharacterDailies>): TodayRow[] {
  return [
    { key: "random-normal", label: "Random normal", detail: dailies.randomNormal.dungeon ?? null, state: todayState(dailies.randomNormal.status) },
    { key: "random-veteran", label: "Random veteran", detail: dailies.randomVeteran.dungeon ?? null, state: todayState(dailies.randomVeteran.status) },
    ...WRIT_CRAFTS.map((w) => ({ key: `writ-${w}`, label: `${WRIT_LABELS[w]} writ`, detail: null, state: todayState(dailies.writs[w].status) })),
    ...(Object.keys(PLEDGE_GIVER_NAMES) as (keyof typeof PLEDGE_GIVER_NAMES)[]).map((g) => ({
      key: `pledge-${g}`,
      label: `Pledge: ${PLEDGE_GIVER_NAMES[g].split(" ")[0]}`,
      detail: dailies.pledges[g].dungeon ?? null,
      state: todayState(dailies.pledges[g].status),
    })),
    ...WORLD_BOSS_ZONES.map((z) => ({
      key: `boss-${z.id}`,
      label: `World boss: ${z.name}`,
      detail: null,
      state: todayState(dailies.worldBosses[z.id]?.status ?? "unknown"),
    })),
    // Riding on its own timer; left out once every skill is trained.
    ...(dailies.riding.status === "done"
      ? []
      : [
          {
            key: "riding",
            label: "Riding lesson",
            detail:
              dailies.riding.status === "cooldown" && dailies.riding.remainingSeconds != null
                ? `next in ${Math.ceil(dailies.riding.remainingSeconds / 3600)}h`
                : null,
            state: todayState(dailies.riding.status),
          },
        ]),
  ];
}

/**
 * Everything a look's character overview shows, read once: the model's
 * reading, the worn gear, today's dailies, the skill lines still to level
 * (those with a target first), research, and what's on a timer. Ledger,
 * Orrery and Lorebook lay this out; none of them works any of it out.
 */
export function characterOverview(c: Character, root: string) {
  const toHref = lookHref(root);
  const base = `${root}/c/${encodeURIComponent(c.id)}`;
  const now = currentUnix();
  const account = safe(() => getAccount(), null);
  const region = resetClock(account?.region === "NA" ? "NA" : "EU");
  const isSample = safe(() => getDataSource(), null)?.kind === "sample";
  const sheet = presentSheet(c, now);
  const roles = safe(() => listRoles(), []);
  const assigned = safe(() => rolesForCharacter(c.id, roles, listAssignments()), []);
  const rules = gameRules();
  const reading = readCharacter(
    c,
    safe(classLines, new Map()),
    safe(abilityLines, new Map()),
    { rules, mundus: safe(mundusTexts, []), companions: account?.companions ?? [] },
    now,
  );
  const dailies = presentDailies(c, now, { treatAsFresh: isSample, todayPledges: communityPledgesForUnix(now, region), region });
  const tracking = trackedFor(safe(() => getDailyTracking(), { account: null, characters: {} }), c.id);

  // The target governing each skill line for this character, if any.
  const goals = safe(() => listGoals(), []);
  const subject = toGoalSubject(c, assigned.map((r) => r.id), true);
  const tierOf = new Map<string, GoalTier>();
  if (goals.length > 0) {
    for (const r of safe(() => characterGoalRows(goals, subject, buildGoalIndexes()), [])) {
      if (r.goal.domain === "skillline" && governs(r.goal, goals, subject)) tierOf.set(r.goal.target.toLowerCase(), r.goal.tier);
    }
  }
  const capped = sheet.lines.filter((l) => l.cap != null);
  const tierRank: Record<GoalTier, number> = { essential: 0, optional: 1, completionist: 2 };
  const leveling = capped
    .filter((l) => l.rank < (l.cap ?? 0))
    .map((l) => ({ ...l, tier: tierOf.get(l.name.toLowerCase()) ?? null }))
    .sort((x, y) => (x.tier ? tierRank[x.tier] : 3) - (y.tier ? tierRank[y.tier] : 3) || x.rank / (x.cap ?? 1) - y.rank / (y.cap ?? 1));

  const research = presentResearch(c.research);
  const sky = readSky([c], now, region, (id, rest) => `${root}/c/${encodeURIComponent(id)}${rest}`);

  return {
    base,
    now,
    region,
    resetAt: nextEsoResetAt(now, region),
    resetHourUtc: dailyResetHourUtc(region),
    sheet,
    roles,
    assigned,
    rules,
    reading,
    equipped: presentEquipped(c, reading, toHref),
    dailies,
    today: todayRows(dailies),
    tracking,
    lines: { capped: capped.length, maxed: capped.filter((l) => l.rank >= (l.cap ?? 0)).length, leveling },
    research,
    idleSlots: research.crafts.reduce((n, cr) => n + idleSlots(cr), 0),
    /** What's on a timer for this character: ready first, then to come (the reset left out). */
    motion: [...sky.ready, ...sky.upcoming.filter((e) => e.kind !== "reset")],
  };
}
export type CharacterOverview = ReturnType<typeof characterOverview>;
