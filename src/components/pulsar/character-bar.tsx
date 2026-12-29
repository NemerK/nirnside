"use client";

import { useKeptView } from "@/components/keep-view";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Crest } from "@/components/party/character-switcher";
import { classColor } from "@/lib/classes";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";
import { usePulsarMembers } from "./shell";

/**
 * The head of a character's page: who this is, with the character before
 * and after, and the character's pages as a row of tabs. Stepping keeps the
 * page you are on ([ and ] do the same).
 */
export function PulsarCharacterBar({ id }: { id: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const members = usePulsarMembers();
  const base = `/pulsar/c/${encodeURIComponent(id)}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const section = rest.replace(/^\//, "").split("/")[0] ?? "";
  const index = members.findIndex((m) => m.id === id);
  const current = index >= 0 ? members[index] : null;
  const step = (by: number) => (members.length > 1 && index >= 0 ? members[(index + by + members.length) % members.length] : null);
  const prev = step(-1);
  const next = step(1);
  const view = useKeptView();
  const prevHref = prev ? `/pulsar/c/${encodeURIComponent(prev.id)}${rest}${view}` : null;
  const nextHref = next ? `/pulsar/c/${encodeURIComponent(next.id)}${rest}${view}` : null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      const to = e.key === "[" ? prevHref : e.key === "]" ? nextHref : null;
      if (!to) return;
      router.push(to);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, prevHref, nextHref]);

  const key = "inline-flex h-[30px] w-[30px] items-center justify-center rounded-[2px] text-fg-muted hover:bg-accent-soft hover:text-fg";
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      {current ? (
        <p className="flex min-w-0 items-center gap-2">
          {prev && prevHref ? (
            <Link href={prevHref} className={key} title={`${prev.name}: previous character ( [ )`}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
              <span className="sr-only">Previous character</span>
            </Link>
          ) : null}
          <Crest m={current} size={30} />
          <span className="min-w-0">
            <span className="pulsar-title block truncate text-[16px] leading-tight text-fg">{current.name}</span>
            <span className="block text-[12.5px] leading-tight text-fg-subtle">
              <span style={{ color: classColor(current.className) }}>{current.className}</span>
              {members.length > 1 ? ` · ${index + 1} of ${members.length}` : ""}
            </span>
          </span>
          {next && nextHref ? (
            <Link href={nextHref} className={key} title={`${next.name}: next character ( ] )`}>
              <span className="sr-only">Next character</span>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : null}
        </p>
      ) : (
        <span />
      )}
      <nav aria-label="Character pages" className="pulsar-seg max-w-full overflow-x-auto">
        {CHARACTER_SECTIONS.map((s) => (
          <Link key={s.id || "overview"} href={s.id ? `${base}/${s.id}` : base} aria-current={section === s.id ? "page" : undefined}>
            {s.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
