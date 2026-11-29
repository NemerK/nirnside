import Link from "next/link";
import type { ReactNode } from "react";
import { GameIcon } from "@/components/game-icon";
import { Meter } from "@/components/gauges";
import { classIcon } from "@/lib/classes";
import { allianceAccent } from "@/lib/format";

export { Meter, Ring, inWords } from "@/components/gauges";

/**
 * Lorebook's building blocks: a page title that opens with an illuminated
 * initial, leaves (the one container), statement rows, and the heater
 * shield every character carries.
 */

/** The page title. Its first letter is set as an illuminated initial when the title is plain text. */
export function LoreHead({ title, lead, aside }: { title: string; lead?: ReactNode; aside?: ReactNode }) {
  // Only a title that opens with a letter gets an initial; anything else is set plain.
  const first = /^\p{L}/u.test(title) ? title[0] : "";
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="min-w-0">
        <h1 className="font-display flex items-center gap-1.5 text-[34px] leading-[1.1] text-fg" aria-label={title}>
          {first ? (
            <span className="lore-initial" aria-hidden>
              {first.toUpperCase()}
            </span>
          ) : null}
          <span aria-hidden>{first ? title.slice(1) : title}</span>
        </h1>
        {lead ? <p className="mt-2 max-w-[72ch] text-[15px] text-fg-muted">{lead}</p> : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

/** A leaf: a titled, ruled frame. `action` links to the full page for what it sums up. */
export function Leaf({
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
    <section id={id} className={`lore-leaf min-w-0 ${className}`}>
      {title || meta || action ? (
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2">
          <h2 className="lore-title text-[20px] leading-tight text-fg">{title}</h2>
          <div className="flex items-baseline gap-4 text-[13px] text-fg-subtle">
            {meta ? <span>{meta}</span> : null}
            {action ? (
              <Link href={action.href} className="text-accent underline-offset-2 hover:underline">
                {action.label}
              </Link>
            ) : null}
          </div>
        </header>
      ) : null}
      <div className={flush ? "" : "px-4 py-3.5"}>{children}</div>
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
      <Meter value={done} max={total} color={color} />
    </>
  );
  return href ? (
    <Link href={href} className="-mx-1.5 block rounded px-1.5 py-1 hover:bg-surface-2/70">
      {body}
    </Link>
  ) : (
    <div className="py-1">{body}</div>
  );
}

/** Views of one page, as a segmented control. Links, so every view has an address. */
export function Views({ label, views }: { label: string; views: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex rounded border border-border bg-surface p-0.5">
      {views.map((v) => (
        <Link
          key={v.href}
          href={v.href}
          aria-current={v.on ? "page" : undefined}
          className={`rounded-sm px-3 py-1 text-[14px] ${v.on ? "bg-accent text-accent-fg" : "text-fg-muted hover:text-fg"}`}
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
 * A character's arms: a heater shield in their alliance's color with their
 * class crest on it. The color is the game's alliance color (lib/format.ts).
 */
export function Shield({ alliance, className, size = 28, unknown = false }: { alliance?: string | null; className: string; size?: number; unknown?: boolean }) {
  return (
    <span
      className="lore-shield"
      data-unknown={unknown || undefined}
      style={{ width: size, height: size * 1.16, ["--tincture" as string]: allianceAccent(alliance ?? "") }}
      title={alliance ? `${className}, ${alliance}` : className}
    >
      <GameIcon name={className} icon={classIcon(className)} size={Math.round(size * 0.66)} bare />
    </span>
  );
}

/** A dot for a moment on a timer, in the color of what it is. */
export function MomentDot({ tone }: { tone: string }) {
  return <span className="mt-[9px] h-[7px] w-[7px] shrink-0 rotate-45" style={{ background: tone }} aria-hidden />;
}
