"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { UpdateButton } from "@/components/app-update";
import { Countdown } from "@/components/countdown";
import { useCrosshair } from "@/components/crosshair";
import { Ago, useNow } from "@/components/live-time";
import { LookMenu, useLookLinks, useRememberLook, useSearchKeys } from "@/components/look-links";
import { NirnsideMark } from "@/components/nirnside-mark";
import { PARTY_NAV, navItemVisible } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { metroLines, stopOf } from "@/lib/metro/lines";
import { toMetroHref } from "@/lib/metro/links";
import type { MetroMode } from "@/lib/metro/mode";
import { whereOn } from "@/lib/metro/network";
import { MetroModeSwitch } from "./mode-switch";

const MembersContext = createContext<PartyMember[]>([]);
/** The roster, for a character's page. Read once by the Metro layout. */
export function useMetroMembers(): PartyMember[] {
  return useContext(MembersContext);
}

/** The time on this computer, as a station clock gives it. */
function Clock() {
  const now = useNow();
  return (
    <span className="metro-top-item hidden font-bold tabular-nums text-fg lg:inline-flex" suppressHydrationWarning title="The time on this computer">
      {new Date(now * 1000).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
    </span>
  );
}

/**
 * Metro's frame (metro.css says what the look is). The strip across the
 * top carries Nirnside's mark and the indicator board; the rail down the side
 * is every line with its stations; and the page stands under a nameplate
 * that says which line and station this is and offers the stations either
 * side, so the next page along is always one click away.
 */
export function MetroShell({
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
  mode: MetroMode;
  children: ReactNode;
}) {
  useCrosshair();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const lines = useMemo(() => metroLines(off, members), [off, members]);
  const where = useMemo(() => whereOn(lines, pathname), [lines, pathname]);
  const central = pathname === "/metro" || pathname === "/metro/";

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);
  useLookLinks(toMetroHref);
  useRememberLook("metro");

  const pages = useMemo<PartyLink[]>(
    () =>
      PARTY_NAV.flatMap((g) => g.items)
        .filter((i) => navItemVisible(i, off))
        .map((i) => ({ id: i.id, label: i.label, href: toMetroHref(i.href), blurb: "Open" })),
    [off],
  );
  // On the rail the roster's twenty stops are folded away; the one you are at stands out with its neighbours.
  const stop = where?.station.minor ? where : null;

  return (
    <div className="metro-root">
      <header className="metro-top">
        <Link href="/metro" className="metro-brand" title="Central: where every line meets">
          <NirnsideMark small className="h-[26px] w-[26px] shrink-0" />
          Nirnside
        </Link>
        <div className="metro-indicator">
          {reset ? (
            <span title={`Dailies reset every day at ${String(reset.hourUtc).padStart(2, "0")}:00 UTC`}>
              Reset in{" "}
              <b>
                <Countdown to={reset.at} />
              </b>
            </span>
          ) : null}
          {account ? (
            <span className="hidden sm:inline" title="Everything here is as of each character's last save">
              Last save{" "}
              <b>
                <Ago at={account.lastSnapshot} />
              </b>
            </span>
          ) : null}
          {account ? (
            <span className="hidden xl:inline">
              {account.displayName}
              {account.region ? ` · ${account.region}` : ""}
            </span>
          ) : (
            <span>No account read yet</span>
          )}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          <UpdateButton className="rounded-[3px]" />
          <button type="button" className="metro-top-item" onClick={openPalette} title="Search (Ctrl K)">
            <Search className="h-4 w-4" aria-hidden />
            <span className="hidden md:inline">Search</span>
          </button>
          <MetroModeSwitch initial={mode} />
          <LookMenu current="metro" summaryClassName="metro-top-item cursor-pointer" panelClassName="rounded-[4px] border-2 border-fg bg-bg-elev p-1.5 shadow-[var(--shadow-pop)]" itemClassName="rounded-[3px]" />
          <Clock />
        </div>
      </header>

      <nav aria-label="Lines" className="metro-rail">
        <Link href="/metro" className="metro-central" aria-current={central ? "page" : undefined}>
          Central
        </Link>
        {lines.map((line) => (
          <section key={line.id} className={`metro-line metro-line-${line.id}`}>
            <p className="metro-line-name">{line.name}</p>
            <ul className="metro-stops">
              {line.stations
                .filter((s) => !s.minor)
                .map((s) => {
                  const here = where?.station.href === s.href;
                  const through = !!stop && s.href === "/metro/characters";
                  return (
                    <li key={s.href}>
                      <Link href={s.href} className="metro-stop" aria-current={here ? "page" : undefined} data-through={through ? "" : undefined}>
                        {s.label}
                        {s.href === "/metro/characters" && members.length > 0 ? <span className="metro-stop-note">{members.length} stops</span> : null}
                      </Link>
                    </li>
                  );
                })}
              {line.id === "characters" && stop
                ? [stop.before, stop.station, stop.after]
                    .filter((s): s is NonNullable<typeof s> => !!s && !!s.minor)
                    .map((s) => (
                      <li key={s.href}>
                        <Link href={s.href} className="metro-stop minor" aria-current={s.href === stop.station.href ? "page" : undefined}>
                          {s.label}
                        </Link>
                      </li>
                    ))
                : null}
            </ul>
          </section>
        ))}
      </nav>

      <MembersContext.Provider value={members}>
        <main className="metro-main">
          {where ? (
            <div className={`metro-plate metro-line-${where.line.id}`}>
              <span className="metro-plate-line hidden md:inline">{where.line.name}</span>
              <b key={where.station.href}>{where.station.minor ? (members.find((m) => stopOf(m.id) === where.station.href)?.name ?? where.station.label) : where.station.label}</b>
              <span className="ml-auto flex items-center gap-1">
                {where.before ? (
                  <Link href={where.before.href} title={`The station before: ${where.before.label}`}>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                    {where.before.label}
                  </Link>
                ) : (
                  <Link href="/metro" title="Central: where every line meets">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                    Central
                  </Link>
                )}
                {where.after ? (
                  <Link href={where.after.href} title={`The next station: ${where.after.label}`}>
                    {where.after.label}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                ) : null}
              </span>
            </div>
          ) : null}
          <div className="metro-page" data-arrive>
            {children}
          </div>
        </main>
      </MembersContext.Provider>

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toMetroHref} />
    </div>
  );
}
