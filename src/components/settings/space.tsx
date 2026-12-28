"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CalendarCheck, ChevronLeft, Gamepad2, HeartPulse, Info, Palette, PanelLeft, Search, UserRound, Zap, type LucideIcon } from "lucide-react";
import { LOOKS, type LookId } from "@/lib/looks";
import { DEFAULT_TRACKED } from "@/lib/party/daily-tracking";
import { SETTING_CATEGORIES, categoryDirection, findSettings, neighbourCategory, type SettingCategoryId, type SettingEntry } from "@/lib/settings/catalog";
import { playSettingsSound, setSettingsSounds, type SettingsSound } from "@/lib/settings/sound";
import type { Preferences } from "@/lib/prefs/list";
import { notifyPermission } from "@/components/raids/notifier";
import { SettingsContext, type SettingsContextValue } from "./parts";
import { AboutPane, DailiesPane, DataPane, GamePane, LookPane, NotificationsPane, ProfilePane, SectionsPane, SkillsPane } from "./panes";
import type { SettingsData } from "./data";

/**
 * Settings: the whole window (owner, 28 December 2026: it should feel like
 * an operating system's settings, with its animations, and "maybe even a
 * tiny sound"). The categories stand down the side with a highlight that
 * glides between them; the page of the chosen one comes from the side it
 * was reached from; every adjustable thing has its own row, and an example
 * beside it where there is something to show.
 *
 * It wears the look it was opened in (`settings.css` uses only the look's
 * tokens). It is drawn where the page stands, inside the look's frame, and
 * covers the window from there: the frame is not shown meanwhile, and
 * nothing around this page may pin it (`.set-anchor` in settings.css). It
 * is not put on the body by a portal, as a window opened later is: a node
 * added to the body while the rest of the page was still being taken over
 * from the server made React give the page up and draw it again. The
 * category is kept in the address (`?s=`) in place, so a link can open
 * Settings at one thing and Back leaves Settings in one step.
 *
 * Keys, as a console's settings take them: up and down move through the
 * categories, right or Enter goes into the page, left comes back to the
 * list, "/" searches, Escape leaves.
 */
const ICONS: Record<SettingCategoryId, LucideIcon> = {
  look: Palette,
  skills: Zap,
  sections: PanelLeft,
  dailies: CalendarCheck,
  profile: UserRound,
  notifications: Bell,
  game: Gamepad2,
  data: HeartPulse,
  about: Info,
};

const LOOK_ROOTS = ["party", "orrery", "lorebook", "inkwash"] as const;
const noop = () => () => {};

/** How long the space takes to go, before the window moves on (`set-close` in settings.css). */
const LEAVE_MS = 150;

function typingIn(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

export function SettingsSpace({ data, initial }: { data: SettingsData; initial: SettingCategoryId }) {
  const router = useRouter();
  const pathname = usePathname() ?? "/setup";
  const first = pathname.split("/")[1];
  const look: LookId = (LOOK_ROOTS as readonly string[]).includes(first) ? (first as LookId) : "atlas";
  const home = look === "atlas" ? "/" : `/${look}`;
  const setupHref = look === "atlas" ? "/setup" : `/${look}/setup`;

  const permission = useSyncExternalStore(noop, notifyPermission, () => "unsupported" as const);

  const [category, setCategory] = useState<SettingCategoryId>(initial);
  const [direction, setDirection] = useState<1 | -1 | 0>(0);
  const [found, setFound] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const [glide, setGlide] = useState<{ y: number; h: number; fresh: boolean } | null>(null);

  // What the player has chosen, kept here so the rail and the examples follow a change at once.
  const [prefs, setPrefs] = useState<Preferences>(data.prefs);
  const [hidden, setHidden] = useState<string[]>(data.disabledModules);
  const [tracked, setTracked] = useState<string[] | null>(data.tracking.account);

  const root = useRef<HTMLDivElement | null>(null);
  const pane = useRef<HTMLDivElement | null>(null);
  const rail = useRef<HTMLDivElement | null>(null);
  const searchBox = useRef<HTMLInputElement | null>(null);
  const foundTimer = useRef<number | null>(null);

  const play = useCallback((sound: SettingsSound, force?: boolean) => playSettingsSound(sound, force), []);

  useEffect(() => {
    setSettingsSounds(prefs.sounds);
  }, [prefs.sounds]);

  // Arriving: Settings says it has opened. Nothing is focused, so no ring is drawn for someone using the mouse;
  // the arrow keys move through the list all the same (see the keys below).
  useEffect(() => {
    playSettingsSound("open");
    return () => {
      if (foundTimer.current) window.clearTimeout(foundTimer.current);
    };
  }, []);

  // The highlight stands where the chosen category is, and glides there when it changes.
  useLayoutEffect(() => {
    const place = (fresh: boolean) => {
      const tab = rail.current?.querySelector(`[data-category="${category}"]`) as HTMLElement | null;
      if (tab) setGlide({ y: tab.offsetTop, h: tab.offsetHeight, fresh });
    };
    place(glide == null);
    const again = () => place(true);
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- placed again only when the category or the window changes
  }, [category]);

  const light = useCallback((entry: string) => {
    // After the page has been drawn: bring the row into view and light it for a moment.
    window.requestAnimationFrame(() => {
      const row = document.getElementById(entry);
      const box = pane.current;
      if (!row || !box) return;
      // Only the page scrolls, never the space: the row is brought to the middle of the page's own box.
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - Math.max(12, (box.clientHeight - row.offsetHeight) / 2);
      box.scrollTo({ top: Math.max(0, top), behavior: still ? "auto" : "smooth" });
      setFound(entry);
      if (foundTimer.current) window.clearTimeout(foundTimer.current);
      foundTimer.current = window.setTimeout(() => setFound(null), 2200);
    });
  }, []);

  const go = useCallback(
    (next: SettingCategoryId, entry?: string) => {
      setDirection(categoryDirection(category, next));
      setCategory(next);
      // Kept in the address in place: Settings stays one step of the window's history.
      window.history.replaceState(null, "", `${setupHref}?s=${next}${entry ? `#${entry}` : ""}`);
      if (next !== category) pane.current?.scrollTo({ top: 0 });
      if (entry) light(entry);
    },
    [category, setupHref, light],
  );

  // A link that names one thing (…?s=skills#planTicks) opens on it.
  useEffect(() => {
    const entry = window.location.hash.slice(1);
    if (entry) light(entry);
  }, [light]);

  const leave = useCallback(() => {
    if (leaving) return;
    playSettingsSound("back");
    setLeaving(true);
    window.setTimeout(() => {
      // Back to where Settings was opened from, where this window knows it; else the look's first page.
      const nav = (window as unknown as { navigation?: { canGoBack?: boolean } }).navigation;
      if (nav?.canGoBack) router.back();
      else router.push(home);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : LEAVE_MS);
  }, [leaving, router, home]);

  // What a page adds to the search: each section by its name, each daily by its.
  const more = useMemo<SettingEntry[]>(
    () => [
      ...data.modules.map((m) => ({ id: "modules", category: "sections" as const, label: m.label, words: m.description })),
      ...data.trackables.map((t) => ({ id: "tracking", category: "dailies" as const, label: t.label, words: t.group })),
    ],
    [data.modules, data.trackables],
  );
  const results = useMemo(() => findSettings(query, more).slice(0, 8), [query, more]);
  const picked = Math.min(at, Math.max(0, results.length - 1));

  const open = useCallback(
    (entry: SettingEntry) => {
      playSettingsSound("choose");
      setQuery("");
      go(entry.category, entry.id);
      (rail.current?.querySelector(`[data-category="${entry.category}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
    },
    [go],
  );

  // The keys. Taken before the frame behind hears them: its own "/" would open a search nobody can see.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (leaving || e.defaultPrevented) return;
      // A window opened from Settings (the roles) has the keys while it is open.
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const typing = typingIn(e.target);
      const active = document.activeElement as HTMLElement | null;
      if (((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        e.preventDefault();
        e.stopPropagation();
        searchBox.current?.focus();
        searchBox.current?.select();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (query) setQuery("");
        else if (active === searchBox.current) (rail.current?.querySelector('[aria-selected="true"]') as HTMLElement | null)?.focus();
        else leave();
        return;
      }
      if (typing) return;
      const onRail = !!active && rail.current?.contains(active);
      const nowhere = !active || active === document.body || active === root.current;
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && (onRail || nowhere)) {
        e.preventDefault();
        const next = neighbourCategory(category, e.key === "ArrowDown" ? 1 : -1);
        if (next !== category) {
          playSettingsSound("move");
          go(next);
        }
        (rail.current?.querySelector(`[data-category="${next}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
        return;
      }
      if ((e.key === "Home" || e.key === "End") && onRail) {
        e.preventDefault();
        const next = SETTING_CATEGORIES[e.key === "Home" ? 0 : SETTING_CATEGORIES.length - 1].id;
        if (next !== category) playSettingsSound("move");
        go(next);
        (rail.current?.querySelector(`[data-category="${next}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
        return;
      }
      if ((e.key === "ArrowRight" || e.key === "Enter") && onRail) {
        const into = pane.current?.querySelector<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), [tabindex="0"]');
        if (into) {
          e.preventDefault();
          playSettingsSound("choose");
          into.focus();
        }
        return;
      }
      if (e.key === "ArrowLeft" && !!active && pane.current?.contains(active) && !active.closest('[role="radiogroup"]')) {
        e.preventDefault();
        playSettingsSound("move");
        (rail.current?.querySelector('[aria-selected="true"]') as HTMLElement | null)?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [leaving, query, category, go, leave]);

  const context = useMemo<SettingsContextValue>(() => ({ look, setupHref, play, go, found }), [look, setupHref, play, go, found]);

  const trackedNow = tracked ?? DEFAULT_TRACKED;
  const problems = data.health.filter((c) => c.status === "problem").length;
  const connected = !!(data.status.snapshotFound && data.status.dataSource?.ok && data.status.dataSource.kind !== "sample");
  const says: Partial<Record<SettingCategoryId, { text: string; tone?: "ok" | "warn" }>> = {
    look: { text: LOOKS.find((l) => l.id === look)?.label ?? "" },
    sections: hidden.length ? { text: `${hidden.length} hidden` } : undefined,
    dailies: { text: `${trackedNow.length} tracked` },
    profile: data.roles.length ? { text: `${data.roles.length} ${data.roles.length === 1 ? "role" : "roles"}` } : undefined,
    notifications: permission === "granted" ? { text: "On", tone: "ok" } : permission === "denied" ? { text: "Blocked", tone: "warn" } : { text: "Off" },
    game: connected ? { text: "Connected", tone: "ok" } : data.status.dataSource?.kind === "sample" ? { text: "Sample data" } : { text: "Not found", tone: "warn" },
    data: problems ? { text: `${problems} to fix`, tone: "warn" } : data.health.length ? { text: "All consistent", tone: "ok" } : undefined,
    about: data.status.update.sha ? { text: data.status.update.sha.slice(0, 7) } : undefined,
  };
  const current = SETTING_CATEGORIES.find((c) => c.id === category) ?? SETTING_CATEGORIES[0];

  return (
    <SettingsContext.Provider value={context}>
      <div ref={root} className="set set-anchor" data-look={look} data-leaving={leaving ? "" : undefined} role="region" aria-label="Settings">
        <div className="set-sky" aria-hidden>
          <svg viewBox="-320 -320 640 640">
            <circle r="300" />
            <circle r="215" />
            <circle r="130" />
            <g className="set-sky-turn">
              <circle className="set-sky-dot" cx="215" r="9" />
              <circle className="set-sky-dot" cx="-215" r="4" />
            </g>
            <g className="set-sky-turn" style={{ "--t": "100s", animationDirection: "reverse" } as CSSProperties}>
              <circle className="set-sky-dot" cx="130" r="6" />
            </g>
            <circle className="set-sky-dot" r="12" />
          </svg>
        </div>

        <header className="set-top">
          <button type="button" className="set-leave" onClick={leave} title="Back to Nirnside (Esc)">
            <ChevronLeft className="h-4 w-4" aria-hidden />
            Back
          </button>
          <h1 className="set-title">Settings</h1>
          {data.account.name ? <span className="set-who">{data.account.name}</span> : null}
          <div className="set-top-end">
            <div className="set-search" role="search">
              <Search aria-hidden />
              <input
                ref={searchBox}
                type="search"
                role="combobox"
                aria-autocomplete="list"
                value={query}
                placeholder="Find a setting"
                aria-label="Find a setting"
                aria-expanded={query.trim().length > 0}
                aria-controls="set-found"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setAt(0);
                }}
                onKeyDown={(e) => {
                  if (!results.length) return;
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    e.stopPropagation();
                    playSettingsSound("move");
                    setAt((picked + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    open(results[picked]);
                  }
                }}
              />
              {query ? null : <kbd aria-hidden>/</kbd>}
              {query.trim() ? (
                <ul id="set-found" className="set-found" role="listbox" aria-label="Settings found">
                  {results.length ? (
                    results.map((r, i) => (
                      <li key={`${r.category}-${r.id}-${r.label}`} role="option" aria-selected={i === picked}>
                        <button type="button" data-at={i === picked ? "" : undefined} onMouseEnter={() => setAt(i)} onClick={() => open(r)}>
                          <span>{r.label}</span>
                          <small>{SETTING_CATEGORIES.find((c) => c.id === r.category)?.label}</small>
                        </button>
                      </li>
                    ))
                  ) : (
                    <li className="set-found-none">Nothing by that name. Try another word.</li>
                  )}
                </ul>
              ) : null}
            </div>
          </div>
        </header>

        <nav ref={rail} className="set-rail" role="tablist" aria-label="Settings" aria-orientation="vertical">
          {glide ? <span className="set-glide" data-fresh={glide.fresh ? "" : undefined} style={{ "--y": `${glide.y}px`, "--h": `${glide.h}px` } as CSSProperties} aria-hidden /> : null}
          {SETTING_CATEGORIES.map((c, i) => {
            const Icon = ICONS[c.id];
            const selected = c.id === category;
            const status = says[c.id];
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                id={`set-tab-${c.id}`}
                aria-selected={selected}
                aria-controls="set-page"
                tabIndex={selected ? 0 : -1}
                data-category={c.id}
                className="set-cat"
                style={{ "--i": i } as CSSProperties}
                title={c.blurb}
                onClick={() => {
                  if (!selected) playSettingsSound("move");
                  go(c.id);
                }}
              >
                <Icon aria-hidden />
                <span className="min-w-0 truncate">{c.label}</span>
                {status?.text ? <small data-tone={status.tone}>{status.text}</small> : null}
              </button>
            );
          })}
          <p className="set-rail-foot">
            <kbd>↑</kbd> <kbd>↓</kbd> to move, <kbd>→</kbd> to go in, <kbd>Esc</kbd> to leave. Everything here stays on this computer.
          </p>
        </nav>

        <main ref={pane} className="set-pane">
          {/* Keyed by the category, so each page arrives; from below when reached going down the list, from above going up. */}
          <div key={category} id="set-page" className="set-page" data-dir={direction} role="tabpanel" aria-labelledby={`set-tab-${category}`}>
            <header className="set-head">
              <h2>{current.label}</h2>
              <p>{current.blurb}</p>
            </header>
            {category === "look" ? <LookPane data={data} prefs={prefs} setPrefs={setPrefs} /> : null}
            {category === "skills" ? <SkillsPane prefs={prefs} setPrefs={setPrefs} /> : null}
            {category === "sections" ? <SectionsPane modules={data.modules} hidden={hidden} setHidden={setHidden} /> : null}
            {category === "dailies" ? <DailiesPane data={data} tracked={tracked} setTracked={setTracked} /> : null}
            {category === "profile" ? <ProfilePane roles={data.roles} /> : null}
            {category === "notifications" ? <NotificationsPane /> : null}
            {category === "game" ? <GamePane data={data} /> : null}
            {category === "data" ? <DataPane data={data} /> : null}
            {category === "about" ? <AboutPane data={data} prefs={prefs} setPrefs={setPrefs} /> : null}
          </div>
        </main>
      </div>
    </SettingsContext.Provider>
  );
}
