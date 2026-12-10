"use client";

import { useKeptView } from "@/components/keep-view";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";
import { useLorebookMembers } from "./shell";

/**
 * A character's pages as tabs, with the previous and next character beside
 * them. Stepping keeps the page you're on ([ and ] do the same).
 */
export function CharacterTabs({ id }: { id: string }) {
  const pathname = usePathname();
  const members = useLorebookMembers();
  const base = `/lorebook/c/${encodeURIComponent(id)}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const section = rest.replace(/^\//, "").split("/")[0] ?? "";
  const index = members.findIndex((m) => m.id === id);
  const step = (by: number) => (members.length > 1 && index >= 0 ? members[(index + by + members.length) % members.length] : null);
  const prev = step(-1);
  const next = step(1);
  const view = useKeptView();
  const stepLink = "inline-flex items-center gap-0.5 rounded-sm px-1 py-0.5 hover:bg-surface-2 hover:text-fg";
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 border-b border-border-strong">
      <nav aria-label="Character pages" className="flex gap-5 overflow-x-auto">
        {CHARACTER_SECTIONS.map((s) => {
          const on = section === s.id;
          return (
            <Link
              key={s.id || "overview"}
              href={s.id ? `${base}/${s.id}` : base}
              aria-current={on ? "page" : undefined}
              className={`-mb-px shrink-0 border-b-2 pb-1.5 text-[16px] ${on ? "border-bronze-bright text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}
            >
              {s.label}
            </Link>
          );
        })}
      </nav>
      {prev && next ? (
        <p className="flex items-center gap-2 pb-1.5 text-[13.5px] text-fg-subtle">
          <Link href={`/lorebook/c/${encodeURIComponent(prev.id)}${rest}${view}`} className={stepLink} title="Previous character ( [ )">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
            {prev.name}
          </Link>
          <Link href={`/lorebook/c/${encodeURIComponent(next.id)}${rest}${view}`} className={stepLink} title="Next character ( ] )">
            {next.name}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </p>
      ) : null}
    </div>
  );
}
