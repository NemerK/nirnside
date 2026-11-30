import { HaveMark } from "@/components/have";
import { ownedState } from "@/lib/ui/have";
import Link from "next/link";
import { GameIcon } from "@/components/game-icon";
import {
  SOURCE_KINDS,
  bySourceHint,
  filterGroups,
  sourceTallies,
  type CollectibleReading,
  type CollectionGroup,
  type OwnedFilter,
  type SourceKind,
} from "@/lib/game/collectibles";
import { collectiblesPageData, type CrateRow } from "@/lib/party/collectibles";
import { CollectibleSearch } from "./search";

/**
 * The account's collectibles, written once for every look: the game's
 * Collections tree by category, or everything that shares a source (which
 * is how the Crown Crates view is made). Links are relative, so the page
 * works as its own address in Atlas and as a Collections tab elsewhere.
 */

type Params = Record<string, string | string[] | undefined>;

const str = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));

const CHIP = "inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 text-[13px]";
const CHIP_ON = "border-accent/50 bg-accent-soft text-fg";
const CHIP_OFF = "border-border text-fg-muted hover:text-fg";

/** A relative link that keeps every current choice except the ones changed (null clears one). */
function hrefWith(sp: Params, changes: Record<string, string | null>): string {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const value = str(v);
    if (value) next.set(k, value);
  }
  for (const [k, v] of Object.entries(changes)) {
    if (v == null || v === "") next.delete(k);
    else next.set(k, v);
  }
  const query = next.toString();
  return query ? `?${query}` : "?";
}

/** Under a source heading the tile says where the collectible sits in the tree; under the tree, where it comes from. */
function Tile({ c, second }: { c: CollectibleReading; second: "hint" | "place" }) {
  const line = second === "hint" ? c.hint : [c.category, c.subcategory].filter(Boolean).join(", ");
  return (
    <li
      className="flex items-start gap-2.5 rounded-lg border border-border/60 px-2.5 py-2"
      title={[c.description, c.owned === true ? "Unlocked" : c.owned === false ? "Not unlocked" : null].filter(Boolean).join("\n\n") || undefined}
    >
      <span className={c.owned === false ? "opacity-45 grayscale" : undefined}>
        <GameIcon name={c.name} icon={c.icon} size={36} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-[13px] leading-snug ${c.owned === false ? "text-fg-muted" : "text-fg"}`}>{c.name}</p>
        {line ? <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-fg-subtle">{line}</p> : null}
      </div>
      {c.owned != null ? <HaveMark state={ownedState(c.owned)} size={16} title={c.owned ? "Unlocked" : "Not unlocked"} /> : null}
    </li>
  );
}

function Groups({ groups, wholeGroups, known, second }: { groups: CollectionGroup[]; wholeGroups: readonly CollectionGroup[]; known: boolean; second: "hint" | "place" }) {
  if (groups.length === 0) return <p className="text-[13px] text-fg-subtle">Nothing here matches.</p>;
  const whole = new Map(wholeGroups.map((g) => [g.name, g]));
  return (
    <div className="space-y-6">
      {groups.map((g) => {
        const all = whole.get(g.name) ?? g;
        return (
          <section key={g.name}>
            <h3 className="mb-2 flex flex-wrap items-baseline gap-x-2 text-[14px] font-semibold text-fg">
              <span className="max-w-[80ch]">{g.name}</span>
              <span className="text-[12px] font-normal tabular-nums text-fg-subtle">{known ? `${all.owned} of ${all.total}` : all.total}</span>
            </h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2">
              {g.items.map((c) => (
                <Tile key={c.collectibleId} c={c} second={second} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Crates({ owned, onSale, known }: { owned: CrateRow[]; onSale: CrateRow | null; known: boolean }) {
  const card = (c: CrateRow, label: string) => (
    <li key={`${label}-${c.crateId}`} className="flex items-start gap-3 rounded-xl border border-border bg-surface/70 p-3">
      <GameIcon name={c.name} icon={c.icon} size={44} />
      <div className="min-w-0">
        <p className="text-[12px] text-fg-subtle">{label}</p>
        <p className="text-[14px] text-fg">{c.name}</p>
        {c.description ? <p className="mt-0.5 line-clamp-3 text-[12px] leading-snug text-fg-muted">{c.description}</p> : null}
      </div>
    </li>
  );
  return (
    <div className="mb-5">
      {!known ? (
        <p className="text-[13px] text-fg-subtle">The crates you hold and the season on sale are saved from Snapshot 0.9.52.</p>
      ) : owned.length === 0 && !onSale ? (
        <p className="text-[13px] text-fg-subtle">No unopened crates held, and the game names no season on sale.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {onSale ? card(onSale, "On sale now") : null}
          {owned.map((c) => card(c, c.count != null ? `You hold ${c.count} unopened` : "You hold these"))}
        </ul>
      )}
      <p className="mt-3 max-w-[90ch] text-[12px] leading-relaxed text-fg-subtle">
        The game lets an addon see a crate&apos;s contents only while one is being opened, so this lists every collectible whose own source line
        names Crown Crates, gathered under that line. Reward tiers, Crown Gem prices and the consumables in a crate are not available.
      </p>
    </div>
  );
}

export function CollectiblesSection({ sp }: { sp: Params }) {
  const data = collectiblesPageData();
  const { collection } = data;
  if (!data.catalogued) {
    return (
      <p className="rounded-xl border border-border bg-surface/70 px-4 py-3 text-[13px] text-fg-muted">
        Mounts, pets, costumes, mementos and the rest of the Collections window are listed by a catalog scan. Run{" "}
        <code className="rounded bg-surface-2 px-1 text-fg">/nirncatalog</code> with Catalog 0.2.15 or newer while AFK, then{" "}
        <code className="rounded bg-surface-2 px-1 text-fg">/reloadui</code>. What you have unlocked is saved at every logout from Snapshot 0.9.52.
      </p>
    );
  }

  const src = SOURCE_KINDS.find((k) => k.id === str(sp.src))?.id as SourceKind | undefined;
  const category = src ? null : (collection.categories.find((c) => c.name === str(sp.cat)) ?? collection.categories[0] ?? null);
  const show: OwnedFilter = collection.ownershipKnown && (str(sp.show) === "owned" || str(sp.show) === "missing") ? (str(sp.show) as OwnedFilter) : "all";
  const query = str(sp.q);

  const wholeGroups = src ? bySourceHint(collection, src) : (category?.groups ?? []);
  const sub = !src && category && category.groups.length > 1 ? category.groups.find((g) => g.name === str(sp.sub)) : undefined;
  const groups = filterGroups(sub ? [sub] : wholeGroups, show, query);
  const sources = sourceTallies(collection);
  const count = (owned: number, total: number) => (collection.ownershipKnown ? `${owned}/${total}` : String(total));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <p className="text-[13px] text-fg-muted">
          {collection.ownershipKnown
            ? `${collection.owned.toLocaleString()} of ${collection.total.toLocaleString()} unlocked.`
            : `${collection.total.toLocaleString()} collectibles. Log in once with Snapshot 0.9.52 to mark the ones you have.`}
        </p>
        <CollectibleSearch key={query} initial={query} />
        {collection.ownershipKnown ? (
          <nav aria-label="Show" className="flex gap-1">
            {(["all", "owned", "missing"] as const).map((id) => (
              <Link key={id} href={hrefWith(sp, { show: id === "all" ? null : id })} scroll={false} aria-current={show === id ? "page" : undefined} className={`${CHIP} ${show === id ? CHIP_ON : CHIP_OFF}`}>
                {id === "all" ? "All" : id === "owned" ? "Unlocked" : "Missing"}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>

      <nav aria-label="Category" className="mb-2 flex flex-wrap gap-1.5">
        {collection.categories.map((c) => (
          <Link key={c.name} href={hrefWith(sp, { cat: c.name, src: null, sub: null })} scroll={false} aria-current={category?.name === c.name ? "page" : undefined} className={`${CHIP} ${category?.name === c.name ? CHIP_ON : CHIP_OFF}`}>
            {c.name}
            <span className="text-[12px] tabular-nums text-fg-subtle">{count(c.owned, c.total)}</span>
          </Link>
        ))}
      </nav>
      <nav aria-label="By source" className="mb-4 flex flex-wrap items-baseline gap-1.5">
        <span className="mr-1 text-[12px] text-fg-subtle">By source</span>
        {sources.map((s) => (
          <Link key={s.id} href={hrefWith(sp, { src: s.id, cat: null, sub: null })} scroll={false} aria-current={src === s.id ? "page" : undefined} className={`${CHIP} ${src === s.id ? CHIP_ON : CHIP_OFF}`}>
            {s.label}
            <span className="text-[12px] tabular-nums text-fg-subtle">{count(s.owned, s.total)}</span>
          </Link>
        ))}
      </nav>

      {!src && category && category.groups.length > 1 ? (
        <nav aria-label={`${category.name}, by kind`} className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <Link href={hrefWith(sp, { sub: null })} scroll={false} className={!sub ? "text-fg" : "text-fg-muted hover:text-fg"}>
            All
          </Link>
          {category.groups.map((g) => (
            <Link key={g.name} href={hrefWith(sp, { sub: g.name })} scroll={false} className={sub?.name === g.name ? "text-fg" : "text-fg-muted hover:text-fg"}>
              {g.name} <span className="text-[12px] tabular-nums text-fg-subtle">{count(g.owned, g.total)}</span>
            </Link>
          ))}
        </nav>
      ) : null}

      {src === "crate" ? <Crates {...data.crates} /> : null}
      {src && src !== "crate" ? (
        <p className="mb-4 max-w-[90ch] text-[12px] leading-relaxed text-fg-subtle">
          Gathered by the words in each collectible&apos;s own source line, which is shown above every group. It is the game&apos;s sentence, sorted, not a fact of its own.
        </p>
      ) : null}

      <Groups groups={groups} wholeGroups={wholeGroups} known={collection.ownershipKnown} second={src ? "place" : "hint"} />
    </div>
  );
}
