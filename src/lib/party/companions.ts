/**
 * Loads what the Companions and Houses pages read, once for every look:
 * the catalog's facts, the account's save and each character's own rows,
 * handed to the pure models (`game/companions.ts`, `game/houses.ts`).
 */
import { getDb, remember } from "../db";
import { getCompanions, getHouses } from "../db/catalog-queries";
import { gameRules } from "../db/game-knowledge";
import { getAccount } from "../db/queries";
import { readCompanionGuide, type CharacterCompanionInput, type CompanionGuide } from "../game/companions";
import { readHouses, type HouseReading } from "../game/houses";
import { roster } from "./data";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Each character's own companion rows (addon 0.9.51+), in roster order, archived characters left out. */
function characterCompanionRows(): { id: string; name: string; companions: CharacterCompanionInput[] }[] {
  const rows = safe(
    () =>
      getDb().prepare(`SELECT id, json_extract(json, '$.companions') AS companions FROM characters`).all() as {
        id: string;
        companions: string | null;
      }[],
    [],
  );
  const byId = new Map(rows.map((r) => [r.id, r.companions]));
  return roster()
    .filter((c) => !c.archivedAt)
    .map((c) => {
      const text = byId.get(c.id);
      const parsed = text ? safe(() => JSON.parse(text) as CharacterCompanionInput[], []) : [];
      return { id: c.id, name: c.name, companions: Array.isArray(parsed) ? parsed : [] };
    });
}

export interface CompanionPageData {
  guide: CompanionGuide;
  characters: { id: string; name: string }[];
  maxLevel: number;
  rapport: { min: number | null; max: number | null };
  /** Whether any save carries each character's own rows yet. */
  hasCharacterRows: boolean;
  /** Whether the save lists keepsakes yet (addon 0.9.51+). */
  hasKeepsakes: boolean;
  /** Whether a catalog scan has listed companions (Catalog 0.2.14+). */
  catalogued: boolean;
  lastSnapshot: number | null;
}

export function companionPageData(): CompanionPageData {
  return remember("party:companions", () => readCompanionPageData());
}

function readCompanionPageData(): CompanionPageData {
  const account = safe(() => getAccount(), null);
  const rules = safe(() => gameRules(), null);
  const catalog = safe(() => getCompanions().map((r) => r.entry), []);
  const characters = characterCompanionRows();
  const keepsakes = account?.keepsakes ?? [];
  const maxLevel = rules?.companionMaxLevel ?? 20;
  return {
    guide: readCompanionGuide({ catalog, account: account?.companions ?? [], keepsakes, characters, maxLevel }),
    characters: characters.map((c) => ({ id: c.id, name: c.name })),
    maxLevel,
    rapport: rules?.rapport ?? { min: null, max: null },
    hasCharacterRows: characters.some((c) => c.companions.some((r) => r.introQuestDone != null || r.seenAt != null)),
    hasKeepsakes: keepsakes.length > 0,
    catalogued: catalog.length > 0,
    lastSnapshot: account?.lastSnapshot ?? null,
  };
}

export function houseList(): HouseReading[] {
  return remember("party:houses", () => readHouseList());
}

function readHouseList(): HouseReading[] {
  const catalog = safe(() => getHouses().map((r) => r.entry), []);
  const owned = safe(() => getAccount()?.houses ?? [], []);
  return readHouses(catalog, owned);
}
