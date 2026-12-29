"use client";

import { useCrosshair } from "@/components/crosshair";
import { AreaScene } from "@/components/art/area-scene";
import { Horizon } from "@/components/art/scenes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  Backpack,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Layers,
  Library,
  Handshake,
  Diamond,
  ListChecks,
  Search,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
  Images,
} from "lucide-react";
import { LookMenu, useLookLinks, useRememberLook, useSearchKeys } from "@/components/look-links";
import { UpdateButton } from "@/components/app-update";
import { toOrreryHref } from "@/lib/orrery/links";
import { PARTY_NAV, navItemVisible, type PartyIcon } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import { ResetCountdown } from "@/components/reset-countdown";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { Ago } from "@/components/live-time";

const ICONS: Record<PartyIcon, LucideIcon> = {
  home: Sparkles,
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
  useCrosshair();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const groups = useMemo(() => dockItems(off), [off]);

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);

  useLookLinks(toOrreryHref);
  useRememberLook("orrery");

  const pages = useMemo<PartyLink[]>(
    () => groups.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, href: i.href, blurb: g.label }))),
    [groups],
  );

  return (
    <div className="flex min-h-full flex-col">
      <div className="orrery-sky" aria-hidden />
      <div className="orrery-land" aria-hidden>
        <Horizon />
      </div>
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
                <dd className="text-[14px] text-fg"><Ago at={account.lastSnapshot} /></dd>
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
            <span className="mr-2 flex empty:hidden">
              <UpdateButton />
            </span>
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
            <LookMenu current="orrery" summaryClassName="rounded-full px-2.5 py-1 text-[13px] text-fg-muted hover:bg-surface-2/60 hover:text-fg" panelClassName="rounded-2xl border border-[var(--glass-edge)] bg-[rgb(11_16_32/0.94)] p-1.5 shadow-[var(--shadow-pop)] backdrop-blur-xl" itemClassName="rounded-xl" />
          </div>
        </div>
      </header>

      <MembersContext.Provider value={members}>
        <main className="area-art-host mx-auto w-full max-w-[1480px] flex-1 px-5 pb-32 pt-4 md:px-8">
          <AreaScene />
          <div data-arrive>{children}</div>
        </main>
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
