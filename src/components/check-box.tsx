import { Check } from "lucide-react";

export type CheckState = "done" | "open" | "unknown";

/**
 * The tick box for a yes or no the game answers: a daily done, a dungeon's
 * quest completed, a skyshard absorbed. Ticked green is done, empty is not
 * done, dashed is "no save says". It reports; it is not a control. In a
 * list it stands after the name it belongs to.
 *
 * (Progress that comes in parts, such as 3 of 16, is `HaveMark`'s ring.)
 */
export function CheckBox({ state, title, className = "" }: { state: CheckState; title?: string; className?: string }) {
  const tone = state === "done" ? "border-ok/50 bg-ok/15 text-ok" : state === "unknown" ? "border-dashed border-border/80 bg-transparent" : "border-border bg-transparent";
  return (
    <span role="img" aria-label={title ?? (state === "done" ? "Done" : state === "unknown" ? "Not read yet" : "Not done")} title={title} className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${tone} ${className}`}>
      {state === "done" ? <Check className="h-3 w-3" aria-hidden /> : null}
    </span>
  );
}

/** A yes, a no, or nothing known, as a tick box state. */
export function checkState(done: boolean | null | undefined): CheckState {
  return done == null ? "unknown" : done ? "done" : "open";
}
