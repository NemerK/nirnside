"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { classColor } from "@/lib/classes";
import { formatNumber } from "@/lib/format";
import { useLedgerMembers } from "./shell";
import { ink } from "./ui";

/**
 * Character pages keep the roster beside them: one click to anyone else, on
 * the same section. [ and ] step through it, as in Party.
 */
export function RosterRail({ id }: { id: string }) {
  const members = useLedgerMembers();
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const base = `/ledger/c/${encodeURIComponent(id)}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const hrefFor = (m: { id: string }) => `/ledger/c/${encodeURIComponent(m.id)}${rest}`;
  const index = members.findIndex((m) => m.id === id);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term ? members.filter((m) => m.name.toLowerCase().includes(term) || m.className.toLowerCase().includes(term)) : members;
  }, [members, q]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "[" && e.key !== "]") return;
      if (e.metaKey || e.ctrlKey || e.altKey || members.length < 2) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      const by = e.key === "]" ? 1 : -1;
      const next = members[(Math.max(index, 0) + by + members.length) % members.length];
      router.push(`/ledger/c/${encodeURIComponent(next.id)}${rest}`);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [members, index, rest, router]);

  return (
    <nav aria-label="Characters" className="ledger-panel sticky top-24 hidden max-h-[calc(100dvh-7.5rem)] w-56 shrink-0 flex-col overflow-hidden lg:flex">
      <div className="border-b border-border p-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find a character"
          aria-label="Find a character"
          className="w-full rounded-md border border-border bg-bg-elev px-2.5 py-1.5 text-[13px] text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
        />
      </div>
      <ul className="flex-1 overflow-y-auto py-1">
        {shown.map((m) => {
          const on = m.id === id;
          return (
            <li key={m.id}>
              <Link
                href={hrefFor(m)}
                aria-current={on ? "page" : undefined}
                className={`flex items-baseline justify-between gap-2 border-l-2 px-3 py-1.5 text-[13.5px] ${
                  on ? "border-accent bg-accent-soft text-fg" : "border-transparent text-fg-muted hover:bg-surface-2/70 hover:text-fg"
                }`}
              >
                <span className="min-w-0">
                  <span className={`block truncate ${m.lastSeen == null ? "opacity-70" : ""}`}>{m.name}</span>
                  <span className="block text-[11.5px]" style={{ color: ink(classColor(m.className)) }}>
                    {m.className}
                  </span>
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-fg-subtle">
                  {m.level >= 50 ? formatNumber(m.championPoints) : `Lv ${m.level}`}
                </span>
              </Link>
            </li>
          );
        })}
        {shown.length === 0 ? <li className="px-3 py-2 text-[13px] text-fg-subtle">No one matches.</li> : null}
      </ul>
      <p className="border-t border-border px-3 py-1.5 text-[11.5px] text-fg-subtle">[ and ] step through the roster</p>
    </nav>
  );
}

/** The character's pages as tabs; the address keeps the section when you switch character. */
export function CharacterTabs({ id, sections }: { id: string; sections: readonly { id: string; label: string }[] }) {
  const pathname = usePathname();
  const base = `/ledger/c/${encodeURIComponent(id)}`;
  const section = (pathname.startsWith(base) ? pathname.slice(base.length) : "").replace(/^\//, "").split("/")[0] ?? "";
  return (
    <nav aria-label="Character pages" className="mb-5 flex gap-5 overflow-x-auto border-b border-border">
      {sections.map((s) => {
        const on = section === s.id;
        return (
          <Link
            key={s.id || "overview"}
            href={s.id ? `${base}/${s.id}` : base}
            aria-current={on ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 pb-2 text-[14px] ${on ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}
          >
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}
