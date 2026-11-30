"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { LOOKS, type LookId } from "@/lib/looks";

/**
 * Shared boards link to Atlas and Party addresses. Inside another look, open
 * that look's page instead (`toHref`). A link marked `data-look` is a look
 * switch and is left alone.
 */
export function useLookLinks(toHref: (href: string) => string) {
  const router = useRouter();
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | SVGAElement | null;
      if (!a) return;
      const el = a as HTMLAnchorElement;
      if (el.dataset?.look || (el.target && el.target !== "_self") || el.hasAttribute("download")) return;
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
      <div className={`absolute z-50 w-72 max-w-[calc(100vw-1rem)] ${align === "right" ? "right-0" : "left-0"} ${up ? "bottom-full mb-2" : "mt-2"} ${panelClassName}`}>
        {LOOKS.map((l) =>
          l.id === current ? (
            <p key={l.id} className={`bg-accent-soft px-3 py-2 text-[13px] ${itemClassName}`}>
              <span className="block text-fg">{l.label}</span>
              <span className="block text-[12px] text-fg-subtle">{l.blurb}</span>
            </p>
          ) : (
            <Link key={l.id} href={l.href} data-look={l.id} className={`block px-3 py-2 text-[13px] hover:bg-surface-2/70 ${itemClassName}`}>
              <span className="block text-fg">{l.label}</span>
              <span className="block text-[12px] text-fg-subtle">{l.blurb}</span>
            </Link>
          ),
        )}
      </div>
    </details>
  );
}
