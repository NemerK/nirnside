"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Backpack,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Diamond,
  Handshake,
  Layers,
  LayoutGrid,
  House,
  Library,
  ListChecks,
  Search,
  Settings,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { UpdateButton } from "@/components/app-update";
import { AreaScene } from "@/components/art/area-scene";
import { Countdown } from "@/components/countdown";
import { useCrosshair } from "@/components/crosshair";
import { Ago, useNow } from "@/components/live-time";
import { LookMenu, useLookLinks, useRememberLook, useSearchKeys } from "@/components/look-links";
import { NirnsideMark } from "@/components/nirnside-mark";
import { PARTY_NAV, navItemVisible, type PartyIcon } from "@/components/party/areas";
import { CommandPalette } from "@/components/party/command-palette";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { toAetherHref } from "@/lib/aether/links";
import type { AetherMode } from "@/lib/aether/mode";
import { widgetArrival, windowOpening } from "@/lib/aether/motion";
import { AetherModeSwitch } from "./mode-switch";

export const AETHER_ICONS: Record<PartyIcon, LucideIcon> = {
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
  list: ListChecks,
  swords: Swords,
  settings: Settings,
};
const RELABEL: Record<string, string> = { home: "Desktop" };

const MembersContext = createContext<PartyMember[]>([]);
/** The roster, for a character page's toolbar. Read once by the Aether layout. */
export function useAetherMembers(): PartyMember[] {
  return useContext(MembersContext);
}

/** Party's navigation, at Aether's addresses: the apps in the dock. */
export function aetherApps(off: Set<string>) {
  return PARTY_NAV.map((g) => ({
    label: g.label,
    items: g.items
      .filter((i) => navItemVisible(i, off))
      .map((i) => ({ ...i, label: RELABEL[i.id] ?? i.label, href: toAetherHref(i.href), match: i.match.map(toAetherHref) })),
  })).filter((g) => g.items.length > 0);
}

function active(match: string[], pathname: string): boolean {
  return match.some((m) => (m === "/aether" ? pathname === "/aether" : m.endsWith("/") ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`)));
}

/** An app's icon: a rounded tile in the app's own tint (aether.css), with its sign on it. */
export function AppTile({ id, icon }: { id: string; icon: PartyIcon }) {
  const Icon = AETHER_ICONS[icon];
  return (
    <span className={`aether-tile aether-app-${id}`} aria-hidden>
      <Icon strokeWidth={2.2} />
    </span>
  );
}

/** The time on this computer, in the bar, as a desktop has it. */
function BarClock() {
  const now = useNow();
  const at = new Date(now * 1000);
  const day = at.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const time = at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return (
    <span className="aether-bar-item hidden lg:inline-flex" suppressHydrationWarning title="The time on this computer">
      <span suppressHydrationWarning>{day}</span>
      <b suppressHydrationWarning>{time}</b>
    </span>
  );
}

/**
 * Aether's frame: a desktop. The menu bar says which app is open and what
 * time it is in the game; the dock holds every part of Nirnside as an app;
 * the first page is the desktop's widgets and every other page is a window
 * that opens out of its app's icon.
 */
export function AetherShell({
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
  mode: AetherMode;
  children: ReactNode;
}) {
  useCrosshair();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const groups = useMemo(() => aetherApps(off), [off]);

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);
  useLookLinks(toAetherHref);
  useRememberLook("aether");

  const pages = useMemo<PartyLink[]>(() => groups.flatMap((g) => g.items.map((i) => ({ id: i.id, label: i.label, href: i.href, blurb: g.label }))), [groups]);
  const here = groups.flatMap((g) => g.items).find((i) => active(i.match, pathname)) ?? null;
  const home = pathname === "/aether";

  // A window opens out of its app's icon; the desktop's widgets arrive a beat apart. Not on the first page: that is simply there.
  const frame = useRef<HTMLElement>(null);
  const before = useRef<string | null | undefined>(undefined);
  const app = here?.id ?? null;
  useLayoutEffect(() => {
    const was = before.current;
    before.current = app;
    if (was === undefined || was === app) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (home) {
      document.querySelectorAll<HTMLElement>(".aether-widget").forEach((el, i) => {
        const { keyframes, options } = widgetArrival(i);
        el.animate(keyframes, options);
      });
      return;
    }
    const el = frame.current;
    if (!el) return;
    const icon = document.querySelector('nav[aria-label="Dock"] a[aria-current="page"] .aether-tile')?.getBoundingClientRect() ?? null;
    const { keyframes, options } = windowOpening(el.getBoundingClientRect(), icon);
    el.animate(keyframes, options);
  }, [app, home]);

  return (
    <div className="min-h-dvh">
      <div className="aether-wallpaper" aria-hidden />

      <header className="aether-bar aether-glass">
        <Link href="/aether" className="flex items-center gap-2" title="The desktop: everything at a glance">
          <NirnsideMark small className="h-[22px] w-[22px] shrink-0" />
          <span className="aether-bar-app">{here && !home ? here.label : "Nirnside"}</span>
        </Link>
        {account ? (
          <span className="hidden text-fg-subtle md:inline">
            {account.displayName}
            {account.region ? ` · ${account.region}` : ""}
            {account.esoPlus ? " · ESO Plus" : ""}
          </span>
        ) : null}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-1 gap-y-1">
          {reset ? (
            <span className="aether-bar-item" title={`Dailies reset every day at ${String(reset.hourUtc).padStart(2, "0")}:00 UTC`}>
              Reset in
              <b>
                <Countdown to={reset.at} />
              </b>
            </span>
          ) : null}
          {account ? (
            <span className="aether-bar-item hidden sm:inline-flex" title="Everything here is as of each character's last save">
              Saved
              <b>
                <Ago at={account.lastSnapshot} />
              </b>
            </span>
          ) : null}
          <UpdateButton className="rounded-full" />
          <button type="button" className="aether-bar-item" onClick={openPalette} title="Search (Ctrl K)" aria-label="Search">
            <Search className="h-4 w-4" aria-hidden />
          </button>
          <AetherModeSwitch initial={mode} />
          <LookMenu
            current="aether"
            summaryClassName="aether-bar-item cursor-pointer"
            panelClassName="rounded-[16px] border border-border bg-bg-elev p-1.5 shadow-[var(--shadow-pop)]"
            itemClassName="rounded-[10px]"
          />
          <BarClock />
        </div>
      </header>

      <MembersContext.Provider value={members}>
        {home ? (
          <main className="aether-desktop">{children}</main>
        ) : (
          <main className="aether-stage">
            <section ref={frame} className="aether-window" aria-label={here?.label ?? "Nirnside"}>
              <div className="aether-window-bar">
                <Link href="/aether" className="aether-window-key" title="Back to the desktop">
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
                  Desktop
                </Link>
                <p className="aether-window-title">
                  {here ? <AppTile id={here.id} icon={here.icon} /> : null}
                  {here?.label ?? "Nirnside"}
                </p>
                <span />
              </div>
              <div className="aether-window-body area-art-host">
                <AreaScene />
                {/* Between apps the window itself moves (above); inside one app the page's parts arrive as in every look. */}
                <div data-arrive data-arrive-own="Dock">
                  {children}
                </div>
              </div>
            </section>
          </main>
        )}
      </MembersContext.Provider>

      <div className="aether-dock-wrap">
        <nav aria-label="Dock" className="aether-dock aether-glass">
          {groups.map((g, gi) => (
            <div key={g.label} className="flex items-end">
              {gi > 0 ? <span className="aether-dock-gap" aria-hidden /> : null}
              <ul>
                {g.items.map((i) => (
                  <li key={i.id}>
                    <Link href={i.href} aria-current={active(i.match, pathname) ? "page" : undefined} className="aether-app">
                      <AppTile id={i.id} icon={i.icon} />
                      <span className="aether-app-name">{i.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toAetherHref} />
    </div>
  );
}
