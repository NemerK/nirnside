import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Orrery's building blocks: panes of glass, titles in Bodoni italic,
 * figures in Bodoni, rings where a value is a share of a whole.
 */

export function OrreryHead({ title, lead, aside }: { title: ReactNode; lead?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="min-w-0">
        <h1 className="font-display text-[40px] leading-[1.05] text-fg">{title}</h1>
        {lead ? <p className="mt-2 max-w-[70ch] text-[14px] text-fg-muted">{lead}</p> : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

/** A pane. `action` links to the full page for what it sums up. */
export function Pane({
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
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`orrery-glass min-w-0 ${className}`}>
      {title || meta || action ? (
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pt-4 pb-2">
          <h2 className="orrery-title text-[21px] leading-none text-fg">{title}</h2>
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
      <div className={flush ? "" : "px-5 pb-5 pt-1"}>{children}</div>
    </section>
  );
}

/** A figure with its label beneath, Bodoni for the number. */
export function Figure({ label, value, tone = "text-fg", size = 28 }: { label: ReactNode; value: ReactNode; tone?: string; size?: number }) {
  return (
    <div className="min-w-0">
      <div className={`orrery-figure leading-none ${tone}`} style={{ fontSize: size }}>
        {value}
      </div>
      <div className="mt-1 text-[12px] text-fg-subtle">{label}</div>
    </div>
  );
}

/** A thin meter. Grey unless the color carries meaning. */
export function Meter({ value, max, color, label }: { value: number; max: number; color?: string; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-meter-track" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color ?? "var(--meter)" }} />
    </div>
  );
}

/**
 * A ring of arcs: each part's share of the whole, in its own color, drawn
 * clockwise from the top. Champion Points by discipline, a collection's
 * progress, a set's pieces.
 */
export function Ring({
  parts,
  total,
  size = 72,
  stroke = 6,
  children,
  label,
}: {
  parts: { value: number; color: string; title?: string }[];
  /** The whole the parts are shares of; the sum of the parts when omitted. */
  total?: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  label?: string;
}) {
  const sum = parts.reduce((n, p) => n + p.value, 0);
  const whole = Math.max(total ?? sum, sum, 1);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  // Each arc starts where the one before it ends.
  const arcs = parts
    .filter((p) => p.value > 0)
    .reduce<{ p: (typeof parts)[number]; len: number; offset: number }[]>((acc, p) => {
      const offset = acc.length ? acc[acc.length - 1].offset + acc[acc.length - 1].len : 0;
      return [...acc, { p, len: (p.value / whole) * c, offset }];
    }, []);
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--meter-track)" strokeWidth={stroke} />
        {arcs.map(({ p, len, offset }, i) => (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={p.color}
            strokeWidth={stroke}
            strokeLinecap={len < c ? "round" : "butt"}
            strokeDasharray={`${Math.max(0, len - (len < c ? stroke : 0))} ${c}`}
            strokeDashoffset={-offset}
          >
            {p.title ? <title>{p.title}</title> : null}
          </circle>
        ))}
      </svg>
      {children ? <div className="absolute inset-0 grid place-items-center text-center">{children}</div> : null}
    </div>
  );
}

/** Views of one page as pills. Links, so every view has an address. */
export function Views({ label, views }: { label: string; views: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex gap-1 rounded-full border border-[var(--glass-edge)] bg-[var(--glass)] p-1">
      {views.map((v) => (
        <Link
          key={v.href}
          href={v.href}
          aria-current={v.on ? "page" : undefined}
          className={`rounded-full px-3.5 py-1 text-[13px] ${v.on ? "bg-accent text-accent-fg" : "text-fg-muted hover:text-fg"}`}
        >
          {v.label}
        </Link>
      ))}
    </nav>
  );
}

export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-[14px] text-fg-subtle">{children}</p>;
}

/** Seconds as "2h 14m", "38m" or "now". */
export function inWords(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return "now";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}m`;
}
