"use client";

import { useMemo, useState } from "react";
import { FilterBar } from "@/components/filter-bar";
import { filterCounts, filterRows } from "@/lib/ui/row-filter";
import Link from "next/link";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { classIcon } from "@/lib/classes";
import type { CharacterWorkspaceCard, ProgressTally } from "@/lib/characters/workspace";
import { GalleryLink } from "../gallery-link";
import { GameIcon } from "../game-icon";
import { RoleBadge } from "../role-badge";

function move<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

function Bar({ tally, unscanned }: { tally: ProgressTally; unscanned?: boolean }) {
  if (unscanned || (tally.total === 0 && (tally.unknownCount ?? 0) > 0)) {
    return <span className="text-xs text-fg-subtle">?</span>;
  }
  if (tally.total === 0) {
    return <span className="text-xs text-fg-subtle">—</span>;
  }
  return (
    <div className="flex w-full items-center gap-2">
      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--meter-track,#3e4858)]">
        <div className="h-full rounded-full bg-[var(--meter,#3dce7a)]" style={{ width: `${tally.pct}%` }} />
      </div>
      <span className="w-9 shrink-0 text-right text-xs font-medium tabular-nums text-[var(--meter,#3dce7a)]">
        {tally.pct}%
      </span>
    </div>
  );
}

/**
 * Reorderable roster. The grip is the only drag handle so the name stays a link.
 * Order is saved locally and survives the next snapshot.
 */
type SortKey = "class" | "name" | "role" | "targets" | "research" | "skyshards";

/** Skyshards absorbed, of every one in the game, by character id; a character with no list in its save is absent. */
export type RosterSkyshards = Record<string, { absorbed: number; total: number }>;

function sortValue(card: CharacterWorkspaceCard, key: SortKey, skyshards: RosterSkyshards): string | number {
  if (key === "skyshards") return skyshards[card.id]?.absorbed ?? -1;
  if (key === "class") return card.className;
  if (key === "name") return card.name;
  if (key === "role") return card.roles.map((role) => role.name).join(", ");
  if (key === "targets") return card.mandatoryTargets.pct;
  return card.research.pct;
}

const ROSTER_CARD_FILTERS = [
  { id: "targets", label: "Targets open", title: "Has mandatory targets still to meet" },
  { id: "research", label: "Research left", title: "Has traits still to research" },
];

function rosterCardTags(card: CharacterWorkspaceCard): string[] {
  const tags: string[] = [];
  if (card.mandatoryTargets.total > 0 && card.mandatoryTargets.pct < 100) tags.push("targets");
  if (card.research.total > 0 && card.research.pct < 100) tags.push("research");
  return tags;
}

export function RosterList({
  cards,
  photoCounts = {},
  skyshards = {},
}: {
  cards: CharacterWorkspaceCard[];
  photoCounts?: Record<string, number>;
  skyshards?: RosterSkyshards;
}) {
  const [rows, setRows] = useState(cards);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);

  function toggleSort(key: SortKey) {
    setSort((current) => {
      if (!current || current.key !== key) return { key, dir: "asc" };
      if (current.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  }

  const [tag, setTag] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const tagged = useMemo(() => rows.map((card) => ({ card, tags: rosterCardTags(card), text: `${card.name} ${card.className} ${card.roles.map((r) => r.name).join(" ")}`, sort: [] })), [rows]);
  const chips = useMemo(() => filterCounts(tagged, ROSTER_CARD_FILTERS), [tagged]);
  const activeTag = tag && chips.some((c) => c.id === tag) ? tag : null;

  const shown = useMemo(() => {
    const kept = activeTag || query ? filterRows(tagged, activeTag, query).map((t) => t.card) : rows;
    if (!sort) return kept;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...kept].sort((a, b) => {
      const av = sortValue(a, sort.key, skyshards);
      const bv = sortValue(b, sort.key, skyshards);
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [rows, tagged, sort, activeTag, query, skyshards]);

  async function persist(next: CharacterWorkspaceCard[]) {
    const previous = rows;
    setRows(next);
    try {
      const res = await fetch("/api/roster-order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ order: next.map((row) => row.id) }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setRows(previous);
    }
  }

  function dropOn(sourceId: string, targetId: string) {
    if (!sourceId || sourceId === targetId) return;
    const from = rows.findIndex((row) => row.id === sourceId);
    const to = rows.findIndex((row) => row.id === targetId);
    void persist(move(rows, from, to));
  }

  const columns =
    "grid-cols-[2rem_2.25rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[2rem_2.25rem_minmax(10.5rem,13rem)_9rem_minmax(5.5rem,11.5rem)_minmax(5.5rem,11.5rem)_5.5rem] sm:justify-start sm:gap-x-5";

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <FilterBar
        chips={chips}
        tag={activeTag}
        onTag={setTag}
        searchable={rows.length >= 10}
        query={query}
        onQuery={setQuery}
        shown={shown.length}
        total={rows.length}
        label="characters"
        className="border-b border-border px-3 py-2"
      />
      <div
        className={`hidden items-center border-b border-border px-2 py-2 text-[11px] font-medium text-fg-subtle sm:grid ${columns}`}
      >
        <span aria-hidden="true" />
        <SortHeader label="Class" sortKey="class" sort={sort} onSort={toggleSort} />
        <SortHeader label="Name" sortKey="name" sort={sort} onSort={toggleSort} />
        <SortHeader label="Role" sortKey="role" sort={sort} onSort={toggleSort} />
        <SortHeader label="Targets" sortKey="targets" sort={sort} onSort={toggleSort} />
        <SortHeader label="Research" sortKey="research" sort={sort} onSort={toggleSort} />
        <SortHeader label="Skyshards" sortKey="skyshards" sort={sort} onSort={toggleSort} />
      </div>
      <ul>
        {shown.map((card) => (
          <li
            key={card.id}
            onDragOver={(event) => {
              event.preventDefault();
              if (dragId && dragId !== card.id) setOverId(card.id);
            }}
            onDrop={(event) => {
              event.preventDefault();
              dropOn(event.dataTransfer.getData("text/plain") || dragId || "", card.id);
              setDragId(null);
              setOverId(null);
            }}
            className={`grid items-center gap-y-2 border-b border-border px-2 py-2 last:border-b-0 ${columns} ${
              overId === card.id ? "bg-accent-soft shadow-[inset_0_2px_0_0_var(--accent)]" : ""
            } ${dragId === card.id ? "opacity-40" : ""}`}
          >
            <button
              type="button"
              draggable={!sort}
              aria-label={`Drag ${card.name}`}
              title={sort ? "Clear the column sort to drag" : "Drag to reorder"}
              disabled={!!sort}
              onDragStart={(event) => {
                setDragId(card.id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", card.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
              className={`flex h-8 w-8 items-center justify-center rounded text-fg-subtle hover:bg-surface-2 hover:text-fg ${
                sort ? "cursor-not-allowed opacity-40" : "cursor-grab active:cursor-grabbing"
              }`}
            >
              <GripVertical className="h-4 w-4" />
            </button>
            <GameIcon name={card.className} icon={classIcon(card.className)} size={28} bare />
            <div className="min-w-0">
              <Link href={`/characters/${encodeURIComponent(card.id)}`} className="min-w-0">
                <span className="block truncate text-sm font-medium text-fg hover:text-accent">{card.name}</span>
                <span className="block truncate text-xs text-fg-subtle sm:hidden">{card.className}</span>
              </Link>
              <GalleryLink
                kind="character"
                ownerId={card.id}
                title={card.name}
                detail={`${card.race} ${card.className}`}
                count={photoCounts[card.id] ?? 0}
              />
            </div>
            <div className="col-span-3 min-w-0 pl-11 sm:col-span-1 sm:pl-0">
              <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-fg-subtle sm:hidden">Role</p>
              {card.roles.length === 0 ? (
                <span className="text-xs text-fg-subtle">—</span>
              ) : (
                <span className="flex flex-wrap gap-1">
                  {card.roles.map((role) => (
                    <RoleBadge key={role.id} role={role} />
                  ))}
                </span>
              )}
            </div>
            <div className="col-span-3 min-w-0 pl-11 sm:col-span-1 sm:pl-0">
              <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-fg-subtle sm:hidden">Targets</p>
              <Bar tally={card.mandatoryTargets} unscanned={card.unknown} />
            </div>
            <div className="col-span-3 min-w-0 pl-11 sm:col-span-1 sm:pl-0">
              <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-fg-subtle sm:hidden">Research</p>
              <Bar tally={card.research} unscanned={card.unknown} />
            </div>
            <div className="col-span-3 min-w-0 pl-11 sm:col-span-1 sm:pl-0">
              <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-fg-subtle sm:hidden">Skyshards</p>
              {skyshards[card.id] ? (
                <Link href={`/skill-points/${encodeURIComponent(card.id)}`} className="whitespace-nowrap text-xs tabular-nums text-fg hover:text-accent">
                  {skyshards[card.id].absorbed}
                  <span className="text-fg-subtle"> / {skyshards[card.id].total}</span>
                </Link>
              ) : (
                <span className="text-xs text-fg-subtle" title="No logout with Snapshot 0.9.57 or later on this character">
                  —
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  sort: { key: SortKey; dir: "asc" | "desc" } | null;
  onSort: (key: SortKey) => void;
}) {
  const active = sort?.key === sortKey;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`inline-flex items-center gap-1 text-left uppercase tracking-wider ${
        active ? "text-fg" : "text-fg-subtle hover:text-fg"
      }`}
    >
      {label}
      {active ? (
        sort.dir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
      ) : null}
    </button>
  );
}
