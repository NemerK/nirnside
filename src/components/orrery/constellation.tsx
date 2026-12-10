"use client";

import { useKeptView } from "@/components/keep-view";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { GameIcon } from "@/components/game-icon";
import { classColor } from "@/lib/classes";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";
import { useOrreryMembers } from "./shell";

/**
 * Every character as a star in a row, the current one lit; the character's
 * pages as pills beneath. Switching keeps the page and the view picked on
 * it (`useKeptView`). [ and ] step along.
 */
export function Constellation({ id }: { id: string }) {
  const members = useOrreryMembers();
  const pathname = usePathname();
  const router = useRouter();
  const base = `/orrery/c/${encodeURIComponent(id)}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const section = rest.replace(/^\//, "").split("/")[0] ?? "";
  const index = members.findIndex((m) => m.id === id);
  const view = useKeptView();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "[" && e.key !== "]") return;
      if (e.metaKey || e.ctrlKey || e.altKey || members.length < 2) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      const by = e.key === "]" ? 1 : -1;
      const next = members[(Math.max(index, 0) + by + members.length) % members.length];
      router.push(`/orrery/c/${encodeURIComponent(next.id)}${rest}${view}`);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [members, index, rest, view, router]);

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <nav aria-label="Characters" className="flex flex-wrap items-center gap-1.5">
        {members.map((m) => {
          const on = m.id === id;
          const color = classColor(m.className) ?? "var(--fg-muted)";
          return (
            <Link
              key={m.id}
              href={`/orrery/c/${encodeURIComponent(m.id)}${rest}${view}`}
              aria-current={on ? "page" : undefined}
              title={`${m.name}, ${m.className}`}
              className={`grid h-8 w-8 place-items-center rounded-full transition-transform ${on ? "scale-110" : "opacity-55 hover:opacity-100"}`}
              style={{ boxShadow: on ? `0 0 0 1.5px ${color}, 0 0 14px ${color}` : `inset 0 0 0 1px ${color}` }}
            >
              <GameIcon name={m.className} icon={m.crest} size={18} bare />
              <span className="sr-only">{m.name}</span>
            </Link>
          );
        })}
      </nav>
      <nav aria-label="Character pages" className="inline-flex gap-1 rounded-full border border-[var(--glass-edge)] bg-[var(--glass)] p-1">
        {CHARACTER_SECTIONS.map((s) => {
          const on = section === s.id;
          return (
            <Link
              key={s.id || "overview"}
              href={s.id ? `${base}/${s.id}` : base}
              aria-current={on ? "page" : undefined}
              className={`rounded-full px-3.5 py-1 text-[13px] ${on ? "bg-accent text-accent-fg" : "text-fg-muted hover:text-fg"}`}
            >
              {s.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
