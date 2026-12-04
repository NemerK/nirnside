/**
 * What the raid calendar reads: the player's raids, and for every
 * character the Wizard's Wardrobe pages its latest save carries, with each
 * piece already placed (worn, bag, bank, elsewhere). The reading itself is
 * the pure model's (`game/raids.ts`, `game/setup-ready.ts`).
 */
import { getDb } from "../db";
import { getRaid, listRaids } from "../db/raids";
import { localNow, nextRaidDay, raidState, readSeat, type CharacterOption, type Day, type PageOption, type Raid, type SeatReading } from "../game/raids";
import { placeSetupGear, type HeldGear, type ReadyState } from "../game/setup-ready";
import type { Wardrobe } from "../snapshot/schema";
import { visibleWardrobePages, wardrobePageTitle } from "../wardrobe/pages";
import { roster } from "./data";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Each character's Wizard's Wardrobe, as its own latest save has it. */
function wardrobes(): Map<string, Wardrobe | null> {
  const rows = safe(
    () => getDb().prepare(`SELECT id, json_extract(json, '$.wardrobe') AS wardrobe FROM characters`).all() as { id: string; wardrobe: string | null }[],
    [],
  );
  return new Map(
    rows.map((r) => {
      try {
        return [r.id, r.wardrobe ? (JSON.parse(r.wardrobe) as Wardrobe) : null];
      } catch {
        return [r.id, null];
      }
    }),
  );
}

/**
 * What each character carries and what is in the bank, for saves from
 * before the addon said where a setup's piece is (see setup-ready.ts).
 * Only gear is read: an item with a slot to wear it in.
 */
function heldGear(): { byCharacter: Map<string, HeldGear[]>; byName: Map<string, HeldGear[]>; bank: HeldGear[] } {
  const rows = safe(
    () =>
      getDb()
        .prepare(
          `SELECT name, trait, location, ownerCharacter, json_extract(json, '$.ownerCharacterId') AS ownerId
           FROM items
           WHERE location IN ('worn', 'backpack', 'bank', 'subscriberBank') AND equipSlot IS NOT NULL AND equipSlot <> ''`,
        )
        .all() as { name: string; trait: string | null; location: string; ownerCharacter: string | null; ownerId: string | null }[],
    [],
  );
  const byCharacter = new Map<string, HeldGear[]>();
  const byName = new Map<string, HeldGear[]>();
  const bank: HeldGear[] = [];
  const push = (map: Map<string, HeldGear[]>, key: string, item: HeldGear) => map.set(key, [...(map.get(key) ?? []), item]);
  for (const r of rows) {
    if (r.location === "bank" || r.location === "subscriberBank") bank.push({ name: r.name, trait: r.trait, place: "bank" });
    else {
      const item: HeldGear = { name: r.name, trait: r.trait, place: r.location === "worn" ? "worn" : "bag" };
      if (r.ownerId) push(byCharacter, r.ownerId, item);
      else if (r.ownerCharacter) push(byName, r.ownerCharacter, item);
    }
  }
  return { byCharacter, byName, bank };
}

/** Every character with the Wizard's Wardrobe pages a raid can point at. */
export function raidCharacters(): CharacterOption[] {
  const byId = wardrobes();
  const held = heldGear();
  return roster().map((c) => {
    const wardrobe = byId.get(c.id) ?? null;
    const mine = [...(held.byCharacter.get(c.id) ?? held.byName.get(c.name) ?? []), ...held.bank];
    const pages: PageOption[] = [];
    for (const zone of wardrobe?.zones ?? []) {
      const visible = visibleWardrobePages(zone);
      visible.forEach((page, index) => {
        const setups = page.setups
          .map((setup, at) => ({ index: at, name: setup.name ?? "", pieces: placeSetupGear(setup.gear, mine) }))
          .filter((s) => s.pieces.length > 0);
        if (setups.length === 0) return;
        pages.push({ zone: zone.tag, zoneName: zone.name || zone.tag, pageId: page.id ?? null, pageName: page.name.trim(), title: wardrobePageTitle(page, index), setups });
      });
    }
    return { id: c.id, name: c.name, className: c.class, lastSeen: c.lastSeen ?? null, pages };
  });
}

export interface RaidReading {
  raid: Raid;
  seats: SeatReading[];
  state: ReadyState;
  /** The next day it falls on, today counted; null when it is over. */
  next: Day | null;
}

function reading(raid: Raid, characters: CharacterOption[], today: Day): RaidReading {
  const seats = raid.seats.map((s) => readSeat(s, characters));
  return { raid, seats, state: raidState(seats), next: nextRaidDay(raid, today) };
}

export interface RaidCalendarData {
  today: Day;
  raids: RaidReading[];
  characters: CharacterOption[];
}

export function raidCalendarData(): RaidCalendarData {
  const characters = raidCharacters();
  const { day } = localNow();
  return { today: day, characters, raids: safe(() => listRaids(), []).map((r) => reading(r, characters, day)) };
}

export function raidPageData(id: string): { today: Day; reading: RaidReading; characters: CharacterOption[] } | null {
  const raid = safe(() => getRaid(id), null);
  if (!raid) return null;
  const characters = raidCharacters();
  const { day } = localNow();
  return { today: day, characters, reading: reading(raid, characters, day) };
}

/**
 * The first day of the week where the player is (0 Sunday … 6 Saturday),
 * from this computer's own region settings; Monday when it does not say.
 */
export function weekStartHere(): number {
  try {
    const locale = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay?: number };
      weekInfo?: { firstDay?: number };
    };
    const first = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
    return typeof first === "number" && first >= 1 && first <= 7 ? first % 7 : 1;
  } catch {
    return 1;
  }
}
