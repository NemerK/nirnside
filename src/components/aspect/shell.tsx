"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Fragment, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { UpdateButton } from "@/components/app-update";
import { Countdown } from "@/components/countdown";
import { useCrosshair } from "@/components/crosshair";
import { Ago } from "@/components/live-time";
import { LookMenu, useLookLinks, useRememberLook, useSearchKeys } from "@/components/look-links";
import { NirnsideMark } from "@/components/nirnside-mark";
import { PARTY_NAV, navItemActive, navItemVisible } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { toAspectHref } from "@/lib/aspect/links";
import type { OfficialRoleId } from "@/lib/roles/types";

/** The first page is the company: everyone, each under their class. Every other page keeps its own name. */
const RELABEL: Record<string, string> = { home: "Home" };

export interface AspectFrame {
  members: PartyMember[];
  /** characterId → which of Nirnside's own roles the player gave them first (lib/db/roles.ts). */
  roles: Record<string, OfficialRoleId>;
  /** The drifting effects, as the player set them (Settings, `aspectAmbient`). */
  ambient: boolean;
}
const FrameContext = createContext<AspectFrame>({ members: [], roles: {}, ambient: true });
/** The roster, each character's role and the effects' setting, for a character's page. Read once by the Aspect layout. */
export function useAspectFrame(): AspectFrame {
  return useContext(FrameContext);
}

/**
 * Aspect's frame (aspect.css says what the look is): a strip across the
 * top with the readouts, every section in one row under it, and the page
 * on the night below. The frame is quiet on purpose; what is loud is a
 * character's own page (character-bar.tsx).
 */
export function AspectShell({
  account,
  members,
  roles,
  ambient,
  disabled,
  reset,
  children,
}: {
  account: PartyAccount | null;
  members: PartyMember[];
  roles: Record<string, OfficialRoleId>;
  ambient: boolean;
  disabled: string[];
  reset: { at: number; hourUtc: number } | null;
  children: ReactNode;
}) {
  useCrosshair();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const asParty = pathname.replace(/^\/aspect/, "/party");

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);
  useLookLinks(toAspectHref);
  useRememberLook("aspect");

  const groups = useMemo(
    () =>
      PARTY_NAV.map((g) => ({ label: g.label, items: g.items.filter((i) => navItemVisible(i, off)) })).filter((g) => g.items.length > 0),
    [off],
  );
  const pages = useMemo<PartyLink[]>(
    () => groups.flatMap((g) => g.items).map((i) => ({ id: i.id, label: RELABEL[i.id] ?? i.label, href: toAspectHref(i.href), blurb: "Open" })),
    [groups],
  );
  const frame = useMemo<AspectFrame>(() => ({ members, roles, ambient }), [members, roles, ambient]);

  return (
    <div className="aspect-root">
      <div className="aspect-night" aria-hidden />
      <header className="aspect-head">
        <div className="aspect-top">
          <Link href="/aspect" className="aspect-brand" title="Home: everyone, each under their class">
            <NirnsideMark small className="h-[26px] w-[26px] shrink-0" />
            NIRNSIDE
          </Link>
          <div className="aspect-readouts">
            {reset ? (
              <span title={`Dailies reset every day at ${String(reset.hourUtc).padStart(2, "0")}:00 UTC`}>
                Reset in
                <b>
                  <Countdown to={reset.at} />
                </b>
              </span>
            ) : null}
            {account ? (
              <span className="hidden md:inline" title="Everything here is as of each character's last save">
                Last save
                <b>
                  <Ago at={account.lastSnapshot} />
                </b>
              </span>
            ) : (
              <span>Nothing read from the game yet</span>
            )}
            {account ? (
              <span className="hidden xl:inline">
                {account.displayName}
                {account.region ? ` · ${account.region}` : ""}
              </span>
            ) : null}
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <UpdateButton className="rounded-full" />
            <button type="button" className="aspect-key" onClick={openPalette} title="Search (Ctrl K)">
              <Search className="h-4 w-4" aria-hidden />
              <span className="hidden md:inline">Search</span>
            </button>
            <LookMenu current="aspect" summaryClassName="aspect-key cursor-pointer" panelClassName="aspect-drop p-1.5" itemClassName="rounded-[10px]" />
          </div>
        </div>
        <nav aria-label="Sections" className="aspect-nav">
          {groups.map((g, n) => (
            <Fragment key={g.label}>
              {n > 0 ? <i aria-hidden /> : null}
              {g.items.map((i) => (
                <Link key={i.id} href={toAspectHref(i.href)} aria-current={navItemActive(i, asParty) ? "page" : undefined}>
                  {RELABEL[i.id] ?? i.label}
                </Link>
              ))}
            </Fragment>
          ))}
        </nav>
      </header>

      <FrameContext.Provider value={frame}>
        <main className="aspect-main">
          <div className="aspect-page" data-arrive>
            {children}
          </div>
        </main>
      </FrameContext.Provider>

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toAspectHref} />
    </div>
  );
}
