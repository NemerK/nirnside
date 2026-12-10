import "server-only";
import { readRules } from "../game/rules";

import { ESO_DAILY_RESET_HOUR_UTC } from "../game/daily-reset";
import { getDb, getMeta } from "./index";
import { getAccount, getCharactersFull } from "./queries";
import { CatalogDomain } from "../catalog/schema";
import { catalogBehind, checkHealth, type CatalogRowInput, type HealthCheck } from "../game/health";
import { bundledAddonManifest } from "../setup/install-addons";

/** The catalog's patch, from the scanned rows themselves: the newest API label any of them carries. */
export function catalogPatchNow(): string | null {
  const scanned = (getDb().prepare("SELECT DISTINCT patch FROM catalog WHERE source IN ('ingame', 'published') AND patch LIKE 'API%'").all() as {
    patch: string;
  }[])
    .map((r) => Number(r.patch.slice(3)))
    .filter(Number.isFinite);
  return scanned.length ? `API${Math.max(...scanned)}` : null;
}

/** Whether the game, as of the latest save, is on a newer patch than the catalog (game/health.ts: catalogBehind). */
export function catalogBehindNow(): ReturnType<typeof catalogBehind> {
  return catalogBehind(catalogPatchNow(), getAccount()?.apiVersion ?? null);
}

/** How the last try at reading the player's save file went (snapshot/auto.ts keeps it); null for sample data or none. */
export function latestRead(): { ok: boolean; cutShort?: boolean; error?: string | null; at?: number } | null {
  const read = getMeta<{ kind?: string; ok?: boolean; cutShort?: boolean; error?: string; at?: number }>("dataSource");
  if (!read || read.kind === "sample" || typeof read.ok !== "boolean") return null;
  return { ok: read.ok, cutShort: read.cutShort === true, error: read.error ?? null, at: read.at };
}

/** Nirnside's health check on what it holds now (game/health.ts). */
export function dataHealth(now: number = Math.floor(Date.now() / 1000)): HealthCheck[] {
  const db = getDb();
  const catalog: CatalogRowInput[] = [];
  for (const r of db.prepare("SELECT domain, id, source, json FROM catalog").all() as {
    domain: string;
    id: string;
    source: string;
    json: string;
  }[]) {
    const domain = CatalogDomain.safeParse(r.domain);
    if (domain.success) catalog.push({ domain: domain.data, id: r.id, source: r.source, entry: JSON.parse(r.json) });
  }
  const account = getAccount();
  const items = (db.prepare("SELECT name, json_extract(json, '$.bagCategory') AS tab FROM items").all() as {
    name: string;
    tab: string | null;
  }[]).map((i) => ({ name: i.name, placed: !!i.tab }));
  const apis = ["NirnsideSnapshot", "NirnsideCatalog"]
    .map((a) => bundledAddonManifest(a).apiVersion)
    .filter((v): v is number => v != null);
  return checkHealth({
    now,
    catalog,
    catalogPatch: catalogPatchNow(),
    characters: getCharactersFull(),
    account: account
      ? {
          apiVersion: account.apiVersion ?? null,
          lastSnapshot: account.lastSnapshot ?? null,
          rulesFromGame: readRules(account.rules, ESO_DAILY_RESET_HOUR_UTC[account.region === "NA" ? "NA" : "EU"]).source,
        }
      : null,
    items,
    addonApiVersion: apis.length ? Math.min(...apis) : null,
    latestRead: latestRead(),
  });
}
