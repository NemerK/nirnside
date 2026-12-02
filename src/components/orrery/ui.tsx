import Link from "next/link";
import type { ReactNode } from "react";
import { Meter as BaseMeter } from "@/components/gauges";

/**
 * Orrery's building blocks: panes of glass, titles and figures in the
 * look's display face (Outfit), rings where a value is a share of a whole.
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

/** A figure with its label beneath, the display face for the number. */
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

export { Ring, inWords } from "@/components/gauges";

/** Orrery's meter is a hairline. */
export function Meter(props: Omit<Parameters<typeof BaseMeter>[0], "className">) {
  return <BaseMeter {...props} className="h-1" />;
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
