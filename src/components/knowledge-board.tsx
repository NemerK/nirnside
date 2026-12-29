"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, Minus, Search } from "lucide-react";
import { Card } from "@/components/ui";
import { Modal } from "@/components/modal";
import { SortHeader, useSort } from "@/components/sort-header";
import { GameIcon } from "@/components/game-icon";
import { classIcon } from "@/lib/classes";
import {
  formatResearchRemaining,
  motifKey,
  type PresentedResearch,
} from "@/lib/knowledge/present";
import type { CellTally, KnowledgeCharacterView, KnowledgeRow, KnowledgeTab } from "@/lib/knowledge/view";
import type { MotifStyle, RecipeList, ResearchLine } from "@/lib/snapshot/schema";
import { RecipeBook, type KnownFilter } from "@/components/party/recipe-book";
import { useRecipeBook } from "@/components/recipe-book-data";
import { sortRows } from "@/lib/ui/column-sort";

export type { CellTally, KnowledgeCharacterView, KnowledgeRow, KnowledgeTab } from "@/lib/knowledge/view";

const TABS: { key: KnowledgeTab; label: string }[] = [
  { key: "research", label: "Research" },
  { key: "motifs", label: "Motifs" },
  { key: "recipes", label: "Recipes" },
  { key: "plans", label: "Plans" },
];


const COLUMNS =
  "grid-cols-[2.5rem_minmax(0,1fr)] sm:grid-cols-[2.5rem_minmax(7rem,1.15fr)_repeat(4,minmax(6.5rem,1fr))]";

/**
 * Everyone's four tallies, and one character's lists in a window.
 *
 * The page sends the lists of one character only, the one its address
 * names (`char`): twenty characters' lists were twelve megabytes. Clicking
 * a row puts that character in the address and the window fills when the
 * lists arrive; closing takes it out again.
 */
export function KnowledgeBoard({
  characters,
  open,
  initialTab,
  initialQuery,
}: {
  characters: KnowledgeRow[];
  /** The character the address names, with their lists; null when it names none. */
  open: KnowledgeCharacterView | null;
  initialTab?: KnowledgeTab;
  initialQuery?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [openId, setOpenId] = useState<string | null>(open?.id ?? null);
  const address = useCallback(
    (id: string | null) => {
      const sp = new URLSearchParams(params.toString());
      if (id) sp.set("char", id);
      else sp.delete("char");
      const query = sp.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );
  const choose = useCallback(
    (id: string) => {
      setOpenId(id);
      address(id);
    },
    [address],
  );
  const close = useCallback(() => {
    setOpenId(null);
    address(null);
  }, [address]);
  const asked = characters.find((c) => c.id === openId) ?? null;
  const { sort, onSort } = useSort<string>();
  const rows = useMemo(
    () =>
      sortRows(characters, sort, (character, key) => {
        if (key === "class") return character.className;
        if (key === "name") return character.name;
        const tally = character.tallies[key as KnowledgeTab];
        if (!tally || !tally.scanned || tally.total <= 0) return null;
        return tally.known / tally.total;
      }),
    [characters, sort],
  );

  if (characters.length === 0) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-surface">
      <div className={`sticky top-0 z-10 hidden shrink-0 items-center gap-3 border-b border-border bg-surface px-3 py-2 text-[11px] font-medium text-fg-subtle sm:grid ${COLUMNS}`}>
        <SortHeader label="Class" column="class" sort={sort} onSort={onSort} />
        <SortHeader label="Name" column="name" sort={sort} onSort={onSort} />
        <SortHeader label="Research" column="research" sort={sort} onSort={onSort} />
        <SortHeader label="Motifs" column="motifs" sort={sort} onSort={onSort} />
        <SortHeader label="Recipes" column="recipes" sort={sort} onSort={onSort} />
        <SortHeader label="Plans" column="plans" sort={sort} onSort={onSort} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ul>
          {rows.map((character) => (
            <li key={character.id} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() => choose(character.id)}
                className={`grid w-full items-center gap-x-3 gap-y-2 px-3 py-2 text-left hover:bg-surface-2 ${COLUMNS}`}
              >
                <GameIcon name={character.className} icon={classIcon(character.className)} size={28} bare />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-fg">{character.name}</span>
                  <span className="block truncate text-xs text-fg-subtle sm:hidden">{character.className}</span>
                </span>
                <ProgressCell label="Research" tally={character.tallies.research} />
                <ProgressCell label="Motifs" tally={character.tallies.motifs} />
                <ProgressCell label="Recipes" tally={character.tallies.recipes} />
                <ProgressCell label="Plans" tally={character.tallies.plans} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      {asked ? (
        <Modal title={asked.name} onClose={close} maxWidthClass="max-w-6xl">
          {open && open.id === asked.id ? (
            <KnowledgeDetail key={open.id} character={open} initialTab={initialTab} initialQuery={initialQuery} />
          ) : (
            <p className="py-6 text-sm text-fg-subtle">Opening {asked.name}…</p>
          )}
        </Modal>
      ) : null}
    </div>
  );
}

/** One character's research, motifs, recipes and plans, without the roster around it. */
export function KnowledgeDetail({
  character,
  initialTab,
  initialQuery,
  fill = false,
  recipeBookStamp = null,
}: {
  character: KnowledgeCharacterView;
  initialTab?: KnowledgeTab;
  initialQuery?: string;
  /** Let the page scroll the content instead of a fixed-height box. */
  fill?: boolean;
  /** The stamp of the catalog's recipe book (Catalog 0.2.11+), fetched under it; null until a scan has one. */
  recipeBookStamp?: string | null;
}) {
  const { entries: recipeBook, waiting } = useRecipeBook(recipeBookStamp);
  const [tab, setTab] = useState<KnowledgeTab>(
    TABS.some((t) => t.key === initialTab) ? initialTab! : "research",
  );
  const [query, setQuery] = useState(initialQuery ?? "");
  const [filter, setFilter] = useState<KnownFilter>("all");
  const q = query.trim().toLowerCase();

  return (
    <div>
      {fill ? null : <p className="mb-3 text-sm text-fg-muted">{character.className}</p>}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-pressed={tab === t.key}
              className={`rounded-md px-2.5 py-1 text-[13px] ${
                tab === t.key ? "bg-accent-soft text-fg ring-1 ring-inset ring-accent/40" : "text-fg-muted hover:text-fg"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter this tab…"
            className="w-full rounded-lg border border-border bg-surface py-1.5 pl-8 pr-3 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
          />
        </div>
        <div className="flex gap-1">
          {(["all", "known", "missing"] as const).map((key) => (
            <button aria-pressed={filter === key}
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-md border px-2 py-1 text-xs capitalize ${
                filter === key
                  ? "border-accent/50 bg-accent-soft text-accent"
                  : "border-border text-fg-subtle hover:text-fg"
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      <div className={fill ? "" : "max-h-[min(68vh,42rem)] overflow-y-auto pr-1"}>
        {!character.scanned ? (
          <Card className="p-4 text-sm text-fg-muted">
            {character.name} has not been logged out with Snapshot 0.9.28 yet. Research, motifs, and recipes stay
            unknown until that scan.
          </Card>
        ) : tab === "research" ? (
          <ResearchPanel research={character.research} query={q} filter={filter} />
        ) : tab === "motifs" ? (
          <MotifPanel styles={character.motifs} query={q} filter={filter} />
        ) : waiting ? (
          <p className="px-1 py-6 text-sm text-fg-subtle">Opening the recipe book…</p>
        ) : recipeBook.some((r) => r.kind === (tab === "plans" ? "furnishing" : "provisioning")) ? (
          <RecipeBook
            entries={recipeBook.filter((r) => r.kind === (tab === "plans" ? "furnishing" : "provisioning"))}
            character={{ recipeLists: [...character.recipes, ...character.plans], craftLevels: character.craftLevels }}
            query={q}
            known={filter}
          />
        ) : (
          <RecipePanel
            lists={tab === "plans" ? character.plans : character.recipes}
            query={q}
            filter={filter}
            empty={tab === "plans" ? "No furnishing plans in the last scan." : "No recipes in the last scan."}
          />
        )}
      </div>
      <p className="mt-3 text-xs text-fg-subtle">
        {character.scribingCount > 0
          ? `${character.scribingCount} scribing scripts already scanned — see `
          : "Scribing scripts are already on the character sheet and in "}
        <Link href="/encyclopedia/scribing" className="text-accent hover:underline">
          Encyclopedia → Scribing
        </Link>
        . Outfit Styles are account-wide on{" "}
        <Link href="/styles" className="text-accent hover:underline">
          Styles
        </Link>
        .
      </p>
    </div>
  );
}

function ProgressCell({ label, tally }: { label: string; tally: CellTally }) {
  return (
    <div className="col-span-2 min-w-0 pl-10 sm:col-span-1 sm:pl-0 sm:pr-6">
      <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-fg-subtle sm:hidden">{label}</p>
      <Bar tally={tally} />
    </div>
  );
}

function Bar({ tally }: { tally: CellTally }) {
  if (!tally.scanned) return <span className="text-xs text-fg-subtle">?</span>;
  if (tally.total <= 0) return <span className="text-xs text-fg-subtle">—</span>;
  const pct = Math.round((tally.known / tally.total) * 100);
  return (
    // The figure leads, under its column's header; the bar follows and stops short of the next column.
    <div className="flex min-w-0 items-center gap-2" title={`${tally.known.toLocaleString("en-US")} of ${tally.total.toLocaleString("en-US")}`}>
      <span className="w-9 shrink-0 text-xs tabular-nums text-fg-muted">{pct}%</span>
      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-ok" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function matchesFilter(known: boolean, filter: KnownFilter): boolean {
  if (filter === "known") return known;
  if (filter === "missing") return !known;
  return true;
}

/** In-game craft-station pins. Research is only these four disciplines. */
const CRAFT_STATION_ICONS: Record<string, string> = {
  blacksmithing: "/esoui/art/icons/servicemappins/servicepin_smithy.dds",
  clothing: "/esoui/art/icons/servicemappins/servicepin_clothier.dds",
  woodworking: "/esoui/art/icons/servicemappins/servicepin_woodworking.dds",
  jewelry: "/esoui/art/icons/servicemappins/servicepin_jewelrycrafting.dds",
  "jewelry crafting": "/esoui/art/icons/servicemappins/servicepin_jewelrycrafting.dds",
};

function craftStationIcon(craft: string, name: string): string | undefined {
  return CRAFT_STATION_ICONS[craft.trim().toLowerCase()] ?? CRAFT_STATION_ICONS[name.trim().toLowerCase()];
}

function ResearchPanel({
  research,
  query,
  filter,
}: {
  research: PresentedResearch;
  query: string;
  filter: KnownFilter;
}) {
  const [craftId, setCraftId] = useState(research.crafts[0]?.craft ?? "");
  if (research.crafts.length === 0) {
    return <Card className="p-4 text-sm text-fg-muted">No smithing research lines in the last scan.</Card>;
  }

  const selected = research.crafts.find((craft) => craft.craft === craftId) ?? research.crafts[0]!;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {research.crafts.map((craft) => {
          const active = craft.craft === selected.craft;
          return (
            <button
              key={craft.craft}
              type="button"
              onClick={() => setCraftId(craft.craft)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 text-xs ${
                active
                  ? "border-accent/50 bg-accent-soft font-medium text-accent"
                  : "border-border text-fg-muted hover:text-fg"
              }`}
            >
              <GameIcon
                name={craft.name}
                icon={craftStationIcon(craft.craft, craft.name)}
                size={18}
                bare
                className="craft-station-icon"
              />
              <span>{craft.name}</span>
              {craft.researching > 0 ? (
                <span className="research-timer rounded bg-amber-500/15 px-1 text-[10px] tabular-nums text-amber-600 dark:text-amber-400">
                  {craft.researching}
                </span>
              ) : null}
            </button>
          );
        })}
        <p className="ml-auto text-xs text-fg-subtle">
          {selected.known}/{selected.total} known
          {selected.maxSlots > 0 ? ` · ${selected.maxSlots} slots` : ""}
        </p>
      </div>
      {/* Every station stays in the layout, stacked, so the pane is as tall as the largest one. */}
      <div className="grid grid-cols-[minmax(0,1fr)]">
        {research.crafts.map((craft) => {
          const active = craft.craft === selected.craft;
          const timers = research.inProgress.filter((row) => row.craft === craft.craft);
          const groups = craft.groups
            .map((group, gi) => {
              const lines = group.lines.filter((line) => {
                if (query && !line.name.toLowerCase().includes(query) && !group.traits.some((t) => t.toLowerCase().includes(query))) {
                  return false;
                }
                if (filter === "all") return true;
                return line.traits.some((t) => matchesFilter(t.known, filter) || (filter === "missing" && t.researching));
              });
              return { gi, group, lines };
            })
            .filter((entry) => entry.lines.length > 0);
          return (
            <div
              key={craft.craft}
              className={`col-start-1 row-start-1 min-w-0 ${active ? "" : "invisible pointer-events-none"}`}
              aria-hidden={active ? undefined : true}
            >
              {timers.length > 0 ? (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {timers.map((row) => (
                    <span
                      key={`${row.craft}-${row.line}-${row.trait}`}
                      className="research-timer rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-300"
                    >
                      {row.line} · {row.trait}
                      {row.remainingSeconds != null ? ` · ${formatResearchRemaining(row.remainingSeconds)}` : ""}
                    </span>
                  ))}
                </div>
              ) : null}
              {groups.length === 0 ? (
                <Card className="p-4 text-sm text-fg-muted">Nothing in {craft.name} matches this filter.</Card>
              ) : (
                <div className="space-y-3">
                  {groups.map(({ gi, group, lines }) => (
                    <ResearchTable key={`${craft.craft}-${gi}`} lines={lines} traits={group.traits} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function traitRank(line: ResearchLine, traitName: string): number | null {
  const trait = line.traits.find((entry) => entry.name === traitName);
  if (!trait) return null;
  if (trait.known) return 2;
  if (trait.researching) return 1;
  return 0;
}

function ResearchTable({ lines, traits }: { lines: ResearchLine[]; traits: string[] }) {
  const { sort, onSort } = useSort<string>();
  const rows = useMemo(
    () =>
      sortRows(lines, sort, (line, key) => {
        if (key === "line") return line.name;
        return traitRank(line, key);
      }),
    [lines, sort],
  );
  return (
    <Card className="overflow-x-auto">
      <table data-crosshair className="w-full min-w-[36rem] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-border text-fg-subtle">
            <th className="px-3 py-2 font-medium">
              <SortHeader label="Line" column="line" sort={sort} onSort={onSort} />
            </th>
            {traits.map((trait) => (
              <th key={trait} className="px-1 py-2 text-center font-medium">
                <SortHeader label={trait} column={trait} sort={sort} onSort={onSort} align="center" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((line) => (
            <tr key={line.name} className="border-b border-border/70 last:border-0">
              <td className="px-3 py-1.5 font-medium text-fg">{line.name}</td>
              {line.traits.map((trait) => (
                <td key={trait.name} className="px-1 py-1.5 text-center">
                  <TraitCell
                    known={trait.known}
                    researching={trait.researching}
                    name={trait.name}
                    remaining={trait.remainingSeconds}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function TraitCell({
  known,
  researching,
  name,
  remaining,
}: {
  known: boolean;
  researching: boolean;
  name: string;
  remaining?: number;
}) {
  const title = researching
    ? `${name} · researching${remaining != null ? ` · ${formatResearchRemaining(remaining)} left at last logout` : ""}`
    : known
      ? `${name} · known`
      : `${name} · unknown`;
  if (known) {
    return (
      <span title={title} className="trait-cell trait-known inline-flex h-5 w-5 items-center justify-center rounded border border-ok/40 bg-ok/10 text-ok">
        <Check className="h-3 w-3" />
      </span>
    );
  }
  if (researching) {
    return (
      <span
        title={title}
        className="trait-cell trait-researching inline-flex h-5 w-5 items-center justify-center rounded border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
      >
        <Minus className="h-3 w-3" />
      </span>
    );
  }
  return (
    <span title={title} className="trait-cell trait-unknown inline-flex h-5 w-5 items-center justify-center rounded border border-border text-fg-subtle">
      <span className="h-1 w-1 rounded-full bg-fg-subtle/50" />
    </span>
  );
}

function MotifPanel({
  styles,
  query,
  filter,
}: {
  styles: MotifStyle[];
  query: string;
  filter: KnownFilter;
}) {
  const visible = useMemo(() => {
    return styles.filter((style) => {
      if (query && !style.name.toLowerCase().includes(query) && !style.chapters.some((c) => c.name.toLowerCase().includes(query))) {
        return false;
      }
      if (filter === "known") return style.known > 0;
      if (filter === "missing") return style.known < style.total;
      return true;
    });
  }, [styles, query, filter]);

  if (styles.length === 0) {
    return <Card className="p-4 text-sm text-fg-muted">No crafting motifs in the Lore Library scan.</Card>;
  }

  return (
    <ul className="space-y-2">
      {visible.map((style) => {
        const complete = style.total > 0 && style.known === style.total;
        return (
          <li key={style.name}>
            <Card className="p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium text-fg">{style.name}</h3>
                <p className="text-xs text-fg-subtle">
                  {style.known}/{style.total}
                  {complete ? " · complete" : ""}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {style.chapters.map((chapter) => (
                  <span
                    key={chapter.name}
                    className={`rounded border px-1.5 py-0.5 text-[11px] ${
                      chapter.known
                        ? "border-ok/40 bg-ok/10 text-ok"
                        : "border-border text-fg-subtle"
                    }`}
                  >
                    {chapter.name}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-fg-subtle">
                Cosmetic unlocks for this look live on{" "}
                <Link href={`/styles?q=${encodeURIComponent(style.name)}`} className="text-accent hover:underline">
                  Outfit Styles
                </Link>
                {motifKey(style.name) ? ` · ${style.name}` : ""}.
              </p>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function RecipePanel({
  lists,
  query,
  filter,
  empty,
}: {
  lists: RecipeList[];
  query: string;
  filter: KnownFilter;
  empty: string;
}) {
  if (lists.length === 0) return <Card className="p-4 text-sm text-fg-muted">{empty}</Card>;

  return (
    <div className="space-y-4">
      {lists.map((list) => {
        const recipes = list.recipes.filter((recipe) => {
          if (query && !recipe.name.toLowerCase().includes(query) && !list.name.toLowerCase().includes(query)) {
            return false;
          }
          return matchesFilter(recipe.known, filter);
        });
        if (query && recipes.length === 0 && !list.name.toLowerCase().includes(query)) return null;
        return (
          <Card key={list.name} className="p-3">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-fg">{list.name}</h3>
              <p className="text-xs text-fg-subtle">
                {list.known}/{list.total}
              </p>
            </div>
            <ul className="columns-1 gap-x-6 sm:columns-2">
              {recipes.map((recipe) => (
                <li key={recipe.name} className="mb-1 flex items-center gap-2 text-sm">
                  {recipe.known ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-ok" />
                  ) : (
                    <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-border" />
                  )}
                  <span className={recipe.known ? "text-fg" : "text-fg-subtle"}>{recipe.name}</span>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
