"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FilterBar } from "@/components/filter-bar";
import { GameIcon } from "@/components/game-icon";
import { HaveCount, HaveMark } from "@/components/have";
import { PageScroll, StickyMenu } from "@/components/ui";
import { OUTSIDE_COLLECTION } from "@/lib/party/set-collection";
import { filterCounts, filterRows } from "@/lib/ui/row-filter";
import { haveFilters, haveGroups, haveTag, type HaveState } from "@/lib/ui/have";

export interface SetTile {
  id: string;
  name: string;
  href: string;
  icon: string | null;
  /** Shown only when the row is not from an in-game scan. */
  unverified: boolean;
  group: string;
  groupOrder: number;
  place: string | null;
  placeOrder: number;
  have: number | null;
  total: number | null;
  held: number;
  state: HaveState;
}

const FILTERS = haveFilters({ have: "Complete", partly: "In progress", missing: "Not started" });

/**
 * Every set, under the set collection's own categories, with what is
 * collected plain on each: a filled check for a complete set, a ring for
 * one in progress, an empty ring for one not started. The category cards
 * at the top say how far each category is and open it alone.
 */
export function SetLibrary({ sets, initialSearch = "" }: { sets: SetTile[]; initialSearch?: string }) {
  const [tag, setTag] = useState<string | null>(null);
  const [query, setQuery] = useState(initialSearch);
  const [group, setGroup] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      [...sets]
        .sort((a, b) => a.placeOrder - b.placeOrder || (a.place ?? "").localeCompare(b.place ?? "") || a.name.localeCompare(b.name))
        .map((s) => ({ ...s, tags: [haveTag(s.state)], text: `${s.name} ${s.place ?? ""} ${s.group}`, sort: [] })),
    [sets],
  );
  const chips = useMemo(() => filterCounts(rows, FILTERS), [rows]);
  const activeTag = tag && chips.some((c) => c.id === tag) ? tag : null;
  const categories = useMemo(() => haveGroups(rows), [rows]);
  const activeGroup = group && categories.some((c) => c.name === group) ? group : null;
  const shown = useMemo(() => {
    const kept = filterRows(rows, activeTag, query);
    return haveGroups(activeGroup ? kept.filter((s) => s.group === activeGroup) : kept);
  }, [rows, activeTag, query, activeGroup]);
  const count = shown.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StickyMenu>
        <FilterBar chips={chips} tag={activeTag} onTag={setTag} searchable query={query} onQuery={setQuery} shown={count} total={rows.length} label="sets" />
      </StickyMenu>
      <PageScroll>
        <nav aria-label="Set categories" className="mb-6 grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-2">
          {categories.map((c) => {
            const on = activeGroup === c.name;
            return (
              <button
                key={c.name}
                type="button"
                aria-pressed={on}
                onClick={() => setGroup(on ? null : c.name)}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${on ? "border-accent/60 bg-accent-soft" : "border-border bg-surface/70 hover:border-accent/40"}`}
              >
                <span className="block text-[13px] font-medium text-fg">{c.name}</span>
                {c.tally.total > 0 ? (
                  <HaveCount have={c.tally.have} total={c.tally.total} word="complete" className="mt-1" />
                ) : (
                  <span className="mt-1 block text-[13px] text-fg-subtle">
                    {c.items.length} {c.items.length === 1 ? "set" : "sets"}
                    {c.name === OUTSIDE_COLLECTION ? ", not collected by piece" : ""}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {shown.length === 0 ? (
          <p className="text-sm text-fg-muted">
            {activeGroup ? `No sets in ${activeGroup} match.` : "No sets match."}{" "}
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => {
                setTag(null);
                setQuery("");
                setGroup(null);
              }}
            >
              Show all {rows.length}
            </button>
          </p>
        ) : (
          <div className="space-y-7 pb-6">
            {shown.map((g) => {
              // The heading always counts the whole category, so a filter never changes how far along it reads.
              const whole = categories.find((c) => c.name === g.name) ?? g;
              return (
              <section key={g.name} aria-label={g.name}>
                <h2 className="mb-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border pb-1.5">
                  <span className="text-[15px] font-medium text-fg">{g.name}</span>
                  <span className="text-[13px] text-fg-muted">
                    {whole.tally.total > 0 ? (
                      <>
                        <span className="tabular-nums text-fg">{whole.tally.have}</span> of <span className="tabular-nums">{whole.tally.total}</span> complete
                        {whole.tally.partly > 0 ? <span className="text-fg-subtle">, {whole.tally.partly} in progress</span> : null}
                      </>
                    ) : (
                      `${whole.items.length} ${whole.items.length === 1 ? "set" : "sets"}`
                    )}
                    {g.items.length < whole.items.length ? <span className="text-fg-subtle"> · showing {g.items.length}</span> : null}
                  </span>
                </h2>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {g.items.map((s) => (
                    <li key={s.id}>
                      <SetCard set={s} />
                    </li>
                  ))}
                </ul>
              </section>
              );
            })}
          </div>
        )}
      </PageScroll>
    </div>
  );
}

function SetCard({ set: s }: { set: SetTile }) {
  const none = s.state === "none";
  const pieces = s.have != null && s.total != null ? `${s.have}/${s.total}` : null;
  const title =
    s.state === "all"
      ? "Every piece collected"
      : s.state === "some"
        ? `${s.have} of ${s.total} pieces collected`
        : s.state === "none"
          ? "No piece collected yet"
          : s.group === OUTSIDE_COLLECTION
            ? "Not in the set collection, so there are no pieces to collect"
            : "No save has read your set collection yet";
  return (
    <Link
      href={s.href}
      className="group flex h-full items-center gap-3 rounded-xl border border-border bg-surface/70 px-3 py-2.5 transition-colors hover:border-accent/50 hover:bg-surface-2"
    >
      <span className={none ? "opacity-45 grayscale" : undefined}>
        <GameIcon name={s.name} icon={s.icon} size={36} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[14px] leading-snug group-hover:text-accent ${none ? "text-fg-muted" : "text-fg"}`}>{s.name}</span>
        <span className="mt-0.5 block text-[12px] leading-snug text-fg-subtle">
          {[s.place, s.held > 0 ? `${s.held} in bags` : null, s.unverified ? "reference, not scanned" : null].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2" title={title}>
        {pieces ? <span className={`text-[13px] tabular-nums ${s.state === "some" ? "text-fg" : "text-fg-subtle"}`}>{pieces}</span> : null}
        <HaveMark state={s.state} have={s.have ?? undefined} total={s.total ?? undefined} title={title} />
      </span>
    </Link>
  );
}
