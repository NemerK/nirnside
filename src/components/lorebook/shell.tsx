"use client";

import { useKeptView } from "@/components/keep-view";
import { useCrosshair } from "@/components/crosshair";
import { AreaScene } from "@/components/art/area-scene";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Backpack,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  Feather,
  Layers,
  Library,
  Handshake,
  Diamond,
  ListChecks,
  Search,
  Settings,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
  Images,
} from "lucide-react";
import { toLorebookHref } from "@/lib/lorebook/links";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";
import { PARTY_NAV, navItemVisible, type PartyIcon } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import { LookMenu, useLookLinks, useRememberLook, useSearchKeys } from "@/components/look-links";
import { UpdateButton } from "@/components/app-update";
import { ResetCountdown } from "@/components/reset-countdown";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { Banner, Lozenge } from "./ui";
import { Ago } from "@/components/live-time";

const ICONS: Record<PartyIcon, LucideIcon> = {
  home: Feather,
  bag: Backpack,
  layers: Layers,
  trophy: Trophy,
  calendar: CalendarCheck,
  users: Users,
  book: BookOpen,
  library: Library,
  companion: Handshake,
  shard: Diamond,
  raid: CalendarClock,
  image: Images,
  list: ListChecks,
  swords: Swords,
  settings: Settings,
};
const LIBRARY_PAGES: Record<string, string> = { sets: "Sets", skills: "Skills", "champion-points": "Champion Points", scribing: "Scribing", houses: "Houses", companions: "Companions" };

const MembersContext = createContext<PartyMember[]>([]);
export function useLorebookMembers(): PartyMember[] {
  return useContext(MembersContext);
}

function chapters(off: Set<string>) {
  return PARTY_NAV.map((g) => ({
    label: g.label,
    items: g.items.filter((i) => navItemVisible(i, off)).map((i) => ({ ...i, label: i.id === "home" ? "Overview" : i.label, href: toLorebookHref(i.href), match: i.match.map(toLorebookHref) })),
  })).filter((g) => g.items.length > 0);
}

function active(match: string[], pathname: string): boolean {
  return match.some((m) => (m === "/lorebook" ? pathname === "/lorebook" : m.endsWith("/") ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`)));
}

export interface LorebookStatus {
  /** Timers that ran out while logged out and wait for the player. */
  ready: number;
  /** Research slots with nothing in them, across the account. */
  idle: number;
}

export function LorebookShell({
  account,
  members,
  disabled,
  reset,
  status,
  children,
}: {
  account: PartyAccount | null;
  members: PartyMember[];
  disabled: string[];
  reset: { at: number; hourUtc: number } | null;
  status: LorebookStatus | null;
  children: ReactNode;
}) {
  useCrosshair();
  const pathname = usePathname();
  const router = useRouter();
  const [palette, setPalette] = useState(false);
  const [find, setFind] = useState("");
  const off = useMemo(() => new Set(disabled), [disabled]);
  const groups = useMemo(() => chapters(off), [off]);
  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);
  useLookLinks(toLorebookHref);
  useRememberLook("lorebook");

  // On a character's pages: who it is, and which of their pages.
  const onCharacter = pathname.match(/^\/lorebook\/c\/([^/]+)(\/.*)?$/);
  const currentId = onCharacter ? decodeURIComponent(onCharacter[1]) : null;
  const kept = useKeptView();
  // The page within the character, then the view picked on it: both follow a switch.
  const page = onCharacter?.[2] ?? "";
  const rest = onCharacter ? `${page}${kept}` : "";
  const index = currentId ? members.findIndex((m) => m.id === currentId) : -1;

  // [ and ] step through the company, keeping the page.
  useEffect(() => {
    if (!currentId) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "[" && e.key !== "]") return;
      if (e.metaKey || e.ctrlKey || e.altKey || members.length < 2) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      const by = e.key === "]" ? 1 : -1;
      const next = members[(Math.max(index, 0) + by + members.length) % members.length];
      router.push(`/lorebook/c/${encodeURIComponent(next.id)}${rest}`);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentId, members, index, rest, router]);

  const pages = useMemo<PartyLink[]>(() => groups.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, href: i.href, blurb: g.label }))), [groups]);
  const shown = useMemo(() => {
    const term = find.trim().toLowerCase();
    return term ? members.filter((m) => m.name.toLowerCase().includes(term) || m.className.toLowerCase().includes(term)) : members;
  }, [members, find]);

  // Where you are, as a trail back up.
  const crumbs: { label: string; href?: string }[] = [];
  if (onCharacter) {
    crumbs.push({ label: "Roster", href: "/lorebook/characters" });
    const who = members[index];
    const section = page.replace(/^\//, "").split("/")[0] ?? "";
    const label = CHARACTER_SECTIONS.find((s) => s.id === section && s.id !== "")?.label;
    crumbs.push({ label: who?.name ?? "Character", href: label ? `/lorebook/c/${encodeURIComponent(currentId ?? "")}` : undefined });
    if (label) crumbs.push({ label });
  } else {
    const item = groups.flatMap((g) => g.items).find((i) => active(i.match, pathname));
    if (item && item.id !== "home") {
      const sub = pathname.startsWith("/lorebook/library/") ? LIBRARY_PAGES[pathname.split("/")[3] ?? ""] : undefined;
      crumbs.push({ label: item.label, href: sub ? item.href : undefined });
      if (sub) crumbs.push({ label: sub });
    }
  }

  return (
    <div className="flex min-h-full">
      <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2 focus:text-fg">
        Skip to the page
      </a>

      <aside className="lore-frame sticky top-0 hidden h-dvh w-[268px] shrink-0 flex-col lg:flex">
        <div className="px-5 pb-3 pt-5">
          <Link href="/lorebook" className="block" title="Overview">
            <span className="font-display block text-[25px] uppercase leading-none tracking-[0.14em] text-fg">Nirnside</span>
            <Lozenge className="mt-2.5" />
            <span className="mt-2 block truncate text-[13.5px] text-fg-muted">Lorebook of {account?.displayName || "your account"}</span>
          </Link>
          <button
            type="button"
            onClick={openPalette}
            className="mt-4 flex w-full items-center gap-2 border border-border bg-black/30 px-2.5 py-1.5 text-left text-[14.5px] text-fg-muted hover:border-border-strong hover:text-fg"
          >
            <Search className="h-3.5 w-3.5" aria-hidden />
            <span className="flex-1">Search</span>
            <kbd className="border border-border px-1 font-mono text-[10.5px]">Ctrl K</kbd>
          </button>
          {status && (status.ready > 0 || status.idle > 0) ? (
            <Link href="/lorebook#hand" className="mt-3 block text-[13px] text-fg-muted hover:text-fg">
              {status.ready > 0 ? <span className="text-ok">{status.ready} ready</span> : null}
              {status.ready > 0 && status.idle > 0 ? " · " : null}
              {status.idle > 0 ? `${status.idle} research ${status.idle === 1 ? "slot" : "slots"} idle` : null}
            </Link>
          ) : null}
        </div>

        <nav aria-label="Chapters" className="px-5">
          {groups.map((g) => (
            <div key={g.label} className="mb-2.5">
              <p className="lore-title mb-0.5 !text-[10.5px] uppercase !text-bronze">{g.label}</p>
              <ul>
                {g.items.map((i) => {
                  const Icon = ICONS[i.icon];
                  const on = active(i.match, pathname);
                  return (
                    <li key={i.id}>
                      <Link
                        href={i.href}
                        aria-current={on ? "page" : undefined}
                        className={`lore-mark flex items-center gap-2.5 py-[3px] pl-1.5 text-[15.5px] ${on ? "" : "text-fg-muted hover:text-fg"}`}
                      >
                        <Icon className="h-[15px] w-[15px] shrink-0" aria-hidden />
                        {i.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {members.length > 0 ? (
          <div className="mt-1 flex min-h-0 flex-1 flex-col border-t border-border pt-2.5">
            <div className="flex items-center justify-between gap-2 px-5">
              <p className="lore-title !text-[10.5px] uppercase !text-bronze">The company</p>
              {members.length > 8 ? (
                <input
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                  placeholder="Find"
                  aria-label="Find a character"
                  className="w-24 border-b border-border bg-transparent px-0.5 text-[13px] text-fg placeholder:text-fg-subtle focus:border-bronze focus:outline-none"
                />
              ) : null}
            </div>
            <ul className="mt-1 flex-1 overflow-y-auto px-5 pb-2">
              {shown.map((m) => {
                const on = m.id === currentId;
                return (
                  <li key={m.id}>
                    <Link
                      href={`/lorebook/c/${encodeURIComponent(m.id)}${rest}`}
                      aria-current={on ? "page" : undefined}
                      title={`${m.name}: ${m.race} ${m.className}`}
                      className={`lore-mark flex items-center gap-2 py-[2px] pl-1.5 text-[15px] ${on ? "" : "text-fg-muted hover:text-fg"}`}
                    >
                      <Banner alliance={m.alliance} className={m.className} size={13} unknown={m.lastSeen == null} />
                      <span className="min-w-0 flex-1 truncate">{m.name}</span>
                    </Link>
                  </li>
                );
              })}
              {shown.length === 0 ? <li className="py-1 text-[13px] text-fg-muted">No one by that name.</li> : null}
            </ul>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        <div className="relative flex items-center justify-between gap-2 border-t border-border px-5 py-2.5 text-[12.5px] text-fg-muted">
          <span>Local and private</span>
          <LookMenu
            current="lorebook"
            up
            anchored
            align="left"
            summaryClassName="px-1.5 py-0.5 text-[13px] text-fg-muted hover:text-fg"
            panelClassName="ml-2 border border-bronze bg-[#100f0d] p-1 shadow-[var(--shadow-pop)]"
            itemClassName=""
          />
        </div>
      </aside>

      <div className="lore-hall flex min-w-0 flex-1 flex-col">
        {/* Below the sidebar's width: the chapters as one scrolling row. */}
        <nav aria-label="Chapters" className="lore-frame relative flex items-center gap-4 overflow-x-auto px-4 py-2 lg:hidden">
          <Link href="/lorebook" className="font-display shrink-0 text-[19px] text-fg">
            Nirnside
          </Link>
          {groups
            .flatMap((g) => g.items)
            .map((i) => (
              <Link key={i.id} href={i.href} aria-current={active(i.match, pathname) ? "page" : undefined} className="shrink-0 text-[14px] text-fg-muted aria-[current]:text-fg">
                {i.label}
              </Link>
            ))}
        </nav>

        <div className="sticky top-0 z-30 border-b border-border-strong bg-[rgb(12_11_10/0.9)] backdrop-blur">
          <div className="flex h-11 items-center justify-between gap-4 px-5 md:px-9">
            <nav aria-label="You are here" className="flex min-w-0 items-center gap-1 text-[14px] text-fg-subtle">
              <Link href="/lorebook" className={crumbs.length === 0 ? "text-fg" : "hover:text-fg"}>
                Overview
              </Link>
              {crumbs.map((cr, i) => (
                <span key={`${cr.label}-${i}`} className="flex min-w-0 items-center gap-1">
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {cr.href ? (
                    <Link href={cr.href} className="truncate hover:text-fg">
                      {cr.label}
                    </Link>
                  ) : (
                    <span className="truncate text-fg" aria-current="page">
                      {cr.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
            <div className="flex shrink-0 items-center gap-4">
              <p className="hidden items-center gap-4 text-[13px] text-fg-subtle sm:flex">
                {reset ? <ResetCountdown compact resetAt={reset.at} resetHourUtc={reset.hourUtc} /> : null}
                {account ? <span title="Everything here is as of each character's last save">Last save <Ago at={account.lastSnapshot} title="Everything here is as of each character's last save" /></span> : null}
              </p>
              {/* Squared, like every plate in this look. */}
              <UpdateButton className="rounded-[3px]" />
            </div>
          </div>
        </div>

        <MembersContext.Provider value={members}>
          <main id="page" className="area-art-host mx-auto w-full max-w-[1400px] flex-1 px-5 pb-16 pt-7 md:px-9">
            <AreaScene />
            <div data-arrive>{children}</div>
          </main>
        </MembersContext.Provider>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toLorebookHref} />
    </div>
  );
}
