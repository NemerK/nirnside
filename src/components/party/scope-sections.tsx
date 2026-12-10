// The account-wide and across-character sections of Party, shared by the
// Account pages (inventory, sets, styles, houses, achievements) and the
// Across characters page (dailies).
import Link from "next/link";
import { GameIcon } from "@/components/game-icon";
import type { CollectionTab, VaultSection } from "@/components/party/areas";
import { CollectiblesSection } from "@/components/collectibles/section";
import { Empty } from "@/components/party/module";
import { InventoryFilters } from "@/components/inventory-filters";
import { InventoryCategories } from "@/components/inventory-categories";
import { GroupedInventory } from "@/components/party/grouped-inventory";
import { groupItems } from "@/lib/party/inventory";
import { CurrencyTable } from "@/components/currency-table";
import { SetCatalogProvider } from "@/components/set-hover";
import { StickerbookGrid } from "@/components/stickerbook-grid";
import { CollectionSearch } from "@/components/party/collection-search";
import { categoryTree, searchSets } from "@/lib/party/set-collection";
import { AchievementsBoard } from "@/components/achievements-board";
import { DailiesBoard } from "@/components/dailies-board";
import { OutfitBook } from "@/components/outfit-book";
import { outfitBookData } from "@/lib/party/outfit-book";
import {
  getAccount,
  getCharacterBoundAchievements, getCompletedAchievementIds,
  getDataSource,
  getItemFacets,
  getItems,
  getStickerbook,
  type ItemFilters,
} from "@/lib/db/queries";
import { setHref } from "@/lib/db/catalog-queries";
import { loadSetHover } from "@/lib/catalog/hover-sets";
import { withResolvedSet } from "@/lib/catalog/set-brief";
import { hrefForMythicOrSet } from "@/lib/collections/mythic-links";
import { tallyBagFilters } from "@/lib/game/item-category";
import { accountWallet } from "@/lib/snapshot/roster";
import { formatNumber } from "@/lib/format";
import { currentUnix, nextEsoResetAt, resetLabel } from "@/lib/game/daily-reset";
import { resetClock } from "@/lib/db/game-knowledge";
import { communityPledgesForUnix } from "@/lib/game/pledges";
import { presentAccountDailies } from "@/lib/dailies/present";
import { dailiesCharacters, roster } from "@/lib/party/data";
import { Fragment } from "react";


const PAGE_SIZE = 100;

type Params = Record<string, string | string[] | undefined>;

function str(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0] || undefined;
  return v || undefined;
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function withParams(path: string, sp: Params, patch: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const value = str(v);
    if (value) q.set(k, value);
  }
  for (const [k, v] of Object.entries(patch)) {
    if (v) q.set(k, v);
    else q.delete(k);
  }
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

/* ---------------- Inventory: filtered on the server, sent a page at a time ---------------- */

export function InventorySection({ sp }: { sp: Params }) {
  if (str(sp.view) === "currency") {
    const characters = roster();
    const account = safe(() => getAccount(), null);
    return (
      <>
        <p className="mb-4 text-[14px]">
          <Link href="/party/inventory" className="text-accent hover:underline">
            Back to items
          </Link>
        </p>
        <CurrencyTable characters={characters} wallet={accountWallet(characters, account)} currencies={account?.currencies ?? {}} />
      </>
    );
  }

  const filters: ItemFilters = {
    search: str(sp.search),
    location: str(sp.location),
    quality: str(sp.quality),
    setName: str(sp.setName),
    trait: str(sp.trait),
    owner: str(sp.owner),
  };
  const bag = str(sp.bag);
  const sub = str(sp.sub);
  const page = Math.max(1, Number(str(sp.page) ?? 1) || 1);
  const hover = loadSetHover();
  let items = safe(() => getItems({ ...filters, setName: undefined }), []).map((it) => withResolvedSet(it, hover.known));
  if (filters.setName) items = items.filter((it) => it.setName === filters.setName);
  const untagged = items.filter((it) => !it.bagCategory).length;
  const tallied = tallyBagFilters(items);
  if (bag) items = items.filter((it) => it.bagCategory === bag);
  if (sub) items = items.filter((it) => it.bagSubtype === sub);
  const facets = safe(() => getItemFacets(), { locations: [], qualities: [], sets: [], traits: [], owners: [] });
  const groups = groupItems(items);
  const pages = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shownGroups = groups.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const shown = shownGroups.map((g) => g.item);
  const characterIds = Object.fromEntries(roster().map((ch) => [ch.name, ch.id]));
  const mythics = safe(() => getAccount()?.mythics ?? [], []);
  const setHrefs: Record<string, string> = {};
  for (const it of shown) {
    if (!it.setName) continue;
    const key = `${it.setId ?? ""}|${it.setName}`;
    if (!setHrefs[key]) {
      setHrefs[key] = hrefForMythicOrSet(mythics, { name: it.setName, setId: it.setId }, setHref({ name: it.setName, setId: it.setId }));
    }
  }
  const totalCount = items.reduce((n, it) => n + it.count, 0);
  const sets = new Set(shown.map((it) => it.setName).filter(Boolean));

  return (
    <SetCatalogProvider sets={hover.briefs.filter((b) => sets.has(b.name))}>
      <div className="mb-3 space-y-3">
        <InventoryCategories counts={tallied.counts} labels={tallied.labels} untagged={untagged} />
        <InventoryFilters facets={facets} />
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-fg-muted">
        <span>
          {formatNumber(groups.length)} kinds of item · {formatNumber(totalCount)} items in {formatNumber(items.length)} stacks
          {pages > 1 ? ` · showing ${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, groups.length)}` : ""}
        </span>
        <Link href="/party/inventory?view=currency" className="text-accent hover:underline">
          Currencies per character
        </Link>
      </div>
      {shown.length === 0 ? (
        <Empty>No items match. Clear a filter to see more.</Empty>
      ) : (
        <GroupedInventory groups={shownGroups} setHrefs={setHrefs} characterIds={characterIds} />
      )}
      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
          {current > 1 ? (
            <Link href={withParams("/party/inventory", sp, { page: String(current - 1) })} className="rounded-lg border border-border px-3 py-1.5 text-fg hover:border-border-strong">
              Previous
            </Link>
          ) : null}
          <span className="px-2 text-fg-muted">
            Page {current} of {pages}
          </span>
          {current < pages ? (
            <Link href={withParams("/party/inventory", sp, { page: String(current + 1) })} className="rounded-lg border border-border px-3 py-1.5 text-fg hover:border-border-strong">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </SetCatalogProvider>
  );
}

/* ---------------- Set collection: one category at a time ---------------- */

export function SetsSection({ sp }: { sp: Params }) {
  const all = safe(() => getStickerbook(), []);
  if (all.length === 0) return <Empty>Your set collection fills in after a logout with the addon on.</Empty>;
  const tree = categoryTree(all);
  const q = (str(sp.q) ?? "").trim();
  const mythics = safe(() => getAccount()?.mythics ?? [], []);
  const withHref = (list: typeof all) => list.map((s) => ({ ...s, href: setHref({ name: s.name, setId: s.setId }) }));
  const search = <CollectionSearch placeholder="Search every set or piece" initial={q} />;

  // Searching looks through every category, so a set is found wherever it lives.
  const found = q ? searchSets(all, q) : [];
  const hits = new Map<string, number>();
  for (const s of found) hits.set(s.category || "Other", (hits.get(s.category || "Other") ?? 0) + 1);

  const chosen = q && hits.size > 0
    ? [...hits.entries()].sort((a, b) => b[1] - a[1])[0][0]
    : (tree.find((c) => c.name === str(sp.cat))?.name ?? tree[0].name);
  const inCategory = all.filter((s) => (s.category || "Other") === chosen);
  // Large categories (Overland, Dungeons…) open one zone at a time.
  const node = tree.find((c) => c.name === chosen)!;
  const split = inCategory.length > 30 && node.subs.length > 1;
  const sub = split ? (node.subs.find((x) => x.name === str(sp.sub))?.name ?? node.subs[0].name) : null;
  const pool = sub ? inCategory.filter((s) => s.subcategory === sub) : inCategory;
  const SETS_PER_PAGE = 60;
  const setPages = pool.length > SETS_PER_PAGE ? Math.ceil(pool.length / SETS_PER_PAGE) : 1;
  const setPage = Math.min(setPages, Math.max(1, Number(str(sp.page) ?? 1) || 1));
  const sets = setPages > 1 ? pool.slice((setPage - 1) * SETS_PER_PAGE, setPage * SETS_PER_PAGE) : pool;
  const catHref = (cat: string, subName?: string) =>
    `/party/collections?tab=sets&cat=${encodeURIComponent(cat)}${subName ? `&sub=${encodeURIComponent(subName)}` : ""}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <nav
        aria-label="Set categories"
        className="max-h-64 overflow-y-auto pr-1 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)] lg:self-start"
      >
        <div className="mb-3 grid grid-cols-2 gap-2 px-1">
          <div>
            <p className="text-[11.5px] text-fg-subtle">Pieces</p>
            <p className="text-[14px] tabular-nums text-fg">
              {all.reduce((n, x) => n + x.collected, 0).toLocaleString()}
              <span className="text-fg-subtle"> / {all.reduce((n, x) => n + x.total, 0).toLocaleString()}</span>
            </p>
          </div>
          <div>
            <p className="text-[11.5px] text-fg-subtle">Complete sets</p>
            <p className="text-[14px] tabular-nums text-fg">
              {all.filter((x) => x.total > 0 && x.collected === x.total).length}
              <span className="text-fg-subtle"> / {all.length}</span>
            </p>
          </div>
        </div>
        <ul className="space-y-0.5">
          {tree.map((c) => {
            const on = c.name === chosen && !q;
            const n = hits.get(c.name) ?? 0;
            const done = c.total > 0 && c.collected === c.total;
            const pct = c.total > 0 ? Math.round((c.collected / c.total) * 100) : 0;
            return (
              <li key={c.name}>
                <Link
                  href={catHref(c.name)}
                  aria-current={on ? "page" : undefined}
                  className={`block rounded-lg px-3 py-2 ${
                    on ? "bg-accent-soft text-fg" : q && n === 0 ? "text-fg-subtle/60 hover:text-fg-muted" : "text-fg-muted hover:bg-surface-2/60 hover:text-fg"
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-2 text-[13px]">
                    <span className="truncate">{c.name}</span>
                    {q ? (
                      n > 0 ? <span className="shrink-0 rounded bg-accent-soft px-1.5 text-[11px] text-fg">{n}</span> : null
                    ) : (
                      <span className={`shrink-0 text-[11px] tabular-nums ${done ? "text-ok" : "text-fg-subtle"}`}>
                        {c.collected}/{c.total}
                      </span>
                    )}
                  </span>
                  {q ? null : (
                    <span className="mt-1.5 block h-[3px] rounded-full bg-meter-track" aria-hidden>
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${pct}%`, background: done ? "var(--ok)" : "var(--meter)" }}
                      />
                    </span>
                  )}
                </Link>
                {on && split ? (
                  <ul className="mb-1 ml-3 mt-0.5 border-l border-border/70 pl-2">
                    {c.subs.map((x) => (
                      <li key={x.name}>
                        <Link
                          href={catHref(c.name, x.name)}
                          aria-current={x.name === sub ? "page" : undefined}
                          className={`flex items-baseline justify-between gap-2 rounded-md px-2 py-1 text-[12px] ${
                            x.name === sub ? "bg-surface-2 text-fg" : "text-fg-muted hover:text-fg"
                          }`}
                        >
                          <span className="truncate">{x.name}</span>
                          <span className={`shrink-0 tabular-nums ${x.collected === x.total ? "text-ok" : "text-fg-subtle"}`}>
                            {x.collected}/{x.total}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="min-w-0">
        {q ? (
          found.length === 0 ? (
            <>
              <div className="mb-3 flex">{search}</div>
              <Empty>
                No set or piece in your collection matches “{q}”. Check the spelling, or search the{" "}
                <Link href={`/party/library/sets?search=${encodeURIComponent(q)}`} className="text-accent hover:underline">
                  Library
                </Link>
                .
              </Empty>
            </>
          ) : (
            <StickerbookGrid
              contained
              compact
              grouped
              searchSlot={search}
              heading={`Matching “${q}”`}
              mythics={mythics}
              sets={withHref(found.slice(0, 60))}
            />
          )
        ) : (
          <>
            <StickerbookGrid
              contained
              compact
              searchSlot={search}
              heading={sub ? `${chosen} › ${sub}` : chosen}
              mythics={mythics}
              sets={withHref(sets)}
            />
            {setPages > 1 ? (
              <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
                {setPage > 1 ? (
                  <Link
                    href={withParams("/party/collections", sp, { cat: chosen, sub: sub ?? undefined, page: String(setPage - 1) })}
                    className="rounded-lg border border-border px-3 py-1.5 text-fg hover:border-border-strong"
                  >
                    Previous
                  </Link>
                ) : null}
                <span className="px-2 text-fg-muted">
                  Sets {(setPage - 1) * SETS_PER_PAGE + 1}–{Math.min(setPage * SETS_PER_PAGE, pool.length)} of {pool.length}
                </span>
                {setPage < setPages ? (
                  <Link
                    href={withParams("/party/collections", sp, { cat: chosen, sub: sub ?? undefined, page: String(setPage + 1) })}
                    className="rounded-lg border border-border px-3 py-1.5 text-fg hover:border-border-strong"
                  >
                    Next
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- The rest reuse the existing boards ---------------- */

export function DailiesSection() {
  const account = safe(() => getAccount(), null);
  const region = resetClock(account?.region === "NA" ? "NA" : "EU");
  const now = currentUnix();
  const isSample = safe(() => getDataSource(), null)?.kind === "sample";
  const todayPledges = communityPledgesForUnix(now, region);
  const rows = presentAccountDailies(dailiesCharacters(), now, { treatAsFresh: isSample, todayPledges, region });
  return (
    <DailiesBoard now={now}
      rows={rows}
      resetAt={nextEsoResetAt(now, region)}
      todayPledges={todayPledges}
      resetLabel={resetLabel(region)}
    />
  );
}

export function StylesSection({ sp }: { sp: Params }) {
  const data = outfitBookData();
  return <OutfitBook book={data.book} knownStyles={data.knownStyles} initialQuery={str(sp.q)} />;
}

export function HousesSection() {
  const houses = safe(() => getAccount()?.houses ?? [], []);
  const library = (
    <p className="mb-3 text-[13px] text-fg-muted">
      Every house in the game, with where it comes from and what it holds, is in the{" "}
      <Link href="/party/library/houses" className="text-accent hover:underline">
        Library
      </Link>
      .
    </p>
  );
  if (houses.length === 0) {
    return (
      <>
        {library}
        <Empty>No houses owned. House banks are never collected.</Empty>
      </>
    );
  }
  return (
    <>
      {library}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {houses.map((h) => (
        <li key={h.collectibleId} className="party-module flex items-start gap-4 px-5 py-4">
          <GameIcon name={h.name} icon={h.icon ?? undefined} size={56} />
          <div className="min-w-0">
            <p className="font-display text-[22px] leading-tight text-fg">{h.name}</p>
            <p className="mt-1 text-[14px] text-fg-muted">
              {h.location ?? "Location unknown"}
              {h.primary ? <span className="ml-2 text-accent">Primary residence</span> : null}
            </p>
            <a href={`/houses/${h.collectibleId}`} className="mt-3 inline-block text-[13px] text-accent hover:underline">
              Photos
            </a>
          </div>
        </li>
      ))}
      </ul>
    </>
  );
}

/** The body of a Collections tab; every look's Collections page renders this under its own heading. */
export function CollectionBody({ tab, sp }: { tab: CollectionTab; sp: Params }) {
  if (tab === "styles") return <StylesSection sp={sp} />;
  if (tab === "collectibles") return <CollectiblesSection sp={sp} />;
  if (tab === "houses") return <HousesSection />;
  return <SetsSection sp={sp} />;
}

export const SECTION_TITLES: Record<Exclude<VaultSection, "">, { title: string; lead: string }> = {
  inventory: { title: "Inventory", lead: "Every bag on the account: worn, backpacks, bank, subscriber bank and craft bag." },
  sets: { title: "Set collection", lead: "Collected and missing set pieces, one category at a time." },
  achievements: { title: "Achievements", lead: "Trial, dungeon and arena clears, as the game reports them." },
  dailies: { title: "Dailies", lead: "Randoms, writs, pledges and zone dailies for every character, against the daily reset." },
  crafting: { title: "Crafting", lead: "What each character has learned: trait research, motif chapters, recipes and furnishing plans." },
  styles: { title: "Outfit styles", lead: "Styles unlocked on the account, as the game's Collections tree lists them." },
  houses: { title: "Houses", lead: "Houses this account owns. House banks are never collected." },
};


export function AchievementsSection() {
  return <AchievementsBoard completedIds={safe(() => getCompletedAchievementIds(), [])} bound={safe(() => getCharacterBoundAchievements(), [])} />;
}
