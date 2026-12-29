import { ASPECT_EMBLEM } from "./fx-data";
import type { AspectClass } from "@/lib/aspect/classes";

/**
 * A class's emblem: Nirnside's own drawing (a sun, a flame, a bolt, crossed
 * daggers, a leaf, a skull, a tome), never the game's class icon. The
 * markup is ours and fixed (fx-data.ts), which is why it may be set as it
 * is; a class the look has no drawing for gets a plain star.
 */
export function AspectEmblem({ cls, className }: { cls: AspectClass | null; className?: string }) {
  if (!cls) {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden>
        <path d="M24 6l4.5 13.5L42 24l-13.5 4.5L24 42l-4.5-13.5L6 24l13.5-4.5z" />
      </svg>
    );
  }
  return <svg viewBox="0 0 48 48" className={className} aria-hidden dangerouslySetInnerHTML={{ __html: ASPECT_EMBLEM[cls] }} />;
}
