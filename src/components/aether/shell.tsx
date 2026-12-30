"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import {
  Backpack,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Handshake,
  Layers,
  LayoutGrid,
  House,
  Library,
  ListChecks,
  Search,
  Settings,
  SquareStack,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
  Images,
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
import { lookHref } from "@/lib/looks";
import type { AetherMode } from "@/lib/aether/mode";
import { ancestors, isSettings, neighbours, placeOf, type SpaceRoot } from "@/lib/aether/places";
import { aether, type Card } from "./engine";
import { AetherFan } from "./fan";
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
  image: Images,
  list: ListChecks,
  swords: Swords,
  settings: Settings,
};

const MembersContext = createContext<PartyMember[]>([]);
/** The roster, for a character's card. Read once by the Aether layout. */
export function useAetherMembers(): PartyMember[] {
  return useContext(MembersContext);
}

/** Party's navigation, at the look's own addresses: the parts of Nirnside, in the order they stand side by side. */
export function aetherParts(off: Set<string>, look: SpaceRoot = "aether") {
  const toHref = lookHref(`/${look}`);
  return PARTY_NAV.flatMap((g) => g.items)
    .filter((i) => i.id !== "home" && navItemVisible(i, off))
    .map((i) => ({ id: i.id, label: i.label, icon: i.icon, href: toHref(i.href), key: placeOf(toHref(i.href)).key }));
}

/** A part's sign: a rounded chip in the part's own colour (aether.css). */
export function PartChip({ id, icon }: { id: string; icon: PartyIcon }) {
  const Icon = AETHER_ICONS[icon];
  return (
    <span className={`aether-chip aether-app-${id}`} aria-hidden>
      <Icon strokeWidth={2.2} />
    </span>
  );
}

/** The time on this computer. */
function Clock() {
  const now = useNow();
  const at = new Date(now * 1000);
  return (
    <span className="aether-status-item hidden lg:inline-flex" suppressHydrationWarning title="The time on this computer">
      <b suppressHydrationWarning>{at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</b>
    </span>
  );
}

const NO_CARDS: Card[] = [];
function typing(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}
/** Something lies over the page (a window, a side panel, an open menu, Settings): keys are its own. */
function covered(): boolean {
  return !!document.querySelector('[role="dialog"], dialog[open], [aria-modal="true"], [data-leaving], .set-anchor, .aether-status details[open]');
}

/**
 * Aether's frame. There is no menu and no dock: there is a **map** of every
 * part of Nirnside, always there underneath, and whatever is open is a
 * **card** over it. Opening dives into the map; going back comes out of
 * it; a neighbour glides in from its side; and the cards opened lately fan
 * out to choose from. The moving is the engine's (engine.ts); this draws
 * the stage and listens for what the player asks.
 *
 * Two looks are this frame (lib/aether/places.ts `SPACE_ROOTS`): Aether,
 * and Prism, which gives `look` and `lights`. With neither given it is
 * Aether, exactly as it was.
 */
export function AetherShell({
  account,
  members,
  disabled,
  reset,
  mode,
  map,
  look = "aether",
  lights,
  children,
}: {
  /** Which of the looks that are this space the window is in. */
  look?: SpaceRoot;
  /** characterId → that character's own light, for the field behind their card and their card's face (Prism: their class's). */
  lights?: Record<string, { a: string; b: string }>;
  account: PartyAccount | null;
  members: PartyMember[];
  disabled: string[];
  reset: { at: number; hourUtc: number } | null;
  /** Light, dark or the computer's own; null for a look that is dark only (Prism), which shows no switch. */
  mode: AetherMode | null;
  /** The map, drawn by the server (map.tsx). It stays mounted under every card. */
  map: ReactNode;
  children: ReactNode;
}) {
  useCrosshair();
  const pathname = usePathname();
  const router = useRouter();
  const [palette, setPalette] = useState(false);
  const [fan, setFan] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);
  const MAP = `/${look}`;
  const toHref = useMemo(() => lookHref(`/${look}`), [look]);
  const parts = useMemo(() => aetherParts(off, look), [off, look]);
  const here = useMemo(() => placeOf(pathname), [pathname]);
  const part = parts.find((p) => p.key === here.root) ?? null;

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);
  useLookLinks(toHref);
  useRememberLook(look);

  const pages = useMemo<PartyLink[]>(() => parts.map((p) => ({ id: p.id, label: p.label, href: p.href, blurb: "Open" })), [parts]);
  const cards = useSyncExternalStore(aether.subscribe, aether.list, () => NO_CARDS);

  // What only the frame knows about a place: its name, its colour, its neighbours.
  const nameOf = useCallback(
    (key: string): string | null => {
      if (key === MAP) return "Map";
      const p = parts.find((x) => x.key === key);
      if (p) return p.label;
      const who = whoOf(key);
      if (who) return members.find((m) => encodeURIComponent(m.id) === who || m.id === who)?.name ?? null;
      return null;
    },
    [parts, members, MAP],
  );
  const lightOf = useCallback(
    (key: string) => {
      const who = lights ? whoOf(key) : null;
      return who ? (lights?.[who] ?? lights?.[decodeURIComponent(who)] ?? null) : null;
    },
    [lights],
  );
  const tintOf = useCallback((key: string) => parts.find((p) => p.key === placeOf(key).root)?.id ?? "home", [parts]);
  const orderOf = useCallback(
    (parent: string | null): string[] => {
      if (parent === MAP) return parts.map((p) => p.key).filter((k) => !isSettings(k));
      if (parent === `${MAP}/characters`) return members.map((m) => `${MAP}/c/${encodeURIComponent(m.id)}`);
      return [];
    },
    [parts, members, MAP],
  );

  const root = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const flights = useRef<HTMLDivElement>(null);
  const arriving = useRef<HTMLDivElement>(null);
  const names = useRef({ nameOf, tintOf, orderOf, lightOf });
  useLayoutEffect(() => {
    names.current = { nameOf, tintOf, orderOf, lightOf };
  });

  // The stage, once. The first page is simply there.
  const first = useRef(pathname);
  useLayoutEffect(() => {
    if (!root.current || !mapRef.current || !sheet.current || !flights.current) return;
    return aether.attach(
      {
        root: root.current,
        map: mapRef.current,
        sheet: sheet.current,
        flights: flights.current,
        toHref,
        order: (p) => names.current.orderOf(p),
        name: (k) => names.current.nameOf(k),
        tint: (k) => names.current.tintOf(k),
        light: (k) => names.current.lightOf(k),
      },
      first.current,
    );
  }, [toHref]);

  // A page has been drawn: land the flight that waited for it (or let it arrive by itself).
  const before = useRef(pathname);
  useLayoutEffect(() => {
    if (before.current === pathname) return;
    before.current = pathname;
    const moved = aether.arrived(pathname);
    // The app's own page arrival stands back when the card itself moved (components/motion.tsx).
    if (moved) arriving.current?.setAttribute("data-arrive-hold", "");
    else arriving.current?.removeAttribute("data-arrive-hold");
  }, [pathname]);

  /** Go somewhere by a key or a button: the same flight a click gets. */
  const go = useCallback(
    (href: string, source: Element | null = null, rise = false) => {
      aether.begin(href, source, rise);
      router.push(href);
    },
    [router],
  );
  const openFan = useCallback(() => {
    aether.stillNow();
    setFan(true);
  }, []);

  // A click on any link to another place takes off at once; the page is asked for by the link itself.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || typeof a.href !== "string" || a.dataset?.look || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      if (a.closest("[data-no-flight]")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const to = toHref(url.pathname);
      if (!to.startsWith(MAP)) return;
      aether.begin(to, a);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [toHref, MAP]);

  // The keys: Escape comes back out one level, M is the map, ` fans the cards, Ctrl with an arrow glides to a neighbour.
  const side = useMemo(() => neighbours(here.key, orderOf(here.parent)), [here, orderOf]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.altKey || typing(e.target)) return;
      if (fan) {
        if (e.key === "Escape" || e.code === "Backquote") {
          e.preventDefault();
          setFan(false);
        }
        return;
      }
      if (palette || covered()) return;
      if (e.ctrlKey) {
        const to = e.key === "ArrowLeft" ? side.left : e.key === "ArrowRight" ? side.right : null;
        if (to && here.depth === 1) {
          e.preventDefault();
          go(to);
        }
        return;
      }
      if (e.code === "Backquote") {
        e.preventDefault();
        openFan();
      } else if (e.key === "Escape" && here.parent) {
        e.preventDefault();
        go(here.parent);
      } else if ((e.key === "m" || e.key === "M") && here.depth > 0) {
        e.preventDefault();
        go(MAP);
      } else if (here.depth === 0 && e.key.startsWith("Arrow")) {
        if (stepOnMap(mapRef.current, e.key)) e.preventDefault();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fan, palette, here, side, go, openFan, MAP]);

  // On the map a tile leans towards the pointer and the light on it follows.
  useEffect(() => {
    const host = mapRef.current;
    if (!host || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last: HTMLElement | null = null;
    let frame = 0;
    const letGo = () => {
      last?.style.removeProperty("--lean-x");
      last?.style.removeProperty("--lean-y");
      last = null;
    };
    function onMove(e: PointerEvent) {
      if (e.pointerType === "touch") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const tile = (e.target as Element | null)?.closest?.<HTMLElement>(".aether-tile") ?? null;
        if (tile !== last) letGo();
        if (!tile) return;
        last = tile;
        const r = tile.getBoundingClientRect();
        tile.style.setProperty("--lean-x", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        tile.style.setProperty("--lean-y", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
    }
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", letGo);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", letGo);
    };
  }, []);

  // The field keeps the last place's light under this one's, so the new one can fade in over it.
  // A place with a light of its own (a character's class, in Prism) lights the field with it; any other takes its part's colour.
  const own = lightOf(here.key);
  const tint = own ? `${part?.id ?? "home"} ${own.a} ${own.b}` : (part?.id ?? "home");
  const [fields, setFields] = useState<string[]>([tint]);
  if (fields[fields.length - 1] !== tint) setFields([fields[fields.length - 1], tint]);

  const above = ancestors(here);
  const view = here.depth === 0 ? "map" : "card";
  const leftPart = here.depth === 1 && side.left ? parts.find((p) => p.key === side.left) : null;
  const rightPart = here.depth === 1 && side.right ? parts.find((p) => p.key === side.right) : null;

  return (
    <div ref={root} className="aether-root" data-view={view} data-fan={fan ? "" : undefined}>
      {/* The light of the place before, and over it the light of this one, fading in (aether.css). */}
      {fields.map((field, i) => {
        const [id, a, b] = field.split(" ");
        return <div key={field} className={`aether-field aether-app-${id}`} style={a && b ? ({ "--tint-a": a, "--tint-b": b } as CSSProperties) : undefined} data-over={i > 0 ? "" : undefined} aria-hidden />;
      })}

      <header className="aether-status">
        <button type="button" className="aether-status-item" onClick={() => (here.depth > 0 ? go(MAP) : undefined)} title="The map: every part of Nirnside at once (M)" aria-label="The map" aria-pressed={here.depth === 0}>
          <NirnsideMark small className="h-[20px] w-[20px] shrink-0" />
          <b className="aether-title">Nirnside</b>
        </button>
        <button type="button" className="aether-status-item" onClick={() => (fan ? setFan(false) : openFan())} title="The cards: what you opened lately ( ` )" aria-label={`Cards, ${cards.length} open`} aria-expanded={fan}>
          <SquareStack className="h-4 w-4" aria-hidden />
          {cards.length > 0 ? <b>{cards.length}</b> : null}
        </button>
        {account ? (
          <span className="hidden truncate text-[13px] text-fg-subtle md:inline">
            {account.displayName}
            {account.region ? ` · ${account.region}` : ""}
            {account.esoPlus ? " · ESO Plus" : ""}
          </span>
        ) : null}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-1 gap-y-1">
          {reset ? (
            <span className="aether-status-item" title={`Dailies reset every day at ${String(reset.hourUtc).padStart(2, "0")}:00 UTC`}>
              Reset in
              <b>
                <Countdown to={reset.at} />
              </b>
            </span>
          ) : null}
          {account ? (
            <span className="aether-status-item hidden sm:inline-flex" title="Everything here is as of each character's last save">
              Saved
              <b>
                <Ago at={account.lastSnapshot} />
              </b>
            </span>
          ) : null}
          <UpdateButton className="rounded-full" />
          <button type="button" className="aether-status-item" onClick={openPalette} title="Search (Ctrl K)" aria-label="Search">
            <Search className="h-4 w-4" aria-hidden />
          </button>
          {mode ? <AetherModeSwitch initial={mode} /> : null}
          <LookMenu
            current={look}
            summaryClassName="aether-status-item cursor-pointer"
            panelClassName="rounded-[16px] border border-border bg-bg-elev p-1.5 shadow-[var(--shadow-pop)]"
            itemClassName="rounded-[10px]"
          />
          <Clock />
        </div>
      </header>

      <MembersContext.Provider value={members}>
        {/* The map: always there, under every card. Hidden from keys and readers while a card is open. */}
        <div ref={mapRef} className="aether-map" inert={view !== "map" || fan} aria-hidden={view !== "map" || fan}>
          {map}
        </div>

        <div className="aether-deck" inert={view !== "card" || fan}>
          {/* The cards this one lies on: every place above it, to come back out to. */}
          <nav aria-label="The places above" className="aether-trail" data-depth={here.depth}>
            {above.map((key) => (
              <Link key={key} href={key} title={key === MAP ? "Back out to the map (M)" : `Back out to ${nameOf(key) ?? "the place above"} (Esc)`}>
                {key === MAP ? <LayoutGrid className="h-3.5 w-3.5" aria-hidden /> : null}
                {nameOf(key) ?? cards.find((c) => c.key === key)?.name ?? "Back"}
              </Link>
            ))}
            {part ? (
              <span className="aether-trail-here">
                <PartChip id={part.id} icon={part.icon} />
                {here.depth === 1 ? part.label : (nameOf(here.key) ?? cards.find((c) => c.key === here.key)?.name ?? part.label)}
              </span>
            ) : null}
          </nav>
          {leftPart ? (
            <Link href={leftPart.href} className={`aether-peek left aether-app-${leftPart.id}`} title={`${leftPart.label} (Ctrl ←)`}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
              <span>{leftPart.label}</span>
            </Link>
          ) : null}
          {rightPart ? (
            <Link href={rightPart.href} className={`aether-peek right aether-app-${rightPart.id}`} title={`${rightPart.label} (Ctrl →)`}>
              <ChevronRight className="h-4 w-4" aria-hidden />
              <span>{rightPart.label}</span>
            </Link>
          ) : null}
          <main ref={sheet} className="aether-sheet area-art-host" aria-label={part?.label ?? "Nirnside"}>
            <AreaScene />
            <div ref={arriving} data-arrive>
              {children}
            </div>
          </main>
        </div>
      </MembersContext.Provider>

      {/* Where the cards fly. Nothing here can be clicked, focused or read. */}
      <div ref={flights} className="aether-flights" aria-hidden inert />

      {fan ? (
        <AetherFan
          cards={cards}
          here={here.key}
          onClose={() => setFan(false)}
          onChoose={(key, el) => {
            setFan(false);
            if (key !== here.key) go(key, el, true);
          }}
        />
      ) : null}

      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={pages} characters={members} toHref={toHref} />
    </div>
  );
}

/** The character a place is, by the id in its address; null for any other place. */
function whoOf(key: string): string | null {
  return /^\/[^/]+\/c\/([^/]+)$/.exec(key)?.[1] ?? null;
}

/** On the map the arrows step from tile to tile, to the nearest one that way. */
function stepOnMap(map: HTMLElement | null, key: string): boolean {
  if (!map) return false;
  const tiles = [...map.querySelectorAll<HTMLElement>("a.aether-tile, .aether-tile a[data-step]")];
  if (tiles.length === 0) return false;
  const at = document.activeElement instanceof HTMLElement && map.contains(document.activeElement) ? document.activeElement : null;
  if (!at) {
    tiles[0].focus();
    return true;
  }
  const a = at.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  const dx = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
  const dy = key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const t of tiles) {
    if (t === at) continue;
    const r = t.getBoundingClientRect();
    const along = (r.left + r.width / 2 - ax) * dx + (r.top + r.height / 2 - ay) * dy;
    const across = Math.abs((r.left + r.width / 2 - ax) * dy) + Math.abs((r.top + r.height / 2 - ay) * dx);
    if (along <= 4) continue;
    const score = along + across * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  best?.focus();
  return true;
}
