"use client";

import { memo, useCallback, useMemo, useState } from "react";
import { FilterBar } from "@/components/filter-bar";
import { GameIcon } from "@/components/game-icon";
import { HaveMark } from "@/components/have";
import { UNSORTED, type OutfitBook as Book, type OutfitBookSection, type OutfitBookStyle } from "@/lib/game/outfits";

/**
 * Outfit styles laid out like the game's own window: Armor Styles and
 * Weapon Styles down the side with their slots, and on the right the
 * chosen slot as a grid of icons under the game's headings (Light, Medium,
 * Heavy, Undaunted, Signature; Axe, Sword…), unlocked first.
 *
 * Pointing at an icon says what it is in the bar above the grid; clicking
 * one lights it and keeps it there.
 */

interface Where {
  style: OutfitBookStyle;
  section: string;
  slot: string;
  kind: string;
}

const TILE = 52;

const Grid = memo(function Grid({
  sections,
  slot,
  kind,
  selected,
  onPoint,
  onPick,
}: {
  sections: (OutfitBookSection & { showing: number })[];
  slot: string;
  kind: string;
  selected: number | null;
  onPoint: (where: Where | null) => void;
  onPick: (where: Where) => void;
}) {
  return (
    <div className="space-y-6" onMouseLeave={() => onPoint(null)}>
      {sections.map((section) => (
        <section key={section.name} aria-label={section.name}>
          <h3 className="mb-2 flex flex-wrap items-baseline gap-x-3 border-b border-border pb-1.5">
            <span className="text-[15px] font-medium text-fg">{section.name}</span>
            <span className="text-[13px] text-fg-muted">
              <span className="tabular-nums text-fg">{section.unlocked}</span> of <span className="tabular-nums">{section.total}</span> unlocked
              {section.showing < section.total ? <span className="text-fg-subtle"> · showing {section.showing}</span> : null}
            </span>
            {section.name === UNSORTED ? (
              <span className="text-[12px] text-fg-subtle">Their type is saved at your next logout with Snapshot 0.9.55.</span>
            ) : null}
          </h3>
          <ul className="flex flex-wrap gap-1.5">
            {section.styles.map((style) => {
              const where = { style, section: section.name, slot, kind };
              const on = selected === style.collectibleId;
              return (
                <li key={style.collectibleId}>
                  <button
                    type="button"
                    title={`${style.name}\n${section.name}, ${slot}${style.itemStyle ? `, ${style.itemStyle} style` : ""}\n${style.unlocked ? "Unlocked" : "Not unlocked"}`}
                    aria-label={`${style.name}, ${style.unlocked ? "unlocked" : "not unlocked"}`}
                    aria-pressed={on}
                    onMouseEnter={() => onPoint(where)}
                    onFocus={() => onPoint(where)}
                    onClick={() => onPick(where)}
                    style={{ width: TILE, height: TILE }}
                    className={`flex items-center justify-center rounded-lg border transition-colors ${
                      on ? "border-accent bg-accent-soft shadow-[inset_0_0_0_1px_var(--accent)]" : "border-border/70 bg-surface/60 hover:border-accent/60 hover:bg-surface-2"
                    }`}
                  >
                    <span className={style.unlocked ? undefined : "opacity-35 grayscale"}>
                      <GameIcon name={style.name} icon={style.icon} size={42} bare />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
});

export function OutfitBook({ book, knownStyles = [], initialQuery = "" }: { book: Book; knownStyles?: string[]; initialQuery?: string }) {
  const first = book.kinds[0]?.slots[0];
  const [at, setAt] = useState<{ kind: string; slot: string } | null>(first ? { kind: book.kinds[0].name, slot: first.name } : null);
  const [tag, setTag] = useState<string | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [pointed, setPointed] = useState<Where | null>(null);
  const [picked, setPicked] = useState<Where | null>(null);
  const known = useMemo(() => new Set(knownStyles), [knownStyles]);

  const q = query.trim().toLowerCase();
  const matches = useCallback(
    (style: OutfitBookStyle, section: string) => {
      if (tag === "have" && !style.unlocked) return false;
      if (tag === "missing" && style.unlocked) return false;
      if (!q) return true;
      return `${style.name} ${style.itemStyle ?? ""} ${section}`.toLowerCase().includes(q);
    },
    [tag, q],
  );

  const kind = book.kinds.find((k) => k.name === at?.kind) ?? book.kinds[0];
  const slot = kind?.slots.find((s) => s.name === at?.slot) ?? kind?.slots[0];
  const sections = useMemo(
    () =>
      slot
        ? slot.sections
            .map((s) => {
              const styles = s.styles.filter((style) => matches(style, s.name));
              return { ...s, styles, showing: styles.length };
            })
            .filter((s) => s.styles.length > 0)
        : [],
    [slot, matches],
  );
  const shownCount = sections.reduce((n, s) => n + s.styles.length, 0);
  const onPoint = useCallback((where: Where | null) => setPointed(where), []);
  const onPick = useCallback((where: Where) => setPicked((now) => (now?.style.collectibleId === where.style.collectibleId ? null : where)), []);

  if (!kind || !slot) return <p className="text-[13px] text-fg-muted">No outfit styles are listed yet. They are saved at a logout with the Snapshot addon on.</p>;

  const chips = [
    { id: "have", label: "Unlocked", count: slot.unlocked },
    { id: "missing", label: "Locked", count: slot.total - slot.unlocked },
  ].filter((c) => c.count > 0);
  const shown = pointed ?? picked;
  const narrowing = q !== "" || tag != null;

  return (
    <div className="grid grid-cols-[13rem_minmax(0,1fr)] items-start gap-6">
      <nav aria-label="Outfit styles" className="sticky top-0 space-y-4">
        {book.kinds.map((k) => (
          <div key={k.name}>
            <p className="mb-1 flex items-baseline justify-between gap-2 whitespace-nowrap px-2 text-[12px] font-semibold uppercase tracking-wide text-fg-subtle">
              {k.name}
              <span className="text-[11px] font-normal tabular-nums tracking-normal">
                {k.unlocked.toLocaleString()}/{k.total.toLocaleString()}
              </span>
            </p>
            <ul>
              {k.slots.map((s) => {
                const on = k.name === kind.name && s.name === slot.name;
                const hits = narrowing ? s.sections.reduce((n, sec) => n + sec.styles.filter((style) => matches(style, sec.name)).length, 0) : null;
                return (
                  <li key={s.name}>
                    <button
                      type="button"
                      aria-current={on ? "true" : undefined}
                      onClick={() => setAt({ kind: k.name, slot: s.name })}
                      className={`flex w-full items-baseline justify-between gap-2 rounded-md px-2 py-1 text-left text-[14px] ${
                        on ? "bg-accent-soft text-fg" : hits === 0 ? "text-fg-subtle hover:text-fg" : "text-fg-muted hover:text-fg"
                      }`}
                    >
                      {s.name}
                      <span className="text-[12px] tabular-nums text-fg-subtle">{hits != null ? hits : `${s.unlocked}/${s.total}`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="min-w-0">
        <FilterBar chips={chips} tag={tag} onTag={setTag} searchable query={query} onQuery={setQuery} shown={shownCount} total={slot.total} label={`${slot.name} styles`} className="mb-3" />

        <div className="sticky top-0 z-10 mb-4 flex min-h-[4.25rem] items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2" aria-live="polite">
          {shown ? (
            <>
              <GameIcon name={shown.style.name} icon={shown.style.icon} size={44} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-snug text-fg">{shown.style.name}</p>
                <p className="text-[13px] leading-snug text-fg-muted">
                  {[shown.section === UNSORTED ? null : shown.section, shown.slot, shown.kind, shown.style.itemStyle ? `${shown.style.itemStyle} style` : null].filter(Boolean).join(" · ")}
                  {shown.style.itemStyle && known.has(shown.style.itemStyle) ? <span className="text-fg-subtle"> · a character knows this motif</span> : null}
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-fg-muted">
                <HaveMark state={shown.style.unlocked ? "all" : "none"} size={16} title={shown.style.unlocked ? "Unlocked" : "Not unlocked"} />
                {shown.style.unlocked ? "Unlocked" : "Not unlocked"}
              </span>
              {picked && !pointed ? (
                <button type="button" className="shrink-0 text-[12px] text-fg-subtle hover:text-fg" onClick={() => setPicked(null)}>
                  Unpin
                </button>
              ) : null}
            </>
          ) : (
            <p className="text-[13px] text-fg-subtle">Point at a style to see what it is. Click one to keep it here.</p>
          )}
        </div>

        {!book.exact ? (
          <p className="mb-4 max-w-[80ch] text-[12px] leading-relaxed text-fg-subtle">
            This save is from before Snapshot 0.9.55, which reads the game&apos;s own headings. Until your next logout, weapons are filed by the weapon in their name, and
            Undaunted styles wait under &ldquo;{UNSORTED}&rdquo;.
          </p>
        ) : null}

        {sections.length === 0 ? (
          <p className="text-[13px] text-fg-muted">
            No {slot.name.toLowerCase()} styles match.{" "}
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => {
                setTag(null);
                setQuery("");
              }}
            >
              Show all {slot.total}
            </button>
          </p>
        ) : (
          <Grid sections={sections} slot={slot.name} kind={kind.name} selected={picked?.style.collectibleId ?? null} onPoint={onPoint} onPick={onPick} />
        )}
      </div>
    </div>
  );
}
