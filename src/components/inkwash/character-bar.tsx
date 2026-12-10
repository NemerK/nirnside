"use client";

import { useKeptView } from "@/components/keep-view";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { classColor } from "@/lib/classes";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";
import { useInkwashMembers } from "./shell";

/**
 * Above every character page: which character this is, its pages as tabs,
 * and the character before and after. Stepping keeps the page you are on
 * ([ and ] do the same).
 */
export function InkwashCharacterBar({ id }: { id: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const members = useInkwashMembers();
  const base = `/inkwash/c/${encodeURIComponent(id)}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const section = rest.replace(/^\//, "").split("/")[0] ?? "";
  const index = members.findIndex((m) => m.id === id);
  const current = index >= 0 ? members[index] : null;
  const step = (by: number) => (members.length > 1 && index >= 0 ? members[(index + by + members.length) % members.length] : null);
  const prev = step(-1);
  const next = step(1);
  const view = useKeptView();
  const prevHref = prev ? `/inkwash/c/${encodeURIComponent(prev.id)}${rest}${view}` : null;
  const nextHref = next ? `/inkwash/c/${encodeURIComponent(next.id)}${rest}${view}` : null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      if (e.key === "[" && prevHref) router.push(prevHref);
      if (e.key === "]" && nextHref) router.push(nextHref);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, prevHref, nextHref]);

  const stepLink = "inline-flex min-h-[34px] items-center gap-1 rounded-[10px] px-2 text-[14px] text-fg-muted hover:bg-surface-2 hover:text-fg";
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border">
      <nav aria-label="Character pages" className="flex items-end gap-1 overflow-x-auto">
        <Link href="/inkwash/characters" className="mb-1.5 mr-2 inline-flex min-h-[34px] items-center rounded-[10px] px-2 text-[14px] text-fg-subtle hover:bg-surface-2 hover:text-fg">
          Roster
        </Link>
        {CHARACTER_SECTIONS.map((s) => {
          const on = section === s.id;
          return (
            <Link
              key={s.id || "overview"}
              href={s.id ? `${base}/${s.id}` : base}
              aria-current={on ? "page" : undefined}
              className={`-mb-px shrink-0 border-b-2 px-2.5 pb-2.5 pt-2 text-[15px] ${on ? "border-accent font-[560] text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}
            >
              {s.label}
            </Link>
          );
        })}
      </nav>
      {current ? (
        <p className="flex items-center gap-1 pb-1.5">
          {prev && prevHref ? (
            <Link href={prevHref} className={stepLink} title={`${prev.name}: previous character ( [ )`}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
              <span className="sr-only">Previous character</span>
            </Link>
          ) : null}
          <span className="px-1 text-[14px] text-fg">
            {current.name}
            <span className="text-fg-subtle">
              {" "}
              · <span style={{ color: classColor(current.className) }}>{current.className}</span>
              {members.length > 1 ? ` · ${index + 1} of ${members.length}` : ""}
            </span>
          </span>
          {next && nextHref ? (
            <Link href={nextHref} className={stepLink} title={`${next.name}: next character ( ] )`}>
              <span className="sr-only">Next character</span>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
