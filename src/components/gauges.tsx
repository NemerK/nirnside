import type { ReactNode } from "react";

/**
 * Gauges every look shares: a meter, a ring of arcs, and a span of time in
 * words. Colors come from the look's tokens.
 */

/** A thin meter. Grey unless the color carries meaning (a tier, a craft, a discipline). */
export function Meter({ value, max, color, label, className = "h-1.5" }: { value: number; max: number; color?: string; label?: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`w-full overflow-hidden rounded-full bg-meter-track ${className}`} role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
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
