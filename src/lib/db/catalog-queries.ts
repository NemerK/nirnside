import "server-only";
import { createHash } from "node:crypto";
import { isExcludedCatalogLineId, isExcludedLineName, isExcludedSkillLine } from "../game/vengeance";
import { getDb, rememberData } from "./index";
import type { SetBrief } from "../catalog/set-brief";
import type {
  CatalogGrimoire,
  CatalogScript,
  CatalogSet,
  CatalogSkill,
  CatalogSkillLine,
  CatalogCPStar,
  CatalogAchievement,
  CatalogDomain,
  CatalogFood,
  CatalogRecipe,
  CatalogMundus,
  CatalogHouse,
  CatalogCompanion,
  CatalogCollectible,
  CatalogSource,
} from "../catalog/schema";

interface Filters {
  search?: string;
  category?: string;
}

interface CatalogRow<T> {
  entry: T;
  source: CatalogSource;
}

/**
 * The catalog's readers are remembered (db/index.ts `rememberData`: they read the catalog and nothing else): the catalog
 * is megabytes of JSON that only a scan or an update changes. What they
 * return is shared: read it, never write into it.
 */
function query<T>(domain: CatalogDomain, filters: Filters = {}): CatalogRow<T>[] {
  return rememberData(`catalog:${domain}:${filters.search ?? ""}:${filters.category ?? ""}`, () => readQuery<T>(domain, filters));
}

function readQuery<T>(domain: CatalogDomain, filters: Filters): CatalogRow<T>[] {
  const where: string[] = ["domain = @domain"];
  const params: Record<string, unknown> = { domain };
  if (filters.search) {
    where.push("name LIKE @search");
    params.search = `%${filters.search}%`;
  }
  if (filters.category) {
    where.push("category = @category");
    params.category = filters.category;
  }
  const rows = getDb()
    .prepare(`SELECT json, source FROM catalog WHERE ${where.join(" AND ")} ORDER BY name ASC LIMIT 5000`)
    .all(params) as { json: string; source: CatalogSource }[];
  return rows.map((r) => ({ entry: JSON.parse(r.json) as T, source: r.source }));
}

function one<T>(domain: CatalogDomain, id: string): CatalogRow<T> | null {
  return rememberData(`catalog-one:${domain}:${id}`, () => {
    const row = getDb()
      .prepare("SELECT json, source FROM catalog WHERE domain = ? AND id = ?")
      .get(domain, id) as { json: string; source: CatalogSource } | undefined;
    return row ? { entry: JSON.parse(row.json) as T, source: row.source } : null;
  });
}

function byName<T>(domain: CatalogDomain, name: string): CatalogRow<T> | null {
  return rememberData(`catalog-name:${domain}:${name.toLowerCase()}`, () => {
    const row = getDb()
      .prepare("SELECT json, source FROM catalog WHERE domain = ? AND name = ? COLLATE NOCASE LIMIT 1")
      .get(domain, name) as { json: string; source: CatalogSource } | undefined;
    return row ? { entry: JSON.parse(row.json) as T, source: row.source } : null;
  });
}

function categories(domain: CatalogDomain): string[] {
  return rememberData(`catalog-categories:${domain}`, () =>
    (
      getDb()
        .prepare("SELECT DISTINCT category FROM catalog WHERE domain = ? AND category IS NOT NULL ORDER BY category")
        .all(domain) as { category: string }[]
    ).map((r) => r.category),
  );
}

/** Mundus blessings as the game describes them (catalog scan, or learned from a save). */
export function getMundus() {
  return query<CatalogMundus>("mundus");
}

/** Every house the game lists, owned or not (catalog scan 0.2.14+). */
export function getHouses() {
  return query<CatalogHouse>("house");
}

/** Every companion the game lists (catalog scan 0.2.14+). */
export function getCompanions() {
  return query<CatalogCompanion>("companion");
}

/** Every collectible in the Collections tree (catalog scan 0.2.15+). */
export function getCollectibles() {
  return query<CatalogCollectible>("collectible");
}

/** Every provisioning dish and its buff, from the catalog scan. */
export function getFood(filters: Filters = {}) {
  return query<CatalogFood>("food", filters);
}

/** Every recipe and furnishing plan, from the catalog scan. */
export function getRecipes(filters: Filters = {}) {
  return query<CatalogRecipe>("recipe", filters);
}

export function catalogCount(domain: CatalogDomain): number {
  const row = getDb().prepare("SELECT COUNT(*) c FROM catalog WHERE domain = ?").get(domain) as { c: number };
  return row.c;
}

// Domain-typed helpers
export const getSets = (f?: Filters) => query<CatalogSet>("set", f);
export const getSet = (id: string) => one<CatalogSet>("set", id);

/** Compact set facts for live hover cards. Bonuses stay the catalog's own strings. */
export function listSetBriefs(): SetBrief[] {
  return getSets().map(({ entry, source }) => ({
    id: entry.id,
    name: entry.name,
    setId: entry.setId,
    category: entry.category,
    maxEquip: entry.maxEquip,
    source,
    bonuses: entry.bonuses,
  }));
}
export const getSetByName = (name: string) => byName<CatalogSet>("set", name);
export const setCategories = () => categories("set");

/** Resolve a catalog set href from a name or game setId; falls back to search. */
export function setHref(opts: { name?: string | null; setId?: number | null }): string {
  if (opts.name) {
    const byNm = getSetByName(opts.name);
    if (byNm) return `/encyclopedia/sets/${encodeURIComponent(byNm.entry.id)}`;
  }
  if (opts.setId != null) {
    const row = getDb()
      .prepare("SELECT id FROM catalog WHERE domain = 'set' AND json_extract(json, '$.setId') = ? LIMIT 1")
      .get(opts.setId) as { id: string } | undefined;
    if (row) return `/encyclopedia/sets/${encodeURIComponent(row.id)}`;
  }
  return `/encyclopedia/sets?search=${encodeURIComponent(opts.name ?? "")}`;
}

export const getSkills = (f?: Filters) =>
  query<CatalogSkill>("skill", f).filter((row) => !isExcludedCatalogLineId(row.entry.lineId));
export const getSkillLines = (f?: Filters) =>
  query<CatalogSkillLine>("skillline", f).filter((row) => !isExcludedSkillLine(row.entry));
export function getSkillLine(id: string): CatalogRow<CatalogSkillLine> | null {
  if (isExcludedCatalogLineId(id)) return null;
  const row = one<CatalogSkillLine>("skillline", id);
  if (!row || isExcludedSkillLine(row.entry)) return null;
  return row;
}
export function getSkillLineByName(name: string, className?: string | null): CatalogRow<CatalogSkillLine> | null {
  if (isExcludedLineName(name)) return null;
  if (className) {
    const rows = getDb()
      .prepare(
        "SELECT json, source FROM catalog WHERE domain = ? AND name = ? COLLATE NOCASE ORDER BY name ASC",
      )
      .all("skillline", name) as { json: string; source: CatalogSource }[];
    const parsed = rows.map((r) => ({ entry: JSON.parse(r.json) as CatalogSkillLine, source: r.source }));
    const match = parsed.find((r) => (r.entry.className ?? "").toLowerCase() === className.toLowerCase());
    if (match && !isExcludedSkillLine(match.entry)) return match;
  }
  const named = byName<CatalogSkillLine>("skillline", name);
  if (!named || isExcludedSkillLine(named.entry)) return null;
  return named;
}
export const skillLineCategories = () => categories("skillline").filter((category) => !isExcludedSkillLine({ category }));
export const getSkillsForLine = (lineId: string) =>
  isExcludedCatalogLineId(lineId) ? [] : query<CatalogSkill>("skill", { category: lineId });
export function getSkillByName(name: string): CatalogRow<CatalogSkill> | null {
  const row = byName<CatalogSkill>("skill", name);
  if (!row || isExcludedCatalogLineId(row.entry.lineId)) return null;
  return row;
}

type LoreHit = { icon: string | null; description: string; source: CatalogSource };

function rememberSkill(map: Map<string, LoreHit>, entry: CatalogSkill, source: CatalogSource) {
  const baseIcon = entry.icon ?? null;
  map.set(entry.name.toLowerCase(), { icon: baseIcon, description: entry.description, source });
  for (const m of entry.morphs) {
    map.set(m.name.toLowerCase(), {
      icon: m.icon ?? baseIcon,
      description: m.description || entry.description,
      source,
    });
  }
}

/** Name → icon/description from the encyclopedia (base + morph names). */
export function catalogAbilityLore(): Map<string, LoreHit> {
  const map = new Map<string, LoreHit>();
  for (const { entry, source } of getSkills()) rememberSkill(map, entry, source);
  return map;
}

/**
 * Lore for the names on one character. Avoids parsing the whole skill catalog
 * on every character-page navigation.
 */
export function catalogAbilityLoreFor(names: Iterable<string>): Map<string, LoreHit> {
  const wanted = [...new Set([...names].map((n) => n.trim()).filter(Boolean))];
  const map = new Map<string, LoreHit>();
  if (wanted.length === 0) return map;
  const db = getDb();
  const chunk = 400;
  for (let i = 0; i < wanted.length; i += chunk) {
    const slice = wanted.slice(i, i + chunk);
    const placeholders = slice.map(() => "?").join(", ");
    const rows = db
      .prepare(
        `SELECT json, source FROM catalog
         WHERE domain = 'skill' AND name IN (${placeholders}) COLLATE NOCASE`,
      )
      .all(...slice) as { json: string; source: CatalogSource }[];
    for (const row of rows) {
      const entry = JSON.parse(row.json) as CatalogSkill;
      if (isExcludedCatalogLineId(entry.lineId)) continue;
      rememberSkill(map, entry, row.source);
    }
  }
  // Bar skills are the slotted morph. The catalog row is filed under the base name.
  const missing = wanted.filter((name) => !map.has(name.toLowerCase()));
  for (let i = 0; i < missing.length; i += chunk) {
    const slice = missing.slice(i, i + chunk);
    const placeholders = slice.map(() => "?").join(", ");
    const rows = db
      .prepare(
        `SELECT c.json AS json, c.source AS source FROM catalog AS c
         WHERE c.domain = 'skill' AND EXISTS (
           SELECT 1 FROM json_each(json_extract(c.json, '$.morphs')) AS morph
           WHERE lower(json_extract(morph.value, '$.name')) IN (${placeholders})
         )`,
      )
      .all(...slice.map((name) => name.toLowerCase())) as { json: string; source: CatalogSource }[];
    for (const row of rows) {
      const entry = JSON.parse(row.json) as CatalogSkill;
      if (isExcludedCatalogLineId(entry.lineId)) continue;
      rememberSkill(map, entry, row.source);
    }
  }
  return map;
}

export const getCPStars = (f?: Filters) => query<CatalogCPStar>("cp", f);
export const getCPStarByName = (name: string) => byName<CatalogCPStar>("cp", name);
export const cpCategories = () => categories("cp");

export const getGrimoires = (f?: Filters) => query<CatalogGrimoire>("grimoire", f);
export const getGrimoire = (id: string) => one<CatalogGrimoire>("grimoire", id);
export const getScripts = (f?: Filters) => query<CatalogScript>("script", f);
export const getScript = (id: string) => one<CatalogScript>("script", id);

export const getAchievements = (f?: Filters) => query<CatalogAchievement>("achievement", f);
export const achievementCategories = () => categories("achievement");

export type { CatalogRow };

/** Every recipe and plan from the catalog scan; empty until one (Catalog 0.2.11+). */
export function recipeBook(): CatalogRecipe[] {
  return rememberData("catalog:recipeBook", () => {
    try {
      return getRecipes().map((r) => r.entry);
    } catch {
      return [];
    }
  });
}

/**
 * A stamp of the recipe book: a hash of what it holds, null while there is
 * none. A page carries the stamp and the browser asks for the book under it
 * (`/api/recipe-book`), so the same book is fetched once, however many
 * characters' pages are opened, and again only when a scan changed it.
 */
export function recipeBookStamp(): string | null {
  return rememberData("catalog:recipeBookStamp", () => {
    const entries = recipeBook();
    return entries.length === 0 ? null : createHash("sha1").update(JSON.stringify(entries)).digest("hex").slice(0, 16);
  });
}
