"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { Search, Trophy } from "lucide-react";
import { CheckBox } from "@/components/check-box";
import { SortHeader, useSort } from "@/components/sort-header";
import { PageScroll, StickyMenu } from "@/components/ui";
import {
  PITHKA_TABS,
  allTrackedIds,
  type BoundAchievement,
  type PithkaInstance,
  type PithkaTab,
} from "@/lib/game/pithka";
import { sortRows } from "@/lib/ui/column-sort";

type Filter = "all" | "done" | "todo";

/** A rendered column, driven off the Pithka fields for the active tab. */
type Col =
  | { kind: "check"; field: CheckField; label: string; tip?: string }
  | { kind: "named"; id: NamedField; name: NameField; label: string }
  | { kind: "chaTri"; label: string };

type CheckField = "vet" | "hm" | "sr" | "nd";
type NamedField = "phm1" | "phm2" | "hm" | "tri" | "ext";
type NameField = "phm1Name" | "phm2Name" | "hmName" | "triName" | "extName";

const COLUMNS: Record<PithkaTab, Col[]> = {
  Trials: [
    { kind: "check", field: "vet", label: "Vet", tip: "Veteran clear" },
    { kind: "named", id: "phm1", name: "phm1Name", label: "Partial HM" },
    { kind: "named", id: "phm2", name: "phm2Name", label: "Partial HM" },
    { kind: "named", id: "hm", name: "hmName", label: "Hard Mode" },
    { kind: "named", id: "tri", name: "triName", label: "Trifecta" },
    { kind: "named", id: "ext", name: "extName", label: "Extra" },
  ],
  "Trifecta Dungeons": [
    { kind: "check", field: "vet", label: "Vet", tip: "Veteran clear" },
    { kind: "check", field: "hm", label: "HM", tip: "Hard Mode" },
    { kind: "check", field: "sr", label: "SR", tip: "Speed Run" },
    { kind: "check", field: "nd", label: "ND", tip: "No Death" },
    { kind: "chaTri", label: "Challenger & Trifecta" },
    { kind: "named", id: "ext", name: "extName", label: "Extras" },
  ],
  Arenas: [
    { kind: "check", field: "vet", label: "Vet", tip: "Veteran clear" },
    { kind: "check", field: "hm", label: "HM", tip: "Hard Mode" },
    { kind: "check", field: "sr", label: "SR", tip: "Speed Run" },
    { kind: "check", field: "nd", label: "ND", tip: "No Death" },
    { kind: "named", id: "tri", name: "triName", label: "Trifecta" },
    { kind: "named", id: "ext", name: "extName", label: "Extra" },
  ],
  "Base Dungeons": [
    { kind: "check", field: "vet", label: "Vet", tip: "Veteran clear" },
    { kind: "check", field: "hm", label: "HM", tip: "Hard Mode" },
    { kind: "check", field: "sr", label: "SR", tip: "Speed Run" },
    { kind: "check", field: "nd", label: "ND", tip: "No Death" },
  ],
};

function doneRank(id: number | null | undefined, done: Set<number>): number | null {
  if (typeof id !== "number") return null;
  return done.has(id) ? 1 : 0;
}

function columnRank(row: PithkaInstance, col: Col | undefined, done: Set<number>): number | null {
  if (!col) return null;
  if (col.kind === "check") return doneRank(row[col.field], done);
  if (col.kind === "named") return doneRank(row[col.id], done);
  const parts = [doneRank(row.cha, done), doneRank(row.tri, done)].filter((value): value is number => value != null);
  if (parts.length === 0) return null;
  return parts.reduce((sum, value) => sum + value, 0);
}

const ROW_LABEL: Record<PithkaTab, string> = {
  Trials: "Trial",
  "Trifecta Dungeons": "Dungeon",
  Arenas: "Arena",
  "Base Dungeons": "Dungeon",
};

/** Who has each achievement the game keeps for each character, by id. */
type Bound = Map<number, BoundAchievement>;
const BoundContext = createContext<Bound>(new Map());

export function AchievementsBoard({
  completedIds,
  bound = [],
}: {
  completedIds: number[];
  /** The achievements that are each character's own, with who has them (game/pithka.ts). */
  bound?: BoundAchievement[];
}) {
  const done = useMemo(() => new Set(completedIds), [completedIds]);
  const boundById = useMemo<Bound>(() => new Map(bound.map((b) => [b.id, b])), [bound]);
  const [tab, setTab] = useState<PithkaTab>("Trials");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const { sort, onSort, clear } = useSort<string>();

  const rows = useMemo(() => PITHKA_TABS.find((t) => t.id === tab)!.rows, [tab]);
  const cols = COLUMNS[tab];

  const rowIsDone = (r: PithkaInstance) => {
    const ids = allTrackedIds([r]);
    return ids.length > 0 && ids.every((id) => done.has(id));
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q)) return false;
      if (filter === "done" && !rowIsDone(r)) return false;
      if (filter === "todo" && rowIsDone(r)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, search, filter, done]);

  const sorted = useMemo(
    () =>
      sortRows(filtered, sort, (row, key) => {
        if (key === "name") return row.name;
        return columnRank(row, cols[Number(key)], done);
      }),
    [filtered, sort, cols, done],
  );

  const summary = useMemo(() => {
    const ids = allTrackedIds(rows);
    const earned = ids.filter((id) => done.has(id)).length;
    const triIds = rows.map((r) => r.tri).filter((v): v is number => typeof v === "number");
    const triDone = triIds.filter((id) => done.has(id)).length;
    return { earned, total: ids.length, triDone, triTotal: triIds.length };
  }, [rows, done]);

  return (
    <BoundContext.Provider value={boundById}>
    <div className="flex min-h-0 flex-1 flex-col">
      <StickyMenu>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-1.5">
        <div className="flex flex-wrap items-center gap-0.5">
          {PITHKA_TABS.map((t) => (
            <button aria-pressed={tab === t.id}
              key={t.id}
              onClick={() => {
                setTab(t.id);
                clear();
              }}
              className={`rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                tab === t.id ? "bg-accent-soft text-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              {t.id}
            </button>
          ))}
        </div>
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${tab.toLowerCase()}…`}
            className="w-full rounded-md border border-border bg-bg py-1.5 pl-8 pr-3 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
          />
        </div>
        <div className="inline-flex rounded-md border border-border bg-bg p-0.5">
          {(
            [
              ["all", "All"],
              ["done", "Done"],
              ["todo", "Not done"],
            ] as const
          ).map(([k, label]) => (
            <button aria-pressed={filter === k}
              key={k}
              onClick={() => setFilter(k)}
              className={`rounded px-2 py-1 text-sm transition-colors ${
                filter === k ? "bg-accent text-accent-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="px-1 text-sm text-fg-muted">
          {summary.earned}/{summary.total}
          {summary.triTotal > 0 ? ` · ${summary.triDone}/${summary.triTotal} trifectas` : ""}
        </div>
      </div>
      </StickyMenu>

      {/* Grid */}
      <PageScroll>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-2/40 text-left text-xs uppercase tracking-wider text-fg-subtle">
              <th className="sticky left-0 z-10 bg-surface-2/40 px-3 py-2 font-medium">
                <SortHeader label={ROW_LABEL[tab]} column="name" sort={sort} onSort={onSort} />
              </th>
              {cols.map((c, i) => (
                <th
                  key={i}
                  className={`px-3 py-2 font-medium ${c.kind === "check" ? "text-center" : "text-left"}`}
                >
                  <SortHeader
                    label={c.label}
                    column={String(i)}
                    sort={sort}
                    onSort={onSort}
                    align={c.kind === "check" ? "center" : "left"}
                    title={c.kind === "check" ? c.tip : undefined}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.abbv} className="border-b border-border/50 align-middle last:border-0 hover:bg-surface-2/30">
                <td className="sticky left-0 z-10 bg-surface px-3 py-1 font-medium text-fg">{r.name}</td>
                {cols.map((c, i) => (
                  <td key={i} className={`px-3 py-1 ${c.kind === "check" ? "text-center" : ""}`}>
                    {c.kind === "check" && <CheckCell id={r[c.field]} done={done} />}
                    {c.kind === "named" && (
                      <NamedCell id={r[c.id]} name={(r[c.name] as string | undefined) ?? ""} done={done} />
                    )}
                    {c.kind === "chaTri" && <ChaTriCell row={r} done={done} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-border bg-surface/70 px-6 py-10 text-sm text-fg-muted">
          <Trophy className="h-4 w-4" /> Nothing matches these filters.
        </div>
      )}

      <p className="mt-3 text-xs text-fg-subtle">
        Every instance and achievement matches the in-game Pithka tracker exactly. A ticked box is earned, an empty box is not
        yet, and a blank cell means that challenge does not exist for that instance.
        {bound.length > 0 ? " A count beside a box, such as 1/7, is an achievement each character earns for themselves: how many of yours have it." : ""}
      </p>
      </PageScroll>
    </div>
    </BoundContext.Provider>
  );
}

/** A compact challenge column: check (done) / dash (not) / blank (n/a). */
/**
 * How many characters have an achievement that is each character's own,
 * beside its box: "1/7", with the names on hover. Nothing for an
 * achievement that is the account's.
 */
function WhoCount({ id }: { id: number }) {
  const b = useContext(BoundContext).get(id);
  if (!b || b.of === 0) return null;
  return (
    <span className="text-[11px] tabular-nums text-fg-subtle" title={boundTitle(b)}>
      {b.who.length}/{b.of}
    </span>
  );
}

function boundTitle(b: BoundAchievement): string {
  const names = b.who.length <= 6 ? b.who.join(", ") : `${b.who.slice(0, 6).join(", ")} and ${b.who.length - 6} more`;
  return b.who.length === 0 ? `Each character earns this one. None of your ${b.of} has yet.` : `Each character earns this one. Earned on ${names}.`;
}

function CheckCell({ id, done, what }: { id?: number | null; done: Set<number>; what?: string }) {
  const b = useContext(BoundContext).get(id ?? -1);
  if (typeof id !== "number") return <span className="text-fg-subtle/25">·</span>;
  const isDone = done.has(id);
  const title = b ? `${what ? `${what}. ` : ""}${boundTitle(b)}` : `${what ? `${what}: ` : ""}${isDone ? "done" : "not done"}`;
  return (
    // The count hangs beside the box, so every box in a column stays in line.
    <span className="relative inline-flex">
      <CheckBox state={isDone ? "done" : "open"} title={title} className="h-5 w-5" />
      <span className="absolute left-full top-1/2 ml-1.5 -translate-y-1/2">
        <WhoCount id={id} />
      </span>
    </span>
  );
}

/**
 * A named achievement: its name, then the tick box that says whether it is
 * earned (ticked green, or empty), or blank if the instance has none. The
 * name alone must never read as "you have this": an unearned one is quiet
 * and its box is empty.
 */
function NamedCell({ id, name, done }: { id?: number | null; name: string; done: Set<number> }) {
  const b = useContext(BoundContext).get(id ?? -1);
  if (typeof id !== "number") return <span className="text-fg-subtle/25">—</span>;
  const isDone = done.has(id);
  const title = b ? `${name || "Achievement"}. ${boundTitle(b)}` : `${name || "Achievement"}: ${isDone ? "earned" : "not earned"}`;
  return (
    <span className="inline-flex max-w-[16rem] items-center gap-2 text-xs" title={title}>
      <span className={`truncate ${isDone ? "text-fg" : "text-fg-subtle"}`}>{name}</span>
      <CheckBox state={isDone ? "done" : "open"} title={title} />
      <WhoCount id={id} />
    </span>
  );
}

/** Dungeon "Challenger & Trifecta": the Challenger check plus the named Trifecta. */
function ChaTriCell({ row, done }: { row: PithkaInstance; done: Set<number> }) {
  return (
    <div className="flex items-center gap-2">
      {typeof row.cha === "number" && (
        <CheckCell id={row.cha} done={done} what="Challenger" />
      )}
      <NamedCell id={row.tri} name={row.triName ?? ""} done={done} />
    </div>
  );
}
