"use client";

import { Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { MOTION, arrivalFrom, arrivalOf, glides, type Arrival, type NavMark } from "@/lib/ui/motion";

/**
 * What moves when the page changes, in every look's frame (through `Live`):
 * Settings' motion, for the rest of the app (`lib/ui/motion.ts`).
 *
 *  - **The highlight glides.** In every menu and row of tabs, the mark on
 *    the current link flies from the link that had it to the one that has
 *    it now.
 *  - **The page arrives** from the side moved towards (down the menu: from
 *    below; along tabs: from that side; nowhere a menu shows: it rises),
 *    its blocks a beat apart.
 *  - **A choice glides too** (owner, 28 December 2026: "do the chips and
 *    switches"). Where one of a set is on and another takes its place (a
 *    filter chip, Today and Zones, a row picked in a list, light and dark),
 *    the mark flies between them the same way. Nothing changes address
 *    there, so the page is watched for it: one thing of a set stops being
 *    pressed, selected, checked or current and another starts, in one
 *    breath. A thing that is only switched on or off by itself does not
 *    glide: there is nowhere to come from.
 *
 * It reads the page and decides; it is told nothing by the looks. A menu is
 * a `nav` with an `aria-label`, its current link the one with
 * `aria-current="page"`, and the page is what stands in `[data-arrive]`.
 * So a look, or a new row of tabs, joins in by being written the ordinary
 * way.
 *
 * Nothing looks different at rest. The flying highlight is a copy of the
 * current link's own box, empty, so it is drawn by the look's own rules;
 * while it flies the link's own mark is put away, and when it lands the
 * copy is thrown out and the link is as the look drew it. Every animation
 * ends by letting go of the element altogether.
 *
 * Still where stillness is asked for: nothing moves with reduced motion,
 * and Inkwash, the still look, keeps one short fade. The first page of a
 * window does not arrive: it is simply there.
 */
export function Motion() {
  // Reading the address's query makes a page wait for the browser where it is built ahead of time; none is, and the boundary keeps it so.
  return (
    <Suspense fallback={null}>
      <Mover />
    </Suspense>
  );
}

interface Seen extends NavMark {
  nav: HTMLElement;
  current: HTMLElement | null;
  /** Where the current link stood in its menu, for a menu that is drawn anew with the page. */
  box: Box | null;
  /** Where its links lead: the same tabs of another character are another row of tabs. */
  leads: string;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const flying = new WeakMap<HTMLElement, () => void>();
let arriving: Animation[] = [];

function Mover() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const before = useRef<{ path: string; navs: Seen[] } | null>(null);

  useLayoutEffect(() => {
    const navs = look();
    const was = before.current;
    before.current = { path: pathname, navs };
    if (!was) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const still = document.documentElement.classList.contains("inkwash");

    const moved = glides(was.navs, navs);
    if (!still) {
      for (const key of moved) {
        const now = navs.find((n) => n.key === key);
        const then = was.navs.find((n) => n.key === key);
        if (!now?.current || !then) continue;
        // The link that had the mark is measured now if it is still on the page; a menu drawn anew gives what was kept.
        const from = then.current?.isConnected && now.nav.contains(then.current) ? boxIn(then.current, now.nav) : then.box;
        if (from) glide(now.nav, now.current, from);
      }
    }

    if (pathname === was.path && moved.length === 0) return;
    const root = document.querySelector<HTMLElement>("[data-arrive]");
    // Settings is its own space, with its own way in.
    if (!root || root.querySelector(".set-anchor")) return;
    // A menu that was there before and leads where it led stays put, with what stands above it (a character's bar and tabs).
    const staying = navs.filter((n) => was.navs.some((w) => w.key === n.key && w.leads === n.leads)).map((n) => n.nav);
    const arrival = arrivalFrom(was.navs, navs);
    // A look may move the page itself when one of its menus decides (Aether opens a window out of its dock): then this stands back.
    const own = root.getAttribute("data-arrive-own");
    if (own && arrival.by?.startsWith(`${own}#`)) return;
    arrive(root, arrival, staying, still);
  }, [pathname, query]);

  useEffect(() => watchChoices(), []);

  return null;
}

const CHOICE = ["aria-pressed", "aria-selected", "aria-checked", "aria-current"];
const isOn = (value: string | null) => value != null && value !== "false";

/**
 * Watch the page for a choice that moved: in one change, one thing stopped
 * being the pressed (selected, checked, current) one and another, near it,
 * started. The mark then flies from the one to the other inside whatever
 * holds them both. Menus that change the address are the mover's own
 * (above), and Settings glides by itself.
 */
function watchChoices(): () => void {
  const watcher = new MutationObserver((records) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.documentElement.classList.contains("inkwash")) return;
    // What each thing was before this change, and is now.
    const first = new Map<string, { el: HTMLElement; attr: string; was: boolean }>();
    for (const r of records) {
      const el = r.target;
      const attr = r.attributeName;
      if (!attr || !(el instanceof HTMLElement) || !el.isConnected) continue;
      if (attr === "aria-current" && (r.oldValue === "page" || el.getAttribute(attr) === "page")) continue;
      if (el.closest(".set, [data-glide-ghost], [data-leaving], [data-no-glide]")) continue;
      const key = `${attr} ${ids.get(el) ?? ids.set(el, ++lastId).get(el)}`;
      if (!first.has(key)) first.set(key, { el, attr, was: isOn(r.oldValue) });
    }
    const changed = [...first.values()].filter((c) => c.was !== isOn(c.el.getAttribute(c.attr)));
    const offs = changed.filter((c) => c.was);
    for (const on of changed.filter((c) => !c.was)) {
      // The nearest thing that holds this one and exactly one that was let go of.
      let host = on.el.parentElement;
      let from: HTMLElement | null = null;
      for (let depth = 0; host && depth < 5 && !from; depth++) {
        const inside = offs.filter((o) => o.attr === on.attr && host!.contains(o.el));
        if (inside.length > 1) break;
        if (inside.length === 1) from = inside[0].el;
        else host = host.parentElement;
      }
      if (!from || !host || flying.has(host)) continue;
      // One of a set, not two things switched in the same breath; and a table's rows cannot hold a flying box.
      if (changed.filter((c) => !c.was && c.attr === on.attr && host!.contains(c.el)).length !== 1) continue;
      if (/^(TABLE|THEAD|TBODY|TFOOT|TR|svg)$/i.test(host.tagName)) continue;
      if (from.getClientRects().length === 0 || on.el.getClientRects().length === 0) continue;
      glide(host, on.el, boxIn(from, host));
    }
  });
  watcher.observe(document.body, { subtree: true, attributes: true, attributeFilter: CHOICE, attributeOldValue: true });
  return () => watcher.disconnect();
}

const ids = new WeakMap<HTMLElement, number>();
let lastId = 0;

/** Every menu on the page that can be seen, in the page's order. */
function look(): Seen[] {
  const counts = new Map<string, number>();
  const out: Seen[] = [];
  for (const nav of document.querySelectorAll<HTMLElement>("nav[aria-label]")) {
    if (nav.closest("[data-glide-ghost]") || nav.getClientRects().length === 0) continue;
    const links = [...nav.querySelectorAll<HTMLElement>("a[href]")].filter((a) => !a.hasAttribute("data-glide-ghost"));
    if (links.length < 2) continue;
    const label = nav.getAttribute("aria-label") ?? "";
    const nth = counts.get(label) ?? 0;
    counts.set(label, nth + 1);
    const index = links.findIndex((a) => a.getAttribute("aria-current") === "page");
    const first = links[0].getBoundingClientRect();
    const last = links[links.length - 1].getBoundingClientRect();
    const axis = Math.abs(last.left - first.left) >= Math.abs(last.top - first.top) ? "x" : "y";
    const current = index >= 0 ? links[index] : null;
    const leads = links.map((a) => a.getAttribute("href")?.split("?")[0] ?? "").join(" ");
    out.push({ key: `${label}#${nth}`, index, axis, nav, current, box: current ? boxIn(current, nav) : null, leads });
  }
  return out;
}

/** Where `el` stands inside `nav`, in the menu's own scrolled space. */
function boxIn(el: HTMLElement, nav: HTMLElement): Box {
  const a = el.getBoundingClientRect();
  const b = nav.getBoundingClientRect();
  return { left: a.left - b.left - nav.clientLeft + nav.scrollLeft, top: a.top - b.top - nav.clientTop + nav.scrollTop, width: a.width, height: a.height };
}

/** Fly a copy of the current link's box from where the mark was to where it is. */
function glide(nav: HTMLElement, current: HTMLElement, from: Box) {
  flying.get(nav)?.();
  const to = boxIn(current, nav);
  if (to.width === 0 || (Math.abs(to.left - from.left) < 1 && Math.abs(to.top - from.top) < 1)) return;

  // The link's own box and nothing in it: the look's rules draw it, marks before and after it included.
  const ghost = current.cloneNode(false) as HTMLElement;
  for (const name of ["id", "href", "title", "data-gliding"]) ghost.removeAttribute(name);
  ghost.setAttribute("data-glide-ghost", "");
  ghost.setAttribute("aria-hidden", "true");
  ghost.setAttribute("tabindex", "-1");
  // Where it stands is left for the flight to say: an animation cannot move what a rule marked important holds.
  ghost.style.left = `${from.left}px`;
  ghost.style.top = `${from.top}px`;
  ghost.style.width = `${from.width}px`;
  ghost.style.height = `${from.height}px`;
  const fix: Record<string, string> = {
    position: "absolute",
    margin: "0",
    padding: "0",
    "min-width": "0",
    "min-height": "0",
    "max-width": "none",
    "box-sizing": "border-box",
    "pointer-events": "none",
    "z-index": "-1",
    transition: "none",
    animation: "none",
  };
  for (const [name, value] of Object.entries(fix)) ghost.style.setProperty(name, value, "important");

  // The copy stands behind the links' words, inside the menu: the menu holds it for the flight (motion.css).
  nav.setAttribute("data-glide-host", getComputedStyle(nav).position === "static" ? "place" : "hold");
  current.setAttribute("data-gliding", "fly");
  nav.appendChild(ghost);

  const flight = ghost.animate(
    [
      { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` },
      { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` },
    ],
    { duration: MOTION.glideMs, easing: MOTION.spring, fill: "forwards" },
  );
  let over = false;
  const land = () => {
    if (over) return;
    over = true;
    flying.delete(nav);
    flight.cancel();
    ghost.remove();
    nav.removeAttribute("data-glide-host");
    // The link takes its mark back at once, not through its own fade.
    if (current.getAttribute("data-gliding") === "fly") {
      current.setAttribute("data-gliding", "land");
      requestAnimationFrame(() => requestAnimationFrame(() => current.getAttribute("data-gliding") === "land" && current.removeAttribute("data-gliding")));
    }
  };
  flying.set(nav, land);
  flight.finished.then(land, land);
}

/** What stands directly under `el` and can be seen. A wrapper that has no box of its own (`display: contents`) is looked through. */
function under(el: Element): HTMLElement[] {
  return [...el.children].flatMap((c) => {
    if (!(c instanceof HTMLElement)) return [];
    if (c.getClientRects().length > 0) return [c];
    return getComputedStyle(c).display === "contents" ? under(c) : [];
  });
}

/** What is under `el` and arrives. A menu that stays keeps its own row and whatever stands above that row; the rest under it arrives. */
function arrivingIn(el: HTMLElement, staying: HTMLElement[], depth: number): HTMLElement[] {
  const children = under(el);
  const holds = children.findIndex((c) => staying.some((nav) => c === nav || c.contains(nav)));
  if (holds < 0) return children;
  const holder = children[holds];
  const row = staying.some((nav) => holder === nav || nav.parentElement === holder);
  const inside = row || depth >= 4 ? [] : arrivingIn(holder, staying, depth + 1);
  return [...inside, ...children.slice(holds + 1)];
}

/**
 * The blocks of the page that arrive: what stands side by side at the top
 * of it. A wrapper with one thing in it is looked into, so the beats fall
 * on what the eye reads as the page's parts.
 */
function blocksOf(root: HTMLElement, staying: HTMLElement[]): HTMLElement[] {
  let blocks = arrivingIn(root, staying, 0);
  for (let depth = 0; depth < 4 && blocks.length === 1; depth++) {
    const only = blocks[0];
    const parts = under(only);
    if (parts.length < 2 || /^(TABLE|UL|OL|DL|NAV|svg|CANVAS|P)$/i.test(only.tagName)) break;
    blocks = parts;
  }
  return blocks;
}

function arrive(root: HTMLElement, arrival: Arrival, staying: HTMLElement[], still: boolean) {
  for (const a of arriving) a.cancel();
  arriving = [];
  if (still) {
    arriving = [root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.fadeMs, easing: "ease-out" })];
    return;
  }
  blocksOf(root, staying).forEach((block, i) => {
    const { translate, duration, delay } = arrivalOf(arrival, i);
    // `translate`, not `transform`: a block keeps whatever it does with its own. Held only until it begins, and let go of when done.
    arriving.push(block.animate([{ opacity: 0, translate }, { opacity: 1, translate: "0 0" }], { duration, delay, easing: MOTION.ease, fill: "backwards" }));
  });
}
