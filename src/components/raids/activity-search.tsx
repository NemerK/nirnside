"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { ACTIVITIES, ACTIVITY_KIND_LABEL, activityOf, RAID_LIMITS, searchActivities, type Activity, type ActivityKind } from "@/lib/game/raids";

const KINDS: { id: ActivityKind | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "trial", label: "Trials" },
  { id: "arena", label: "Arenas" },
  { id: "dungeon", label: "Dungeons" },
];

type Option = { name: string; activity: Activity | null };

/**
 * What to run: every trial, arena and dungeon, found by typing its name
 * or what players call it (cr, vss, fg1). A name of the player's own is
 * taken as typed.
 */
export function ActivitySearch({ value, onChange, autoFocus }: { value: string; onChange: (name: string) => void; autoFocus?: boolean }) {
  const ids = useId();
  const [picking, setPicking] = useState(value === "");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const chosen = activityOf(value);

  const options = useMemo<Option[]>(() => {
    const found = searchActivities(query).filter((a) => kind === "all" || a.kind === kind);
    const typed = query.replace(/\s+/g, " ").trim().slice(0, RAID_LIMITS.title);
    const own: Option[] = typed && !activityOf(typed) ? [{ name: typed, activity: null }] : [];
    // A name of the player's own comes last, so Enter takes the best match when there is one.
    return [...found.map((a) => ({ name: a.name, activity: a })), ...own];
  }, [query, kind]);
  const at = Math.min(active, Math.max(0, options.length - 1));

  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [at, options]);

  const pick = (option: Option) => {
    onChange(option.name);
    setPicking(false);
    setQuery("");
    setActive(0);
  };

  if (!picking) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3 py-2">
        <span className="min-w-0">
          <span className="block text-[15px] font-medium leading-snug text-fg">{value}</span>
          <span className="block text-[12px] text-fg-subtle">
            {chosen ? ACTIVITY_KIND_LABEL[chosen.kind] : "A name of your own"}
            {chosen?.short ? `, ${chosen.short}` : ""}
          </span>
        </span>
        <button
          type="button"
          onClick={() => {
            setPicking(true);
            requestAnimationFrame(() => input.current?.focus());
          }}
          className="shrink-0 rounded-md border border-border px-2.5 py-1 text-[13px] text-fg-muted hover:border-border-strong hover:text-fg"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border bg-surface">
      <div className="relative border-b border-border">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${ids}list`}
          aria-activedescendant={options[at] ? `${ids}o${at}` : undefined}
          aria-label="Search trials, arenas and dungeons"
          autoComplete="off"
          autoFocus={autoFocus}
          value={query}
          maxLength={RAID_LIMITS.title}
          placeholder="Search trials, arenas and dungeons"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setActive(Math.max(0, Math.min(options.length - 1, at + (e.key === "ArrowDown" ? 1 : -1))));
            } else if (e.key === "Enter" && options[at]) {
              e.preventDefault();
              pick(options[at]);
            }
          }}
          className="w-full bg-transparent py-2.5 pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-subtle focus:outline-none"
        />
      </div>
      <div className="flex flex-wrap gap-1.5 border-b border-border/60 px-2.5 py-2">
        {KINDS.map((k) => {
          const count = k.id === "all" ? ACTIVITIES.length : ACTIVITIES.filter((a) => a.kind === k.id).length;
          return (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => {
                setKind(k.id);
                setActive(0);
                input.current?.focus();
              }}
              className={`rounded-md border px-2 py-1 text-[12px] leading-none ${kind === k.id ? "border-accent/60 bg-accent-soft text-accent" : "border-border text-fg-muted hover:text-fg"}`}
            >
              {k.label} <span className="text-fg-subtle">{count}</span>
            </button>
          );
        })}
      </div>
      <ul ref={list} id={`${ids}list`} role="listbox" aria-label="Trials, arenas and dungeons" className="max-h-[13.5rem] overflow-y-auto py-1">
        {options.length === 0 ? <li className="px-3 py-2 text-[13px] text-fg-subtle">Nothing by that name. Type a name of your own to use it.</li> : null}
        {options.map((o, i) => (
          <li
            key={o.activity ? o.name : "\u0000own"}
            id={`${ids}o${i}`}
            role="option"
            aria-selected={i === at}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(o)}
            className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-1.5 text-[14px] ${i === at ? "bg-accent-soft text-fg" : "text-fg-muted"}`}
          >
            {o.activity ? (
              <>
                <span className="min-w-0">
                  <span className="text-fg">{o.name}</span>
                  {o.activity.short ? <span className="ml-2 text-[12px] text-fg-subtle">{o.activity.short}</span> : null}
                </span>
                <span className="shrink-0 text-[12px] text-fg-subtle">{ACTIVITY_KIND_LABEL[o.activity.kind]}</span>
              </>
            ) : (
              <span className="min-w-0">
                Use <span className="text-fg">&ldquo;{o.name}&rdquo;</span> as the name
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
