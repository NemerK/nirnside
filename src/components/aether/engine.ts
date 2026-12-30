/**
 * Aether's engine: it flies the cards.
 *
 * lib/aether/places.ts says what kind of move leads from one place to
 * another, lib/aether/flight.ts gives the figures, and this plays them on
 * the page. It is plain DOM, outside React, because it has to answer in
 * the frame of the click, before any page has been asked for:
 *
 *  1. **At the click** (`begin`) the page that is there is copied as it
 *     stands (a still, as lib/ui/leave.ts copies a closing window), and a
 *     card for the place asked for takes off at once: the still of that
 *     place from the last visit, or its face (its colour and its name)
 *     when it has not been seen yet. Nothing waits for the server.
 *  2. **When the page has come** (`arrived`, from the shell) and the
 *     flight has landed, the card fades into the real page, scrolled
 *     where the still was.
 *
 * A move nobody announced (a key, the search, the browser's back) has no
 * still to fly, so the real page arrives in the direction of its move.
 *
 * What it holds to:
 *  - **nothing is held at rest.** A still is `inert` and hidden from a
 *    screen reader, lives only for a flight (or in the fan), and the real
 *    page carries no transform once a flight is over, so a window or a
 *    menu inside it stands where it should;
 *  - **only what is seen is copied**: a still leaves out what lies below
 *    the card's foot, so a click never stalls on a long page; one with
 *    more than `STILL_LIMIT` elements in view flies as its face instead;
 *  - **a flight is transforms and opacity, nothing else** (owner, 29
 *    December 2026: "optimize performance and animations"), so the
 *    compositor runs it and it stays smooth while the page it flies to
 *    is being built; and the real page is drawn under the card before
 *    the card fades, so the work of drawing it is never seen;
 *  - **a flight cannot strand the window**: one whose page never comes is
 *    put away after `GIVE_UP_MS`, and `NavWait` loads the address;
 *  - reduced motion: no flights and no arrivals. Settings keeps its own
 *    way in (docs/NIRNSIDE.md §7).
 */
import { ARRIVE_MS, dived, FLIGHT_MS, GLIDE_MS, growFrames, middleOf, SETTLE_MS, springOr, type Box, type Dive } from "@/lib/aether/flight";
import { glideSide, isSettings, MAP, mapOf, moveBetween, placeOf, placeWord, withCard, type Move, type Place } from "@/lib/aether/places";

/** A page with more elements than this in view is flown as its face, not as a copy. */
export const STILL_LIMIT = 4000;
const GIVE_UP_MS = 8000;
/** The cards of each look that is this space are kept apart (Aether's under the name they always had). */
const storeOf = (key: string) => `nirnside:${mapOf(key).slice(1)}-cards`;

/** What the shell hands the engine: the stage, and what only the shell knows. */
export interface Stage {
  root: HTMLElement;
  map: HTMLElement;
  sheet: HTMLElement;
  flights: HTMLElement;
  /** Another look's address as Aether's. */
  toHref(path: string): string;
  /** The neighbours under one parent, as they stand side by side. */
  order(parent: string | null): string[];
  /** A place's name, where the shell has one. */
  name(key: string): string | null;
  /** The part a place belongs to, as its colour's id (aether.css `.aether-app-…`). */
  tint(key: string): string;
  /** A place's own light, where it has one beside its part's (a character's class, in Prism). */
  light?(key: string): { a: string; b: string } | null;
}

interface Still {
  node: HTMLElement;
  scroll: number;
  /** The lists inside the page that were scrolled, and how far. */
  inside: [HTMLElement, number, number][];
}

/** A card in flight: the box that cuts, and the box that holds the page. */
interface Ghost {
  outer: HTMLElement;
  inner: HTMLElement;
}

interface Flight {
  to: Place;
  ghosts: HTMLElement[];
  card: HTMLElement | null;
  scroll: number;
  playing: Animation[];
  landed: boolean;
  committed: boolean;
  giveUp: number;
}

export interface Card {
  key: string;
  name: string;
  tint: string;
}

function reduced(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}
function pathOf(a: HTMLAnchorElement): string | null {
  if (typeof a.href !== "string") return null;
  try {
    const url = new URL(a.href, window.location.href);
    return url.origin === window.location.origin ? url.pathname : null;
  } catch {
    return null;
  }
}

class Engine {
  private stage: Stage | null = null;
  private here: Place = placeOf(MAP);
  private stills = new Map<string, Still>();
  private names = new Map<string, string>();
  private cards: string[] = [];
  private flight: Flight | null = null;
  private watchers = new Set<() => void>();
  private ease = "ease-out";
  private shown: Card[] = [];
  private onMap: Animation | null = null;

  /** The shell's stage. The place is where the window is now: nothing flies on the first page. */
  attach(stage: Stage, pathname: string): () => void {
    this.stage = stage;
    this.here = placeOf(pathname);
    this.ease = springOr(typeof CSS !== "undefined" && CSS.supports("transition-timing-function", "linear(0, 1)"));
    try {
      const kept = JSON.parse(sessionStorage.getItem(storeOf(this.here.key)) ?? "[]") as [string, string][];
      this.cards = kept.map(([k]) => k);
      for (const [k, n] of kept) if (n) this.names.set(k, n);
    } catch {
      /* no storage: the cards start empty */
    }
    this.keep(this.here.key);
    return () => {
      this.clear();
      this.stage = null;
    };
  }

  // ── the cards ────────────────────────────────────────────────────────────

  subscribe = (fn: () => void): (() => void) => {
    this.watchers.add(fn);
    return () => this.watchers.delete(fn);
  };
  /** The places opened lately, newest last. The same list until it changes. */
  list = (): Card[] => this.shown;

  private nameOf(key: string): string {
    return this.stage?.name(key) ?? this.names.get(key) ?? placeWord(key);
  }
  private keep(key: string): void {
    this.cards = withCard(this.cards, key);
    this.publish();
  }
  private publish(): void {
    this.shown = this.cards.map((key) => ({ key, name: this.nameOf(key), tint: this.stage?.tint(key) ?? "home" }));
    try {
      sessionStorage.setItem(storeOf(this.here.key), JSON.stringify(this.cards.map((k) => [k, this.names.get(k) ?? ""])));
    } catch {
      /* no storage */
    }
    for (const fn of this.watchers) fn();
  }
  /** Put a card away for good. */
  forget(key: string): void {
    this.cards = this.cards.filter((k) => k !== key);
    this.stills.delete(key);
    this.publish();
  }
  /** Before the fan opens: the page that is there, as its card will show it. */
  stillNow(): void {
    if (!this.stage || this.here.depth === 0 || isSettings(this.here.key)) return;
    this.capture();
  }
  /** A card's picture for the fan: the still at the card's own size, or the place's face. */
  picture(key: string): HTMLElement {
    const still = this.stills.get(key);
    if (!still) return this.face(key);
    const holder = document.createElement("div");
    holder.className = "aether-fan-still";
    holder.appendChild(still.node);
    queueMicrotask(() => this.rest(still));
    return holder;
  }
  /** The card's size: what a still is as large as. */
  cardBox(): Box | null {
    return this.stage ? boxOf(this.stage.sheet) : null;
  }

  // ── stills and faces ─────────────────────────────────────────────────────

  /**
   * Copy the page that is there, as it stands, and keep it for its place.
   * Only what can be seen is copied: what lies below the card's foot is
   * left out, so a table of two thousand rows costs its forty in view, and
   * a click never waits on a copy. Null when even that is too much.
   */
  private capture(): Still | null {
    const s = this.stage;
    if (!s) return null;
    const key = this.here.key;
    this.learnName();
    if (s.sheet.querySelector(".set-anchor")) {
      this.stills.delete(key);
      return null;
    }
    const view = s.sheet.getBoundingClientRect();
    const foot = view.bottom + 60;
    const scrolled: [HTMLElement, number, number][] = [];
    let count = 0;
    const copy = (el: Element): Element => {
      const made = el.cloneNode(false) as Element;
      count++;
      if (el !== s.sheet && (el.scrollTop || el.scrollLeft)) scrolled.push([made as HTMLElement, el.scrollTop, el.scrollLeft]);
      let below = 0;
      for (let child = el.firstChild; child; child = child.nextSibling) {
        if (child.nodeType !== 1) {
          made.appendChild(child.cloneNode(false));
          continue;
        }
        const c = child as Element;
        // After a run of children below the foot, the rest are below it too (a list, a grid of cards).
        if (below >= 6) break;
        const r = c.getBoundingClientRect();
        if (r.top > foot && r.height > 0) {
          below++;
          continue;
        }
        below = 0;
        // A drawing, a leaf, or something above the foot with nothing to gain from a closer look: whole.
        if (c.namespaceURI !== "http://www.w3.org/1999/xhtml" || c.childElementCount === 0 || (r.bottom <= foot && r.height > 0)) {
          made.appendChild(c.cloneNode(true));
          count += 1 + (c.childElementCount ? c.getElementsByTagName("*").length : 0);
        } else {
          made.appendChild(copy(c));
        }
        if (count > STILL_LIMIT) break;
      }
      return made;
    };
    const node = copy(s.sheet) as HTMLElement;
    if (count > STILL_LIMIT) {
      this.stills.delete(key);
      return null;
    }
    node.removeAttribute("style");
    for (const el of [node, ...node.querySelectorAll<HTMLElement>("[id], [name], [data-arrive], [data-arrive-hold], nav[aria-label]")]) {
      el.removeAttribute("id");
      // A copied radio button of the same name would take the tick from the real one.
      el.removeAttribute("name");
      el.removeAttribute("data-arrive");
      el.removeAttribute("data-arrive-hold");
      if (el.tagName === "NAV") el.removeAttribute("aria-label");
    }
    node.setAttribute("inert", "");
    node.setAttribute("aria-hidden", "true");
    node.classList.add("aether-still");
    const still: Still = { node, scroll: s.sheet.scrollTop, inside: scrolled };
    this.stills.set(key, still);
    // Only as many stills as cards.
    for (const k of this.stills.keys()) if (!this.cards.includes(k)) this.stills.delete(k);
    return still;
  }

  /** A still on the page again: scrolled where it was, and its lists where they were. */
  private rest(still: Still): void {
    still.node.scrollTop = still.scroll;
    for (const [el, top, left] of still.inside) {
      el.scrollTop = top;
      el.scrollLeft = left;
    }
  }

  /** What the page calls itself, for its card. */
  private learnName(): void {
    const s = this.stage;
    if (!s || this.here.depth === 0 || s.name(this.here.key)) return;
    const said = s.sheet.querySelector("h1")?.textContent?.trim();
    if (said && said.length <= 60 && this.names.get(this.here.key) !== said) {
      this.names.set(this.here.key, said);
      this.publish();
    }
  }

  /**
   * A place's face: the card with nothing on it yet but its name, where the
   * page's own heading will stand, and its colour in the corner as on its
   * tile. What flies when there is no still; the page then fills it in.
   */
  private face(key: string): HTMLElement {
    const face = document.createElement("div");
    face.className = `aether-face aether-app-${this.stage?.tint(key) ?? "home"}`;
    const light = this.stage?.light?.(key);
    if (light) {
      face.dataset.own = "";
      face.style.setProperty("--tint-a", light.a);
      face.style.setProperty("--tint-b", light.b);
    }
    const name = document.createElement("b");
    name.textContent = this.nameOf(key);
    face.appendChild(name);
    return face;
  }

  /**
   * A card on the flights' layer, exactly over the real card: a still, or
   * the face. Two boxes, so that it can be cropped by transforms alone
   * (lib/aether/flight.ts): the outer one cuts, the inner one holds the page.
   */
  private ghost(key: string, still: Still | null, card: Box): Ghost {
    const s = this.stage!;
    const outer = document.createElement("div");
    outer.className = "aether-ghost";
    const layer = boxOf(s.flights);
    Object.assign(outer.style, { left: `${card.left - layer.left}px`, top: `${card.top - layer.top}px`, width: `${card.width}px`, height: `${card.height}px` });
    const inner = document.createElement("div");
    inner.className = "aether-ghost-in";
    inner.appendChild(still ? still.node : this.face(key));
    outer.appendChild(inner);
    s.flights.appendChild(outer);
    if (still) this.rest(still);
    return { outer, inner };
  }

  // ── a flight ─────────────────────────────────────────────────────────────

  /**
   * A click on a link to `path` (already Aether's address), `source` being
   * what was clicked. Starts the flight; the page is asked for by whoever
   * owns the click. `rise` is the fan's: the card chosen grows from where
   * it lies, whatever the two places are to each other.
   *
   * Every animation here is a transform or an opacity and nothing else, and
   * where a thing turns about is set on the thing, not in a frame: that is
   * what lets the compositor run the flight while the page is being built
   * (lib/aether/flight.ts says why it matters).
   */
  begin(path: string, source: Element | null, rise = false): void {
    const s = this.stage;
    if (!s || reduced()) return;
    const to = placeOf(path);
    const from = this.here;
    const move: Move = moveBetween(from, to);
    if (move === "stay" || isSettings(to.key) || isSettings(from.key)) return;
    this.clear();

    const card = boxOf(s.sheet);
    const kept = this.stills.get(to.key) ?? null;
    const playing: Animation[] = [];
    const ghosts: HTMLElement[] = [];
    const play = (el: HTMLElement, frames: Keyframe[], ms = FLIGHT_MS, easing = this.ease) => {
      playing.push(el.animate(frames, { duration: ms, easing, fill: "both" }));
    };
    /** A card growing out of `at` (or, `back`, shrinking into it): the frames carry the spring themselves. */
    const grow = (g: Ghost, at: Box, back = false) => {
      const frames = growFrames(card, at, back);
      play(g.outer, frames.outer, FLIGHT_MS, "linear");
      play(g.inner, frames.inner, FLIGHT_MS, "linear");
    };
    const fade = (el: HTMLElement, steps: Keyframe[]) => play(el, steps, FLIGHT_MS, "linear");
    const leaving = () => {
      if (from.depth === 0 || rise) return null;
      const g = this.ghost(from.key, this.capture(), card);
      ghosts.push(g.outer);
      return g;
    };
    const coming = () => {
      const g = this.ghost(to.key, kept, card);
      ghosts.push(g.outer);
      return g;
    };
    const within = (el: Element | null, host: HTMLElement) => (el && host.contains(el) ? el : null);
    const IN = [{ opacity: 0 }, { opacity: 1, offset: 0.28 }, { opacity: 1 }];
    const OUT = [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }];

    s.root.dataset.flight = rise ? "rise" : move;
    s.sheet.style.opacity = "0";
    let cardGhost: Ghost | null = null;

    if (rise) {
      cardGhost = coming();
      grow(cardGhost, source ? boxOf(source) : middleOf(card));
    } else if (move === "open") {
      // Dive into the map at the tile clicked (or the part's own tile), and the place grows out of it.
      const tile = this.tileFor(to, within(source, s.map));
      const at = tile ? boxOf(tile) : middleOf(card);
      cardGhost = coming();
      grow(cardGhost, at);
      fade(cardGhost.outer, IN);
      this.diveMap(dived(boxOf(s.map), at, card), false, playing);
    } else if (move === "close") {
      // Back out: the place shrinks into its tile and the map comes back around it.
      const out = leaving()!;
      const tile = this.tileFor(from, null);
      const at = tile ? boxOf(tile) : middleOf(card);
      grow(out, at, true);
      fade(out.outer, OUT);
      this.diveMap(dived(boxOf(s.map), at, card), true, playing);
    } else if (move === "push") {
      const at = within(source, s.sheet) ? boxOf(source!) : middleOf(card);
      const out = leaving()!;
      cardGhost = coming();
      const dive = dived(card, at, card);
      out.outer.style.transformOrigin = dive.origin;
      play(out.outer, [{ transform: "none", opacity: 1 }, { opacity: 0, offset: 0.6 }, { transform: dive.transform, opacity: 0 }]);
      grow(cardGhost, at);
      fade(cardGhost.outer, IN);
    } else if (move === "pop") {
      // The place above comes back from under; this one shrinks into the thing it came out of, if that is on the still.
      cardGhost = coming();
      const out = leaving()!;
      const link = [...cardGhost.outer.querySelectorAll<HTMLAnchorElement>("a[href]")].find((a) => {
        const p = pathOf(a);
        return p != null && placeOf(s.toHref(p)).key === from.key && a.getClientRects().length > 0;
      });
      const at = link ? boxOf(link) : middleOf(card, 0.5);
      const dive = dived(card, at, card);
      cardGhost.outer.style.transformOrigin = dive.origin;
      play(cardGhost.outer, [{ transform: dive.transform, opacity: 0 }, { opacity: 1, offset: 0.5 }, { transform: "none", opacity: 1 }]);
      grow(out, at, true);
      fade(out.outer, OUT);
    } else if (move === "glide") {
      const far = glideSide(from, to, s.order(to.parent)) * (card.width + 56);
      const out = leaving()!;
      cardGhost = coming();
      play(out.outer, [{ transform: "translateX(0px)" }, { transform: `translateX(${-far}px)` }], GLIDE_MS);
      play(cardGhost.outer, [{ transform: `translateX(${far}px)` }, { transform: "translateX(0px)" }], GLIDE_MS);
    } else {
      const out = leaving()!;
      cardGhost = coming();
      out.outer.style.transformOrigin = cardGhost.outer.style.transformOrigin = "50% 50%";
      play(out.outer, [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0.9)", opacity: 0 }], FLIGHT_MS, "ease-out");
      play(cardGhost.outer, [{ transform: "scale(1.08)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }]);
    }

    const flight: Flight = { to, ghosts, card: cardGhost?.outer ?? null, scroll: kept?.scroll ?? 0, playing, landed: false, committed: false, giveUp: 0 };
    this.flight = flight;
    flight.giveUp = window.setTimeout(() => {
      if (this.flight === flight && !flight.committed) this.clear();
    }, GIVE_UP_MS);
    void Promise.allSettled(playing.map((a) => a.finished)).then(() => {
      if (this.flight !== flight) return;
      flight.landed = true;
      for (const g of ghosts) if (g !== flight.card) g.remove();
      if (flight.committed) this.settle(flight);
    });
  }

  /** The tile a place flies out of and back into: the thing clicked if it is that place's, else its part's tile. */
  private tileFor(place: Place, clicked: Element | null): Element | null {
    const s = this.stage!;
    const own = clicked?.closest("[data-place]");
    const whose = own?.getAttribute("data-place");
    if (own && (whose === place.key || (whose === place.root && place.depth === 1))) return own;
    if (clicked) return clicked;
    return place.root ? s.map.querySelector(`[data-place="${CSS.escape(place.root)}"]`) : null;
  }

  /**
   * The map dived into (`back` false) or come back out of. It is drawn once
   * and only moved (`will-change`): asked to grow threefold without that,
   * the browser would draw the whole map again three times as large first.
   */
  private diveMap(dive: Dive, back: boolean, playing: Animation[]): void {
    const s = this.stage!;
    Object.assign(s.map.style, { visibility: "visible", transformOrigin: dive.origin, willChange: "transform, opacity" });
    const far = { transform: dive.transform, opacity: 0 };
    const near = { transform: "none", opacity: 1 };
    const frames = back ? [far, { opacity: 1, offset: 0.7 }, near] : [near, { opacity: 0, offset: 0.6 }, far];
    this.onMap = s.map.animate(frames, { duration: FLIGHT_MS, easing: this.ease, fill: "both" });
    playing.push(this.onMap);
  }

  /** The map as the stylesheet has it: nothing of a flight left on it. */
  private mapAtRest(): void {
    const s = this.stage;
    this.onMap?.cancel();
    this.onMap = null;
    if (s) Object.assign(s.map.style, { visibility: "", transformOrigin: "", willChange: "" });
  }

  /**
   * The page at `pathname` has been drawn. Lands the flight that was
   * waiting for it; with none, the page arrives in the direction of its
   * move. True when the engine moved the page, so that the app's own page
   * arrival (components/motion.tsx) stands back.
   */
  arrived(pathname: string): boolean {
    const s = this.stage;
    if (!s) return false;
    const to = placeOf(pathname);
    const from = this.here;
    this.here = to;
    if (from.key !== to.key) this.keep(to.key);
    const move = moveBetween(from, to);
    const f = this.flight;
    if (f && f.to.key === to.key) {
      f.committed = true;
      s.sheet.scrollTop = f.scroll;
      if (f.landed) this.settle(f);
      return true;
    }
    this.clear();
    if (move === "stay") return false;
    s.sheet.scrollTop = 0;
    if (isSettings(to.key) || isSettings(from.key) || reduced()) return true;

    const opts = { duration: ARRIVE_MS, easing: this.ease };
    if (move === "close") {
      s.map.animate([{ transform: "scale(1.14)", opacity: 0 }, { transform: "none", opacity: 1 }], opts);
    } else if (move === "glide") {
      const far = glideSide(from, to, s.order(to.parent)) * 90;
      s.sheet.animate([{ transform: `translateX(${far}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], opts);
    } else {
      const small = move === "pop" ? 1.05 : 0.93;
      s.sheet.animate([{ transform: `scale(${small})`, opacity: 0 }, { transform: "none", opacity: 1 }], opts);
    }
    return true;
  }

  /**
   * The flight is over and the page is there. The page is shown under the
   * card first, which still covers it, and only once the browser has drawn
   * it does the card fade: the work of drawing a whole page is then done
   * behind a picture that stands still, where nobody sees it stall.
   */
  private settle(f: Flight): void {
    const s = this.stage;
    window.clearTimeout(f.giveUp);
    this.flight = null;
    this.mapAtRest();
    if (s) {
      s.sheet.style.opacity = "";
      delete s.root.dataset.flight;
    }
    const card = f.card;
    if (card) {
      requestAnimationFrame(() => {
        const out = card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SETTLE_MS, easing: "ease-out", fill: "both" });
        void out.finished.catch(() => undefined).then(() => card.remove());
      });
    }
    window.setTimeout(() => this.learnName(), SETTLE_MS + 40);
  }

  /** Put a flight away at once, wherever it is. */
  clear(): void {
    const f = this.flight;
    const s = this.stage;
    this.flight = null;
    if (f) {
      window.clearTimeout(f.giveUp);
      for (const a of f.playing) a.cancel();
      for (const g of f.ghosts) g.remove();
    }
    this.mapAtRest();
    if (s) {
      s.sheet.style.opacity = "";
      delete s.root.dataset.flight;
    }
  }
}

/** One engine for the window: the shell attaches the stage, and anything in Aether may ask it for a flight. */
export const aether = new Engine();
