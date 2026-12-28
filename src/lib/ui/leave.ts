/**
 * The way out, for whatever opens over the page: a window, a side panel, the
 * search (owner, 28 December 2026: they opened with motion and closed at
 * once).
 *
 * A thing that closes is taken off the page by whoever opened it, at once,
 * and there are many ways it is closed: its own cross, Escape, the page
 * behind it, a button inside it, a save that went through. So nothing is
 * asked of any of them. When the thing leaves the page, a copy of it as it
 * stood is put where it was for a moment, marked as leaving, and
 * `motion.css` plays its way out on the copy. The copy can be neither
 * clicked nor focused, and is gone when the moment is over.
 */

/** How long a way out lasts (motion.css: `nirn-veil-out`, `nirn-window-out`, `nirn-sheet-out`). */
export const LEAVE_MS = 150;

/**
 * Leave a copy of `node` (which is on the page now, or has only just been
 * taken off it) to play its way out. Nothing happens with reduced motion.
 */
export function leaveBehind(node: HTMLElement | null, home: HTMLElement | null = typeof document === "undefined" ? null : document.body): void {
  if (!node || !home || typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const copy = node.cloneNode(true) as HTMLElement;
  keepAsItStood(node, copy);
  copy.setAttribute("data-leaving", "");
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  copy.style.pointerEvents = "none";
  for (const el of [copy, ...copy.querySelectorAll("[id]")]) el.removeAttribute("id");
  home.appendChild(copy);
  window.setTimeout(() => copy.remove(), LEAVE_MS + 30);
}

/** A copy forgets where its lists were scrolled to and what was typed into it: give both back, so nothing jumps on the way out. */
function keepAsItStood(from: HTMLElement, to: HTMLElement): void {
  const a = [from, ...from.querySelectorAll<HTMLElement>("*")];
  const b = [to, ...to.querySelectorAll<HTMLElement>("*")];
  if (a.length !== b.length) return;
  const scrolled: [HTMLElement, number, number][] = [];
  for (let i = 0; i < a.length; i++) {
    const was = a[i];
    const now = b[i];
    if (was.scrollTop || was.scrollLeft) scrolled.push([now, was.scrollTop, was.scrollLeft]);
    if (was instanceof HTMLInputElement && now instanceof HTMLInputElement) {
      if (was.type === "checkbox" || was.type === "radio") now.checked = was.checked;
      else if (was.type !== "file") now.setAttribute("value", was.value);
    } else if (was instanceof HTMLTextAreaElement && now instanceof HTMLTextAreaElement) now.textContent = was.value;
    else if (was instanceof HTMLSelectElement && now instanceof HTMLSelectElement) now.selectedIndex = was.selectedIndex;
  }
  // Scroll can only be set once the copy is on the page: a frame later, before anything of it has been seen moved.
  if (scrolled.length > 0) {
    queueMicrotask(() => {
      for (const [el, top, left] of scrolled) {
        el.scrollTop = top;
        el.scrollLeft = left;
      }
    });
  }
}
