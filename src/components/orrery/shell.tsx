"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Backpack,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  Layers,
  Library,
  ListChecks,
  Search,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { timeAgo } from "@/lib/format";
import { LOOKS } from "@/lib/looks";
import { toOrreryHref } from "@/lib/orrery/links";
import { PARTY_NAV, navItemVisible, type PartyIcon } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import { ResetCountdown } from "@/components/reset-countdown";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";

const ICONS: Record<PartyIcon, LucideIcon> = {
  home: Sparkles,
  bag: Backpack,
  layers: Layers,
  trophy: Trophy,
  calendar: CalendarCheck,
  users: Users,
  book: BookOpen,
  library: Library,
  list: ListChecks,
  swords: Swords,
  settings: Settings,
};
const RELABEL: Record<string, string> = { home: "Sky" };

const MembersContext = createContext<PartyMember[]>([]);
export function useOrreryMembers(): PartyMember[] {
  return useContext(MembersContext);
}

/** The dock's items: Party's navigation, flat, Orrery addresses. */
function dockItems(off: Set<string>) {
  return PARTY_NAV.map((g) => ({
    label: g.label,
    items: g.items
      .filter((i) => navItemVisible(i, off))
      .map((i) => ({ ...i, label: RELABEL[i.id] ?? i.label, href: toOrreryHref(i.href), match: i.match.map(toOrreryHref) })),
  })).filter((g) => g.items.length > 0);
}

function active(match: string[], pathname: string): boolean {
  return match.some((m) => (m === "/orrery" ? pathname === "/orrery" : m.endsWith("/") ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`)));
}

function LookMenu() {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && ref.current?.open) ref.current.open = false;
    }
    function onClick(e: MouseEvent) {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return (
    <details ref={ref} className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-full px-2.5 py-1 text-[13px] text-fg-muted hover:bg-surface-2/60 hover:text-fg [&::-webkit-details-marker]:hidden">
        Look
        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
      </summary>
      <div className="orrery-glass absolute right-0 z-50 mt-2 w-72 p-1.5">
        {LOOKS.map((l) =>
          l.id === "orrery" ? (
            <p key={l.id} className="rounded-xl bg-accent-soft px-3 py-2 text-[13px]">
              <span className="block text-fg">{l.label}</span>
              <span className="block text-[12px] text-fg-subtle">{l.blurb}</span>
            </p>
          ) : (
            <Link key={l.id} href={l.href} data-look={l.id} className="block rounded-xl px-3 py-2 text-[13px] hover:bg-surface-2/70">
              <span className="block text-fg">{l.label}</span>
              <span className="block text-[12px] text-fg-subtle">{l.blurb}</span>
            </Link>
          ),
        )}
      </div>
    </details>
  );
}

export function OrreryShell({
  account,
  members,
  disabled,
  reset,
  children,
}: {
  account: PartyAccount | null;
  members: PartyMember[];
  disabled: string[];
  /** The next daily reset and the reset hour, for the strip's readout. */
  reset: { at: number; hourUtc: number } | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const groups = useMemo(() => dockItems(off), [off]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPalette((v) => !v);
        return;
      }
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
      if (!typing && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setPalette(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Shared boards link to Atlas and Party addresses; open the Orrery page instead.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | SVGAElement | null;
      if (!a) return;
      const el = a as HTMLAnchorElement;
      if (el.dataset?.look || (el.target && el.target !== "_self") || el.hasAttribute("download")) return;
      const raw = typeof el.href === "string" ? el.href : (a as SVGAElement).href.baseVal;
      const url = new URL(raw, window.location.href);
      if (url.origin !== window.location.origin) return;
      const path = `${url.pathname}${url.search}${url.hash}`;
      const mapped = toOrreryHref(path);
      if (mapped === path) return;
      e.preventDefault();
      e.stopPropagation();
      router.push(mapped);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  const pages = useMemo<PartyLink[]>(
    () => groups.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, href: i.href, blurb: g.label }))),
    [groups],
  );

  return (
    <div className="flex min-h-full flex-col">
      <div className="orrery-sky" aria-hidden />
      <header className="orrery-strip sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center gap-6 px-5 md:px-8">
          <Link href="/orrery" className="flex shrink-0 items-baseline gap-2" title="The sky">
            <span className="font-display text-[24px] text-fg">Nirnside</span>
            <span className="orrery-title text-[15px] text-fg-subtle">Orrery</span>
          </Link>
          <dl className="hidden min-w-0 flex-1 items-center justify-center gap-10 md:flex">
            {reset ? (
              <div className="text-center">
                <dd className="text-[14px] text-fg">
                  <ResetCountdown compact resetAt={reset.at} resetHourUtc={reset.hourUtc} />
                </dd>
                <dt className="text-[11px] text-fg-subtle">daily reset</dt>
              </div>
            ) : null}
            {account ? (
              <div className="text-center">
                <dd className="text-[14px] text-fg">{timeAgo(account.lastSnapshot)}</dd>
                <dt className="text-[11px] text-fg-subtle">last save</dt>
              </div>
            ) : null}
            {account ? (
              <div className="text-center">
                <dd className="text-[14px] text-fg">{account.displayName}</dd>
                <dt className="text-[11px] text-fg-subtle">
                  {account.region}
                  {account.esoPlus ? ", ESO Plus" : ""}
                </dt>
              </div>
            ) : null}
          </dl>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setPalette(true)}
              title="Search (Ctrl K)"
              className="flex items-center gap-2 rounded-full border border-[var(--glass-edge)] bg-[var(--glass)] px-3 py-1 text-[13px] text-fg-subtle hover:text-fg"
            >
              <Search className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-border px-1 text-[11px] md:inline">Ctrl K</kbd>
            </button>
            <LookMenu />
          </div>
        </div>
      </header>

      <MembersContext.Provider value={members}>
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-5 pb-32 pt-4 md:px-8">{children}</main>
      </MembersContext.Provider>

      <nav aria-label="Main" className="orrery-dock">
        <ul className="flex items-stretch gap-0.5 overflow-x-auto px-2 py-1.5">
          {groups.map((g, gi) => (
            <li key={g.label} className="flex items-stretch">
              {gi > 0 ? <span className="mx-1.5 my-2 w-px bg-[var(--glass-edge)]" aria-hidden /> : null}
              <ul className="flex items-stretch gap-0.5">
                {g.items.map((i) => {
                  const Icon = ICONS[i.icon];
                  const on = active(i.match, pathname);
                  return (
                    <li key={i.id}>
                      <Link
                        href={i.href}
                        aria-current={on ? "page" : undefined}
                        title={i.label}
                        className={`flex w-[68px] flex-col items-center gap-1 rounded-2xl px-1 pb-1.5 pt-2 text-[11px] transition-colors ${
                          on ? "bg-accent-soft text-fg" : "text-fg-subtle hover:bg-surface-2/60 hover:text-fg"
                        }`}
                      >
                        <Icon className="orrery-dock-glyph h-[18px] w-[18px]" aria-hidden />
                        <span className="truncate leading-none">{i.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </nav>

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toOrreryHref} />
    </div>
  );
}
