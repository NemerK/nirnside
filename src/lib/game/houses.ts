/**
 * Houses: every home the game lists, and which of them the account owns.
 *
 * Sources. Everything here is the game's own answer, read by the Catalog
 * addon (0.2.14+) from the Collections data the housing book shows
 * (esoui/ingame/collections/keyboard/housingbook_keyboard.lua):
 *
 * | Fact | API |
 * | --- | --- |
 * | Where it comes from | `GetCollectibleHint` |
 * | What it is | `GetCollectibleDescription` |
 * | Zone | `GetHouseFoundInZoneId` |
 * | Class of house | `GetHouseCategoryType`, worded by `SI_HOUSECATEGORYTYPE` |
 * | Furnishing limits | `GetHouseFurnishingPlacementLimit` |
 * | On sale now | `IsCollectiblePurchasable` |
 * | Owned, primary residence | the Snapshot (`IsCollectibleUnlocked`, `GetHousingPrimaryHouse`) |
 *
 * Not encoded: prices. The API gives a house's price only through the
 * store while it is open, so Nirnside shows the game's hint and nothing
 * more. House banks are never read (rules file §3).
 */

/** The game's names for its four furnishing limits (SI_HOUSINGFURNISHINGLIMITTYPE, en_client.lua), in its order. */
export const HOUSE_LIMITS = [
  { key: "traditional", label: "Traditional furnishings" },
  { key: "special", label: "Special furnishings" },
  { key: "collectible", label: "Collectible furnishings" },
  { key: "specialCollectible", label: "Special collectibles" },
] as const;
export type HouseLimitKey = (typeof HOUSE_LIMITS)[number]["key"];

export interface HouseFact {
  collectibleId: number;
  name: string;
  description?: string | null;
  hint?: string | null;
  icon?: string | null;
  category?: string | null;
  purchasable?: boolean | null;
  achievement?: string | null;
  zone?: string | null;
  houseType?: string | null;
  limits?: Partial<Record<HouseLimitKey, number>> | null;
}

export interface OwnedHouseInput {
  collectibleId: number;
  name: string;
  location?: string | null;
  icon?: string | null;
  primary?: boolean | null;
}

export interface HouseReading {
  collectibleId: number;
  name: string;
  zone: string | null;
  /** The game's class of house ("Staple", "Classic", "Notable"), or null. */
  type: string | null;
  /** The game's own line on how to get it. */
  source: string | null;
  description: string | null;
  icon: string | null;
  category: string | null;
  achievement: string | null;
  purchasable: boolean;
  limits: { key: HouseLimitKey; label: string; count: number }[];
  /** Traditional furnishings: the figure players quote as a house's size. Null when unknown. */
  size: number | null;
  owned: boolean;
  primary: boolean;
  /** False for an owned house the catalog hasn't scanned yet: only its name and place are known. */
  catalogued: boolean;
}

const text = (v: string | null | undefined): string | null => (v && v.trim() ? v.trim() : null);

/** The game's "None" class means no class; show nothing rather than the word. */
function houseType(raw: string | null | undefined): string | null {
  const t = text(raw);
  return t && t.toLowerCase() !== "none" ? t : null;
}

/**
 * Every house: the catalog's list, each marked owned or not from the
 * save, plus any owned house the catalog hasn't seen. Owned first, the
 * primary residence leading, then by name.
 */
export function readHouses(catalog: readonly HouseFact[], owned: readonly OwnedHouseInput[]): HouseReading[] {
  const ownedById = new Map(owned.map((h) => [h.collectibleId, h]));
  const seen = new Set<number>();
  const out: HouseReading[] = [];
  for (const h of catalog) {
    if (seen.has(h.collectibleId)) continue;
    seen.add(h.collectibleId);
    const mine = ownedById.get(h.collectibleId);
    const limits = HOUSE_LIMITS.flatMap((l) => {
      const count = h.limits?.[l.key];
      return typeof count === "number" && count > 0 ? [{ key: l.key, label: l.label, count }] : [];
    });
    out.push({
      collectibleId: h.collectibleId,
      name: h.name,
      zone: text(h.zone) ?? text(mine?.location),
      type: houseType(h.houseType),
      source: text(h.hint),
      description: text(h.description),
      icon: text(h.icon) ?? text(mine?.icon),
      category: text(h.category),
      achievement: text(h.achievement),
      purchasable: h.purchasable === true,
      limits,
      size: limits.find((l) => l.key === "traditional")?.count ?? null,
      owned: !!mine,
      primary: mine?.primary === true,
      catalogued: true,
    });
  }
  for (const h of owned) {
    if (seen.has(h.collectibleId)) continue;
    out.push({
      collectibleId: h.collectibleId,
      name: h.name,
      zone: text(h.location),
      type: null,
      source: null,
      description: null,
      icon: text(h.icon),
      category: null,
      achievement: null,
      purchasable: false,
      limits: [],
      size: null,
      owned: true,
      primary: h.primary === true,
      catalogued: false,
    });
  }
  return out.sort(
    (a, b) => Number(b.primary) - Number(a.primary) || Number(b.owned) - Number(a.owned) || a.name.localeCompare(b.name),
  );
}

export interface HouseTotals {
  total: number;
  owned: number;
  /** Houses the catalog lists; zero means no scan has listed them yet. */
  catalogued: number;
}

export function houseTotals(rows: readonly HouseReading[]): HouseTotals {
  return {
    total: rows.length,
    owned: rows.filter((r) => r.owned).length,
    catalogued: rows.filter((r) => r.catalogued).length,
  };
}
