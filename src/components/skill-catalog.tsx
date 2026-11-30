"use client";

import { SKILL_WINDOW_LINE_ORDER } from "@/lib/game/skills";
import { useMemo, useState } from "react";
import Link from "next/link";
import { FilterBar } from "@/components/filter-bar";
import { HaveMark } from "@/components/have";
import { filterCounts, filterRows } from "@/lib/ui/row-filter";
import { haveFilters, haveTag, haveTally, type HaveState } from "@/lib/ui/have";
import { CLASSES } from "@/lib/game/classes";
import { SKILL_CATEGORY_ORDER } from "@/lib/skills/present";
import { GameIcon } from "./game-icon";

export interface SkillCatalogItem {
  id: string;
  name: string;
  href: string;
  category: string;
  className: string | null;
  icon: string | null;
  /** How many characters have the line, and whether any save says. */
  characters: number;
  state: HaveState;
}

const FILTERS = haveFilters({ have: "Discovered", missing: "Not discovered" });

/** "3 of 4 discovered" beside a heading; always the whole group, so a filter never changes how far along it reads. */
function Discovered({ lines }: { lines: SkillCatalogItem[] }) {
  const tally = haveTally(lines.map((l) => l.state));
  if (tally.total === 0) return null;
  return (
    <span className="text-[12px] font-normal normal-case tracking-normal text-fg-muted">
      <span className="tabular-nums text-fg">{tally.have}</span> of <span className="tabular-nums">{tally.total}</span> discovered
    </span>
  );
}

/** Skill-window order inside a category, from the game model. */
const LINE_ORDER = SKILL_WINDOW_LINE_ORDER;

/**
 * Skills & Morphs in the same groups as the in-game skill window:
 * Class (by class), Weapon, Armor, World, Guild, Alliance War, Racial, Craft, Scribing.
 */
export function SkillCatalog({ items }: { items: SkillCatalogItem[] }) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const rows = useMemo(() => items.map((item) => ({ ...item, tags: [haveTag(item.state)], text: `${item.name} ${item.className ?? ""} ${item.category}`, sort: [] })), [items]);
  const chips = useMemo(() => filterCounts(rows, FILTERS), [rows]);
  const activeTag = tag && chips.some((c) => c.id === tag) ? tag : null;
  const visible = useMemo(() => filterRows(rows, activeTag, query), [rows, activeTag, query]);

  const sections = useMemo(() => {
    const byCategory = new Map<string, SkillCatalogItem[]>();
    for (const item of visible) {
      const key = item.category || "Other";
      const list = byCategory.get(key) ?? [];
      list.push(item);
      byCategory.set(key, list);
    }
    const names = [...byCategory.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    return names.map((name) => ({ name, lines: byCategory.get(name)!.slice().sort(byLine) }));
  }, [visible]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FilterBar chips={chips} tag={activeTag} onTag={setTag} searchable query={query} onQuery={setQuery} shown={visible.length} total={rows.length} label="skill lines" className="mb-4 shrink-0" />
      {sections.length === 0 ? (
        <p className="text-sm text-fg-muted">No skill lines match. Clear the filter to see all {rows.length}.</p>
      ) : (
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pb-6">
          {sections.map((section) => (
            <section key={section.name}>
              <h2 className="mb-2 flex flex-wrap items-baseline gap-x-3 border-b border-border pb-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                {section.name} <Discovered lines={items.filter((i) => (i.category || "Other") === section.name)} />
              </h2>
              {section.name === "Class" ? (
                <ClassGroups lines={section.lines} whole={items} />
              ) : (
                <LineGrid lines={section.lines} />
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function ClassGroups({ lines, whole }: { lines: SkillCatalogItem[]; whole: SkillCatalogItem[] }) {
  const groups = new Map<string, SkillCatalogItem[]>();
  for (const line of lines) {
    const key = line.className?.trim() || "Class";
    const list = groups.get(key) ?? [];
    list.push(line);
    groups.set(key, list);
  }
  const names = [...groups.keys()].sort((a, b) => classRank(a) - classRank(b) || a.localeCompare(b));
  return (
    <div className="space-y-4">
      {names.map((name) => (
        <div key={name}>
          <h3 className="mb-1.5 flex flex-wrap items-baseline gap-x-3 text-sm font-medium text-fg">
            {name} <Discovered lines={whole.filter((i) => i.category === "Class" && (i.className?.trim() || "Class") === name)} />
          </h3>
          <LineGrid lines={groups.get(name)!.slice().sort(byLine)} />
        </div>
      ))}
    </div>
  );
}

function LineGrid({ lines }: { lines: SkillCatalogItem[] }) {
  return (
    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
      {lines.map((line) => {
        const none = line.state === "none";
        const title =
          line.state === "all"
            ? `Discovered on ${line.characters} ${line.characters === 1 ? "character" : "characters"}`
            : none
              ? "No character has discovered this line"
              : "No character saved yet";
        return (
          <li key={line.id}>
            <Link href={line.href} className="flex h-full items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1.5 hover:border-accent/50">
              <span className={none ? "opacity-45 grayscale" : undefined}>
                <GameIcon name={line.name} icon={line.icon} size={32} />
              </span>
              <span className={`min-w-0 flex-1 text-sm leading-snug ${none ? "text-fg-muted" : "text-fg"}`}>{line.name}</span>
              <span className="flex shrink-0 items-center gap-2" title={title}>
                {line.state === "all" ? (
                  <span className="text-[12px] tabular-nums text-fg-subtle">
                    {line.characters} {line.characters === 1 ? "character" : "characters"}
                  </span>
                ) : null}
                <HaveMark state={line.state} title={title} />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function rank(category: string): number {
  const index = SKILL_CATEGORY_ORDER.indexOf(category);
  return index < 0 ? SKILL_CATEGORY_ORDER.length : index;
}

function classRank(name: string): number {
  const index = (CLASSES as readonly string[]).indexOf(name);
  return index < 0 ? CLASSES.length : index;
}

function byLine(a: SkillCatalogItem, b: SkillCatalogItem): number {
  const mastery = Number(b.name === "Class Mastery") - Number(a.name === "Class Mastery");
  if (mastery !== 0) return -mastery;
  const order = LINE_ORDER[a.category];
  if (order) {
    const ia = order.indexOf(a.name);
    const ib = order.indexOf(b.name);
    const ra = ia < 0 ? order.length : ia;
    const rb = ib < 0 ? order.length : ib;
    if (ra !== rb) return ra - rb;
  }
  return a.name.localeCompare(b.name);
}
