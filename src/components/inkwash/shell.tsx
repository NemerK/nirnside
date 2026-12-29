"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  Backpack,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Diamond,
  Handshake,
  Layers,
  House,
  Library,
  ListChecks,
  Search,
  Settings,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
  Images,
} from "lucide-react";
import { UpdateButton } from "@/components/app-update";
import { AreaScene } from "@/components/art/area-scene";
import { useCrosshair } from "@/components/crosshair";
import { Ago } from "@/components/live-time";
import { LookMenu, useLookLinks, useRememberLook, useSearchKeys } from "@/components/look-links";
import { NirnsideMark } from "@/components/nirnside-mark";
import { PARTY_NAV, navItemVisible, type PartyIcon } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { Countdown } from "@/components/countdown";
import { toInkwashHref } from "@/lib/inkwash/links";
import type { InkwashMode } from "@/lib/inkwash/mode";
import { ModeSwitch } from "./mode-switch";

const ICONS: Record<PartyIcon, LucideIcon> = {
  home: House,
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
const RELABEL: Record<string, string> = { home: "Overview" };

const MembersContext = createContext<PartyMember[]>([]);
/** The roster, for a character page's switcher. Read once by the Inkwash layout. */
export function useInkwashMembers(): PartyMember[] {
  return useContext(MembersContext);
}

/** Party's navigation, at Inkwash's addresses. */
export function inkwashNav(off: Set<string>) {
  return PARTY_NAV.map((g) => ({
    label: g.label,
    items: g.items
      .filter((i) => navItemVisible(i, off))
      .map((i) => ({ ...i, label: RELABEL[i.id] ?? i.label, href: toInkwashHref(i.href), match: i.match.map(toInkwashHref) })),
  })).filter((g) => g.items.length > 0);
}

function active(match: string[], pathname: string): boolean {
  return match.some((m) => (m === "/inkwash" ? pathname === "/inkwash" : m.endsWith("/") ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`)));
}

/**
 * Inkwash's frame. Everything is one click away and stays where it is: the
 * rail down the side always shows every section by name, and a quiet strip
 * across the top says where you are, when the day resets, how old the data
 * is, and holds the light and dark switch.
 */
export function InkwashShell({
  account,
  members,
  disabled,
  reset,
  mode,
  children,
}: {
  account: PartyAccount | null;
  members: PartyMember[];
  disabled: string[];
  reset: { at: number; hourUtc: number } | null;
  mode: InkwashMode;
  children: ReactNode;
}) {
  useCrosshair();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const groups = useMemo(() => inkwashNav(off), [off]);

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);
  useLookLinks(toInkwashHref);
  useRememberLook("inkwash");

  const pages = useMemo<PartyLink[]>(() => groups.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, href: i.href, blurb: g.label }))), [groups]);
  const here = groups.flatMap((g) => g.items.map((i) => ({ group: g.label, item: i }))).find((x) => active(x.item.match, pathname));

  return (
    <div className="inkwash-ground flex min-h-full">
      <aside className="inkwash-rail sticky top-0 flex h-dvh w-16 shrink-0 flex-col lg:w-56">
        <Link href="/inkwash" className="flex h-16 items-center gap-3 px-4 lg:px-5" title="Overview: everything at a glance">
          <NirnsideMark small className="h-8 w-8 shrink-0" />
          <span className="inkwash-title hidden text-[19px] text-fg lg:inline">Nirnside</span>
        </Link>
        <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4 lg:px-3">
          {groups.map((g) => (
            <div key={g.label} className="mt-4 first:mt-1">
              {g.items.length === 1 && g.items[0].label === g.label ? null : <p className="hidden px-3 pb-1.5 text-[12px] text-fg-subtle lg:block">{g.label}</p>}
              <ul className="space-y-0.5">
                {g.items.map((i) => {
                  const Icon = ICONS[i.icon];
                  const on = active(i.match, pathname);
                  return (
                    <li key={i.id}>
                      <Link href={i.href} aria-current={on ? "page" : undefined} title={i.label} className="inkwash-nav-item flex min-h-[38px] items-center justify-center gap-3 px-3 text-[15px] lg:justify-start">
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                        <span className="hidden lg:inline">{i.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="space-y-2.5 p-2.5 lg:p-3">
          <UpdateButton className="w-full rounded-[10px] max-lg:px-0" labelClassName="hidden lg:inline" />
          <button
            type="button"
            onClick={() => setPalette(true)}
            title="Search (Ctrl K)"
            className="flex min-h-[38px] w-full items-center justify-center gap-2.5 rounded-[10px] border border-border bg-surface px-3 text-[14px] text-fg-subtle hover:border-border-strong hover:text-fg lg:justify-start"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden />
            <span className="hidden lg:inline">Search</span>
            <kbd className="ml-auto hidden rounded border border-border px-1.5 text-[11px] lg:inline">Ctrl K</kbd>
          </button>
          {account ? (
            <p className="hidden px-1 text-[13px] leading-snug text-fg-subtle lg:block">
              {account.displayName}
              <span className="block">
                {account.region}
                {account.esoPlus ? ", ESO Plus" : ""}
              </span>
            </p>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 md:px-8">
          <p className="min-w-0 text-[14px] text-fg-subtle" aria-label="Where you are">
            {here ? (
              <>
                {here.group === here.item.label ? null : (
                  <>
                    {here.group} <span aria-hidden>/</span>{" "}
                  </>
                )}
                <span className="text-fg">{here.item.label}</span>
              </>
            ) : null}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-fg-muted">
            {reset ? (
              <span className="flex items-baseline gap-1.5" title={`Dailies reset every day at ${String(reset.hourUtc).padStart(2, "0")}:00 UTC`}>
                <span className="text-fg-subtle">Daily reset</span>
                <span className="text-fg">
                  in <Countdown to={reset.at} />
                </span>
              </span>
            ) : null}
            {account ? (
              <span className="flex items-baseline gap-1.5" title="Everything here is as of each character's last save">
                <span className="text-fg-subtle">Last save</span>
                <Ago at={account.lastSnapshot} className="text-fg" />
              </span>
            ) : null}
            <ModeSwitch initial={mode} />
            <LookMenu current="inkwash" summaryClassName="rounded-full px-2.5 py-1.5 text-[14px] text-fg-muted hover:bg-surface-2 hover:text-fg" panelClassName="rounded-[14px] border border-border-strong bg-bg-elev p-1.5 shadow-[var(--shadow-pop)]" itemClassName="rounded-[10px]" />
          </div>
        </header>

        <MembersContext.Provider value={members}>
          <main className="area-art-host min-w-0 flex-1 px-4 pb-14 pt-2 md:px-8">
            <AreaScene />
            <div className="mx-auto w-full max-w-[1440px]" data-arrive>{children}</div>
          </main>
        </MembersContext.Provider>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toInkwashHref} />
    </div>
  );
}
