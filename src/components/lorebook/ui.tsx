import Link from "next/link";
import type { ReactNode } from "react";
import { GameIcon } from "@/components/game-icon";
import { Meter } from "@/components/gauges";
import { classIcon } from "@/lib/classes";
import { allianceAccent } from "@/lib/format";

export { Meter, Ring, inWords } from "@/components/gauges";

/**
 * Lorebook's building blocks: titles in carved capitals over a bronze rule,
 * iron panels with bronze corner brackets, statement rows, and the war
 * banner every character hangs under.
 */

/** A lozenge between two fading lines: the mark under a page title. Drawn for Nirnside. */
export function Lozenge({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`} aria-hidden>
      <span className="h-[7px] w-[7px] rotate-45 border border-bronze-bright" />
      <span className="h-[5px] w-[5px] rotate-45 bg-bronze" />
      <span className="lore-rule-left flex-1" />
    </span>
  );
}

/** The page title, in carved capitals, with its lead under the rule and an aside on the right. */
export function LoreHead({ title, lead, aside }: { title: ReactNode; lead?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h1 className="font-display text-[30px] uppercase leading-[1.15] text-fg">{title}</h1>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      <Lozenge className="mt-2.5" />
      {lead ? <p className="mt-2.5 max-w-[80ch] text-[15px] text-fg-muted">{lead}</p> : null}
    </header>
  );
}

/** A panel: a titled iron plate. `action` links to the full page for what it sums up. */
export function Panel({
  title,
  meta,
  action,
  flush = false,
  className = "",
  id,
  children,
}: {
  title?: ReactNode;
  meta?: ReactNode;
  action?: { href: string; label: string };
  /** No inner padding: for a table that runs to the frame. */
  flush?: boolean;
  className?: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`lore-panel min-w-0 ${className}`}>
      {title || meta || action ? (
        <header className="px-4 pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="lore-title uppercase">{title}</h2>
            <div className="flex items-baseline gap-4 text-[13.5px] text-fg-subtle">
              {meta ? <span>{meta}</span> : null}
              {action ? (
                <Link href={action.href} className="text-accent underline-offset-2 hover:underline">
                  {action.label}
                </Link>
              ) : null}
            </div>
          </div>
          <div className="lore-rule-left mt-2" />
        </header>
      ) : null}
      <div className={flush ? "pt-1" : "px-4 py-3.5"}>{children}</div>
    </section>
  );
}

/** A statement row: label on the left, figure on the right, optional note under the label. */
export function Row({ label, value, tone, note }: { label: ReactNode; value: ReactNode; tone?: string; note?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[var(--rule)] py-1.5 last:border-0">
      <dt className="min-w-0 text-[15px] text-fg-muted">
        {label}
        {note ? <span className="block text-[12.5px] text-fg-subtle">{note}</span> : null}
      </dt>
      <dd className={`shrink-0 text-[15px] ${tone ?? "text-fg"}`}>{value}</dd>
    </div>
  );
}

/** Progress as a row: label, figures, meter beneath. */
export function Progress({ label, done, total, color, href }: { label: ReactNode; done: number; total: number; color?: string; href?: string }) {
  const body = (
    <>
      <span className="mb-1 flex items-baseline justify-between gap-3 text-[15px]">
        <span className="min-w-0 truncate text-fg">{label}</span>
        <span className="shrink-0 text-fg-muted">
          {total > 0 ? (
            <>
              {done.toLocaleString("en-US")}
              <span className="text-fg-subtle"> / {total.toLocaleString("en-US")}</span>
            </>
          ) : (
            "—"
          )}
        </span>
      </span>
      <Meter value={done} max={total} color={color} className="h-1" />
    </>
  );
  return href ? (
    <Link href={href} className="-mx-1.5 block px-1.5 py-1 hover:bg-surface-2/70">
      {body}
    </Link>
  ) : (
    <div className="py-1">{body}</div>
  );
}

/** Views of one page. Links, so every view has an address; the current one is edged in bronze. */
export function Views({ label, views }: { label: string; views: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex gap-1">
      {views.map((v) => (
        <Link
          key={v.href}
          href={v.href}
          aria-current={v.on ? "page" : undefined}
          className={`border px-3.5 py-1 text-[14.5px] ${
            v.on ? "border-bronze bg-accent-soft text-fg" : "border-border text-fg-muted hover:border-border-strong hover:text-fg"
          }`}
        >
          {v.label}
        </Link>
      ))}
    </nav>
  );
}

/** When there is nothing to show: say what to do instead. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-[15px] text-fg-subtle">{children}</p>;
}

/**
 * A character's banner: their alliance's color as hanging cloth, their
 * class crest on it. The color is the game's alliance color (lib/format.ts);
 * the crest is the game's own icon.
 */
export function Banner({ alliance, className, size = 28, unknown = false }: { alliance?: string | null; className: string; size?: number; unknown?: boolean }) {
  return (
    <span
      className="lore-banner"
      data-unknown={unknown || undefined}
      // The crest sits a little below the rod; padding in pixels, since a percentage would measure the parent.
      style={{ width: size, height: Math.round(size * 1.5), paddingTop: Math.round(size * 0.24), ["--cloth" as string]: allianceAccent(alliance ?? "") }}
      title={alliance ? `${className}, ${alliance}` : className}
    >
      <GameIcon name={className} icon={classIcon(className)} size={Math.round(size * 0.7)} bare />
    </span>
  );
}

/** A lozenge for a moment on a timer, in the color of what it is. */
export function MomentDot({ tone }: { tone: string }) {
  return <span className="mt-[8px] h-[7px] w-[7px] shrink-0 rotate-45" style={{ background: tone }} aria-hidden />;
}
