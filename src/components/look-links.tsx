"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { LOOKS, isLookId, looksInMenu, type LookId } from "@/lib/looks";

/** Tell the app which look to open in from now on. Resolves either way: a failed save must not block the switch. */
async function rememberLook(look: LookId): Promise<void> {
  try {
    await fetch("/api/look", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ look }), keepalive: true });
  } catch {
    /* The look still opens; it just is not remembered this time. */
  }
}

/**
 * A look's shell calls this with its own id: being in a look is what makes
 * it the one Nirnside opens in next time. (Atlas's shell does not: "/" is
 * the front door everyone lands on, so Atlas is only remembered when it is
 * chosen from a switcher, below.)
 */
export function useRememberLook(look: LookId) {
  useEffect(() => {
    void rememberLook(look);
  }, [look]);
}

/**
 * Shared boards link to Atlas and Party addresses. Inside another look, open
 * that look's page instead (`toHref`). A link marked `data-look` is a look
 * switch: the choice is saved first, then the look opens, so a switch to
 * Atlas is not sent straight back by the front door.
 */
export function useLookLinks(toHref: (href: string) => string) {
  const router = useRouter();
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | SVGAElement | null;
      if (!a) return;
      const el = a as HTMLAnchorElement;
      const look = el.dataset?.look;
      if (isLookId(look)) {
        e.preventDefault();
        e.stopPropagation();
        const to = el.href;
        void rememberLook(look).then(() => window.location.assign(to));
        return;
      }
      if (look || (el.target && el.target !== "_self") || el.hasAttribute("download")) return;
      const raw = typeof el.href === "string" ? el.href : (a as SVGAElement).href.baseVal;
      const url = new URL(raw, window.location.href);
      if (url.origin !== window.location.origin) return;
      const path = `${url.pathname}${url.search}${url.hash}`;
      const mapped = toHref(path);
      if (mapped === path) return;
      e.preventDefault();
      e.stopPropagation();
      router.push(mapped);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router, toHref]);
}

/** Ctrl K and "/" open search, from anywhere but a text field. */
export function useSearchKeys(toggle: () => void, open: () => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        toggle();
        return;
      }
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
      if (!typing && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, open]);
}

/**
 * The look switcher. A <details> menu, so it opens without script; Escape
 * and a click outside close it. Colors come from the look's own tokens.
 */
/** Told to every open menu when the player changes which looks it offers (Settings). */
export const LOOK_MENU_CHANGED = "nirnside:look-menu";
let menuChoices: Promise<Record<string, boolean> | null> | null = null;

/** The player's choice of looks for the menu, asked for once a window; null until it is known (the defaults stand in). */
export function useMenuChoices(): Record<string, boolean> | null {
  const [choices, setChoices] = useState<Record<string, boolean> | null>(null);
  useEffect(() => {
    let gone = false;
    const read = (again: boolean) => {
      if (again || !menuChoices) {
        menuChoices = fetch("/api/preferences")
          .then((r) => (r.ok ? r.json() : null))
          .then((j: { preferences?: Record<string, boolean> } | null) => j?.preferences ?? null)
          .catch(() => null);
      }
      void menuChoices.then((c) => (gone ? undefined : setChoices(c)));
    };
    read(false);
    const changed = () => read(true);
    window.addEventListener(LOOK_MENU_CHANGED, changed);
    return () => {
      gone = true;
      window.removeEventListener(LOOK_MENU_CHANGED, changed);
    };
  }, []);
  return choices;
}

export function LookMenu({
  current,
  summaryClassName = "rounded-md px-2 py-1 text-[13px] text-fg-muted hover:bg-surface-2 hover:text-fg",
  panelClassName = "rounded-lg border border-border bg-surface p-1 shadow-[var(--shadow-pop)]",
  itemClassName = "rounded-md",
  align = "right",
  up = false,
  anchored = false,
}: {
  current: LookId;
  summaryClassName?: string;
  panelClassName?: string;
  itemClassName?: string;
  align?: "left" | "right";
  /** Open upward (for a menu at the foot of a sidebar). */
  up?: boolean;
  /**
   * Place the panel against the nearest positioned ancestor instead of the
   * button, so a menu in a narrow sidebar can line up with the sidebar's
   * edge rather than hang off the window.
   */
  anchored?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const offered = looksInMenu(current, useMenuChoices());
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && ref.current?.open) ref.current.open = false;
    }
    function onClick(e: MouseEvent) {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return (
    <details ref={ref} className={anchored ? "" : "relative"}>
      <summary className={`flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden ${summaryClassName}`}>
        Look
        <ChevronDown className={`h-3.5 w-3.5 ${up ? "rotate-180" : ""}`} aria-hidden />
      </summary>
      <div className={`nirn-drop absolute z-50 w-72 max-w-[calc(100vw-1rem)] ${align === "right" ? "right-0" : "left-0"} ${up ? "bottom-full mb-2" : "mt-2"} ${panelClassName}`}>
        {offered.map((l) =>
          l.id === current ? (
            <p key={l.id} className={`bg-accent-soft px-3 py-2 text-[13px] ${itemClassName}`}>
              <span className="block text-fg">{l.label}</span>
              <span className="block text-[12px] text-fg-subtle">{l.blurb}</span>
            </p>
          ) : (
            <Link key={l.id} href={l.href} prefetch={false} data-look={l.id} className={`block px-3 py-2 text-[13px] hover:bg-surface-2/70 ${itemClassName}`}>
              <span className="block text-fg">{l.label}</span>
              <span className="block text-[12px] text-fg-subtle">{l.blurb}</span>
            </Link>
          ),
        )}
        <p className="px-3 pb-1.5 pt-2 text-[12px] leading-snug text-fg-subtle">
          Nirnside opens in the look you used last.{" "}
          {offered.length < LOOKS.length ? (
            <Link href={`${current === "atlas" ? "" : `/${current}`}/setup?s=look#lookMenu`} prefetch={false} className="underline underline-offset-2 hover:text-fg">
              More looks in Settings
            </Link>
          ) : null}
        </p>
      </div>
    </details>
  );
}

/** The looks to offer from `current`, as the player chose them (Settings, "Looks in the Look menu"): for a frame that lists them itself. */
export function useOtherLooks(current: LookId) {
  const choices = useMenuChoices();
  return looksInMenu(current, choices).filter((l) => l.id !== current);
}
