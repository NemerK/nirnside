import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Ledger's building blocks. One container (Panel), one page title, figures
 * in tabular numerals, meters in neutral grey unless a color means something.
 */

/** The page title, in Literata, with its lead under it and an aside on the right. */
export function LedgerHead({ title, lead, aside }: { title: ReactNode; lead?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="min-w-0">
        <h1 className="font-display text-[30px] leading-[1.15] text-fg">{title}</h1>
        {lead ? <p className="mt-1.5 max-w-[72ch] text-[14px] text-fg-muted">{lead}</p> : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

/** A titled panel. `action` is a link to the full page for what the panel sums up. */
export function Panel({
  title,
  meta,
  action,
  flush = false,
  className = "",
  children,
}: {
  title?: ReactNode;
  meta?: ReactNode;
  action?: { href: string; label: string };
  /** No inner padding: for a table that runs to the panel's edges. */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`ledger-panel min-w-0 ${className}`}>
      {title || meta || action ? (
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2.5">
          <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
          <div className="flex items-baseline gap-4 text-[12.5px] text-fg-subtle">
            {meta ? <span>{meta}</span> : null}
            {action ? (
              <Link href={action.href} className="text-accent hover:underline">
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

/** A thin meter. Grey unless the color carries meaning (a tier, a craft, a discipline). */
export function Meter({ value, max, color, label }: { value: number; max: number; color?: string; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-meter-track"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
    >
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color ?? "var(--meter)" }} />
    </div>
  );
}

/** A statement row: label on the left, figure on the right, optional note under it. */
export function Row({ label, value, tone, note }: { label: ReactNode; value: ReactNode; tone?: string; note?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[var(--rule)] py-1.5 last:border-0">
      <dt className="min-w-0 text-[14px] text-fg-muted">
        {label}
        {note ? <span className="block text-[12px] text-fg-subtle">{note}</span> : null}
      </dt>
      <dd className={`shrink-0 text-[14px] tabular-nums ${tone ?? "text-fg"}`}>{value}</dd>
    </div>
  );
}

/** Progress as a row: label, figures, meter beneath. */
export function Progress({
  label,
  done,
  total,
  color,
  href,
}: {
  label: ReactNode;
  done: number;
  total: number;
  color?: string;
  href?: string;
}) {
  const body = (
    <>
      <span className="mb-1 flex items-baseline justify-between gap-3 text-[14px]">
        <span className="min-w-0 truncate text-fg">{label}</span>
        <span className="shrink-0 tabular-nums text-fg-muted">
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
    <Link href={href} className="group -mx-1.5 block rounded-md px-1.5 py-1 hover:bg-surface-2/70">
      {body}
    </Link>
  ) : (
    <div className="py-1">{body}</div>
  );
}

/** When there is nothing to show: say what to do instead. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-[14px] text-fg-subtle">{children}</p>;
}

/** A class or alliance color, pulled toward the text color so it reads on paper and graphite alike. */
export function ink(color: string | undefined | null): string | undefined {
  return color ? `color-mix(in oklab, ${color} 72%, var(--fg))` : undefined;
}

/** Views of one page, as a segmented control. Links, so every view has an address. */
export function Views({ label, views }: { label: string; views: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex rounded-md border border-border bg-surface p-0.5">
      {views.map((v) => (
        <Link
          key={v.href}
          href={v.href}
          aria-current={v.on ? "page" : undefined}
          className={`rounded px-3 py-1 text-[13px] ${v.on ? "bg-accent-soft text-fg" : "text-fg-muted hover:text-fg"}`}
        >
          {v.label}
        </Link>
      ))}
    </nav>
  );
}
