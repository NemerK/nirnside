"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import { useSort } from "@/components/sort-header";
import { compareSort } from "@/lib/ui/column-sort";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { classColor } from "@/lib/classes";
import type { CatalogRecipe } from "@/lib/catalog/schema";
import {
  KnowledgeDetail,
  listTally,
  motifTally,
  researchTally,
  type CellTally,
  type KnowledgeCharacterView,
  type KnowledgeTab,
} from "@/components/knowledge-board";

const KINDS: { key: KnowledgeTab; label: string; tally: (c: KnowledgeCharacterView) => CellTally }[] = [
  { key: "research", label: "Research", tally: researchTally },
  { key: "motifs", label: "Motifs", tally: motifTally },
  { key: "recipes", label: "Recipes", tally: (c) => listTally(c.scanned, c.recipes) },
  { key: "plans", label: "Plans", tally: (c) => listTally(c.scanned, c.plans) },
];

function Meter({ tally, label }: { tally: CellTally; label: string }) {
  if (!tally.scanned) return <span className="text-[11px] text-fg-subtle">{label} ?</span>;
  const pct = tally.total > 0 ? Math.round((tally.known / tally.total) * 100) : 0;
  // The figure sits right after its own label, so it can't be read as the next cell's.
  return (
    <span className="block min-w-0" title={`${label}: ${tally.known.toLocaleString("en-US")} of ${tally.total.toLocaleString("en-US")}`}>
      <span className="flex items-baseline gap-1.5 text-[11px]">
        <span className="truncate text-fg-subtle">{label}</span>
        <span className="tabular-nums text-fg">{pct}%</span>
      </span>
      <span className="mt-0.5 block h-[3px] rounded-full bg-meter-track" aria-hidden>
        <span
          className="block h-full rounded-full"
          style={{ width: `${pct}%`, background: pct === 100 ? "var(--ok)" : "var(--meter)" }}
        />
      </span>
    </span>
  );
}

type ListSort = "name" | KnowledgeTab;

/** Share known, for sorting. Unscanned characters have none and sort last. */
function share(t: CellTally): number | null {
  return t.scanned && t.total > 0 ? t.known / t.total : null;
}

/**
 * Craft (what each character has learned) the way Atlas organizes it: every character with their
 * research, motifs, recipes and plans at a glance, and the open character's
 * trait grid, motif chapters, recipes and plans beside the list.
 */
export function PartyKnowledge({
  characters,
  initialCharId,
  initialTab,
  recipeBook = [],
}: {
  characters: KnowledgeCharacterView[];
  initialCharId?: string;
  initialTab?: KnowledgeTab;
  /** Every recipe and plan from the catalog scan; empty until one. */
  recipeBook?: CatalogRecipe[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [openId, setOpenId] = useState(
    characters.find((c) => c.id === initialCharId)?.id ?? characters.find((c) => c.scanned)?.id ?? characters[0]?.id,
  );
  const open = characters.find((c) => c.id === openId);
  const { sort, onSort } = useSort<ListSort>();
  const listed = useMemo(() => {
    if (!sort) return characters;
    const value = (c: KnowledgeCharacterView) =>
      sort.key === "name" ? c.name : share(KINDS.find((k) => k.key === sort.key)!.tally(c));
    return [...characters].sort((a, b) => compareSort(value(a), value(b), sort.dir));
  }, [characters, sort]);

  function choose(id: string) {
    setOpenId(id);
    // Keep the choice in the address, so back and reload land on the same character.
    const sp = new URLSearchParams(params.toString());
    sp.set("char", id);
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  if (characters.length === 0) return null;

  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav
        aria-label="Characters"
        className="max-h-72 overflow-y-auto pr-1 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)] lg:self-start"
      >
        {/* Sort the list like a table's columns: click once, again to reverse, a third time for the roster's order. */}
        <div role="group" aria-label="Sort characters by" className="mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 text-[11.5px] text-fg-subtle">
          <span>Sort</span>
          {([{ key: "name", label: "Name" } as const, ...KINDS.map((k) => ({ key: k.key, label: k.label }))]).map((col) => {
            const active = sort?.key === col.key;
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => onSort(col.key)}
                aria-pressed={active}
                title={`Sort by ${col.label}`}
                className={`group/sort inline-flex items-center gap-0.5 ${active ? "text-fg" : "hover:text-fg"}`}
              >
                {col.label}
                {active ? (
                  sort.dir === "asc" ? (
                    <ChevronUp className="h-3 w-3" aria-hidden />
                  ) : (
                    <ChevronDown className="h-3 w-3" aria-hidden />
                  )
                ) : (
                  <ChevronsUpDown className="h-3 w-3 opacity-30 group-hover/sort:opacity-80" aria-hidden />
                )}
              </button>
            );
          })}
        </div>
        <ul className="space-y-1">
          {listed.map((c) => {
            const on = c.id === openId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => choose(c.id)}
                  aria-current={on ? "true" : undefined}
                  className={`w-full rounded-lg px-3 py-2 text-left ${
                    on ? "bg-accent-soft ring-1 ring-inset ring-accent/40" : "hover:bg-surface-2/60"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: classColor(c.className) ?? "var(--border)" }} aria-hidden />
                    <span className={`min-w-0 flex-1 truncate text-[13.5px] ${on ? "text-fg" : "text-fg-muted"}`}>{c.name}</span>
                    {!c.scanned ? <span className="shrink-0 text-[11px] text-fg-subtle">not scanned</span> : null}
                  </span>
                  {c.scanned ? (
                    <span className="mt-1.5 grid grid-cols-2 gap-x-5 gap-y-1 pl-4">
                      {KINDS.map((k) => (
                        <Meter key={k.key} label={k.label} tally={k.tally(c)} />
                      ))}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <section className="party-module min-w-0 px-5 py-4">
        {open ? (
          <>
            <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-display text-[24px] text-fg">{open.name}</h2>
              <span className="text-[13px]" style={{ color: classColor(open.className) ?? undefined }}>
                {open.className}
              </span>
            </header>
            <KnowledgeDetail key={open.id} character={open} initialTab={initialTab} recipeBook={recipeBook} fill />
          </>
        ) : null}
      </section>
    </div>
  );
}
