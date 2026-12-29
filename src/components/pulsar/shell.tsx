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
  Images,
  Layers,
  Library,
  ListChecks,
  Radar,
  Search,
  Settings,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { UpdateButton } from "@/components/app-update";
import { Countdown } from "@/components/countdown";
import { useCrosshair } from "@/components/crosshair";
import { Ago } from "@/components/live-time";
import { LookMenu, useLookLinks, useRememberLook, useSearchKeys } from "@/components/look-links";
import { NirnsideMark } from "@/components/nirnside-mark";
import { PARTY_NAV, navItemActive, navItemVisible, type PartyIcon } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { toPulsarHref } from "@/lib/pulsar/links";

const ICONS: Record<PartyIcon, LucideIcon> = {
  home: Radar,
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
/** The first page is the scope. Every other page keeps its own name. */
const RELABEL: Record<string, string> = { home: "Scope" };

const MembersContext = createContext<PartyMember[]>([]);
/** The roster, for a character's page. Read once by the Pulsar layout. */
export function usePulsarMembers(): PartyMember[] {
  return useContext(MembersContext);
}

/**
 * Pulsar's frame (pulsar.css says what the look is): a console. Readouts
 * across the top, every section down the side, and the page in a viewport
 * with a bracket at each corner. A line of light passes down the viewport
 * whenever the page changes: the console reading the new page in.
 */
export function PulsarShell({
  account,
  members,
  disabled,
  reset,
  children,
}: {
  account: PartyAccount | null;
  members: PartyMember[];
  disabled: string[];
  reset: { at: number; hourUtc: number } | null;
  children: ReactNode;
}) {
  useCrosshair();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const asParty = pathname.replace(/^\/pulsar/, "/party");

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);
  useLookLinks(toPulsarHref);
  useRememberLook("pulsar");

  const groups = useMemo(
    () =>
      PARTY_NAV.map((g) => ({ label: g.label, items: g.items.filter((i) => navItemVisible(i, off)) })).filter((g) => g.items.length > 0),
    [off],
  );
  const pages = useMemo<PartyLink[]>(
    () => groups.flatMap((g) => g.items).map((i) => ({ id: i.id, label: RELABEL[i.id] ?? i.label, href: toPulsarHref(i.href), blurb: "Open" })),
    [groups],
  );

  return (
    <div className="pulsar-root">
      <div className="pulsar-void" aria-hidden />
      <header className="pulsar-top">
        <Link href="/pulsar" className="pulsar-brand" title="The scope: everything on a timer">
          <NirnsideMark small className="h-[24px] w-[24px] shrink-0" />
          Nirnside
        </Link>
        <div className="pulsar-readouts">
          {reset ? (
            <span title={`Dailies reset every day at ${String(reset.hourUtc).padStart(2, "0")}:00 UTC`}>
              <i>Reset in</i>
              <b>
                <Countdown to={reset.at} />
              </b>
            </span>
          ) : null}
          {account ? (
            <span className="hidden sm:flex" title="Everything here is as of each character's last save">
              <i>Last save</i>
              <b>
                <Ago at={account.lastSnapshot} />
              </b>
            </span>
          ) : null}
          {account ? (
            <span className="hidden xl:flex">
              <i>Account</i>
              <b>
                {account.displayName}
                {account.region ? ` · ${account.region}` : ""}
              </b>
            </span>
          ) : (
            <span>
              <i>Account</i>
              <b>Not read yet</b>
            </span>
          )}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          <UpdateButton className="rounded-[2px]" />
          <button type="button" className="pulsar-key" onClick={openPalette} title="Search (Ctrl K)">
            <Search className="h-4 w-4" aria-hidden />
            <span className="hidden md:inline">Search</span>
          </button>
          <LookMenu current="pulsar" summaryClassName="pulsar-key cursor-pointer" panelClassName="pulsar-drop p-1.5" itemClassName="rounded-[2px]" />
        </div>
      </header>

      <nav aria-label="Sections" className="pulsar-rail">
        {groups.map((g) => (
          <section key={g.label}>
            {g.label !== "Overview" ? <p className="pulsar-rail-label">{g.label}</p> : null}
            {g.items.map((i) => {
              const Icon = ICONS[i.icon];
              const here = navItemActive(i, asParty);
              return (
                <Link key={i.id} href={toPulsarHref(i.href)} className="pulsar-nav" aria-current={here ? "page" : undefined}>
                  <Icon className="h-[17px] w-[17px] shrink-0" aria-hidden />
                  <span className="truncate">{RELABEL[i.id] ?? i.label}</span>
                </Link>
              );
            })}
          </section>
        ))}
      </nav>

      <MembersContext.Provider value={members}>
        <main className="pulsar-main">
          <i key={pathname} className="pulsar-wipe" aria-hidden />
          <div className="pulsar-page" data-arrive>
            {children}
          </div>
        </main>
      </MembersContext.Provider>

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toPulsarHref} />
    </div>
  );
}
