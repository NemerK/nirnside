"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { Check } from "lucide-react";
import type { SettingCategoryId } from "@/lib/settings/catalog";
import type { SettingsSound } from "@/lib/settings/sound";
import type { LookId } from "@/lib/looks";

/**
 * What every part of Settings shares: the pieces a page is made of (a row
 * with its words, its control and its example; a switch; one-of-several;
 * a chip to tick), and what the space tells them.
 */
export interface SettingsContextValue {
  /** The look this window is in: Settings wears it. */
  look: LookId;
  /** This look's Setup address. */
  setupHref: string;
  /** A small sound, where the player has them on. `force` lets the sound's own example play while they are off. */
  play: (sound: SettingsSound, force?: boolean) => void;
  /** Open a category, and one thing in it. */
  go: (category: SettingCategoryId, entry?: string) => void;
  /** The row the search or a link asked for, lit for a moment. */
  found: string | null;
}

export const SettingsContext = createContext<SettingsContextValue>({ look: "atlas", setupHref: "/setup", play: () => {}, go: () => {}, found: null });
export const useSettings = () => useContext(SettingsContext);

/** One adjustable thing: its name and words, its control, anything more under them, and an example beside it. */
export function Row({
  id,
  title,
  words,
  control,
  children,
  show,
  showCaption = "How it looks",
}: {
  id: string;
  title: string;
  words?: ReactNode;
  control?: ReactNode;
  children?: ReactNode;
  /** The example, drawn live from the choice. */
  show?: ReactNode;
  showCaption?: string;
}) {
  const { found } = useSettings();
  return (
    <section id={id} className="set-row" data-shows={show ? "" : undefined} data-found={found === id ? "" : undefined} aria-labelledby={`${id}-title`}>
      <div className="set-row-main">
        <div className="set-row-top">
          <div className="min-w-0">
            <h3 id={`${id}-title`}>{title}</h3>
            {words ? <p className="set-row-words">{words}</p> : null}
          </div>
          {control}
        </div>
        {children ? <div className="set-row-body">{children}</div> : null}
      </div>
      {show ? (
        <figure className="set-row-show" aria-label={`Example: ${title}`}>
          {show}
          <figcaption>{showCaption}</figcaption>
        </figure>
      ) : null}
    </section>
  );
}

export function Switch({ on, label, busy = false, onChange }: { on: boolean; label: string; busy?: boolean; onChange: (next: boolean) => void }) {
  const { play } = useSettings();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      // Busy, not disabled: a disabled button drops the keyboard's focus, and the next key would go nowhere.
      aria-busy={busy || undefined}
      className="set-switch"
      onClick={() => {
        if (busy) return;
        play(on ? "off" : "on");
        onChange(!on);
      }}
    />
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  title?: string;
}

/** One of several: the pick glides to where it is put. Arrow keys move it, as in a radio group. */
export function Segmented<T extends string>({ value, options, label, onChange }: { value: T; options: readonly SegmentOption<T>[]; label: string; onChange: (next: T) => void }) {
  const { play } = useSettings();
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  const pick = (next: T) => {
    if (next === value) return;
    play("choose");
    onChange(next);
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="set-seg"
      style={{ "--n": options.length, "--at": at } as CSSProperties}
      onKeyDown={(e) => {
        const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        e.stopPropagation();
        const next = options[(at + step + options.length) % options.length];
        pick(next.value);
        (e.currentTarget.querySelector(`[data-value="${next.value}"]`) as HTMLElement | null)?.focus();
      }}
    >
      <span className="set-seg-glide" aria-hidden />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} data-value={o.value} title={o.title} onClick={() => pick(o.value)}>
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A thing to tick, among others. */
export function Chip({ on, children, busy = false, onChange }: { on: boolean; children: ReactNode; busy?: boolean; onChange: (next: boolean) => void }) {
  const { play } = useSettings();
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-busy={busy || undefined}
      className="set-chip"
      onClick={() => {
        if (busy) return;
        play(on ? "off" : "on");
        onChange(!on);
      }}
    >
      <span className="set-chip-box" aria-hidden>
        <Check strokeWidth={3.5} />
      </span>
      {children}
    </button>
  );
}

/** A plain fact under a row: what is so, with nothing to choose. */
export function Facts({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="set-facts">
      {items.map(([name, value]) => (
        <div key={name} className="contents">
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
