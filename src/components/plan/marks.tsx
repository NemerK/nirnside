import { Check, Sparkles } from "lucide-react";
import { classColor } from "@/lib/classes";
import { STATUS_LABEL, type CharacterStatus, type Tally } from "@/lib/goals/standing";
import { GameIcon } from "@/components/game-icon";

/**
 * The small marks every view of the plan draws the same way: a character's
 * crest, their status in a word, and a tally as a meter or a track of pips.
 * No hooks here, so server pages and client boards both use them.
 */

const pct = (t: Tally) => (t.total > 0 ? Math.round((t.met / t.total) * 100) : 0);

/** Who a crest is for: a name's class and its crest icon. */
export interface CrestPerson {
  className: string;
  crest?: string | null;
}

export function PersonCrest({ person, size = 28 }: { person: CrestPerson; size?: number }) {
  const color = classColor(person.className) ?? "var(--border-strong)";
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg"
      style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 16%, transparent)`, boxShadow: `inset 0 0 0 1px ${color}` }}
    >
      <GameIcon name={person.className} icon={person.crest ?? null} size={Math.round(size * 0.72)} bare />
    </span>
  );
}

export const STATUS_TONE: Record<CharacterStatus, string> = {
  complete: "text-ok",
  "mandatory-done": "text-fg",
  close: "text-info",
  working: "text-fg-muted",
  none: "text-fg-subtle",
};

export function StatusWord({ status }: { status: CharacterStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] ${STATUS_TONE[status]}`}>
      {status === "complete" || status === "mandatory-done" ? <Check className="h-3 w-3" aria-hidden /> : null}
      {status === "close" ? <Sparkles className="h-3 w-3" aria-hidden /> : null}
      {STATUS_LABEL[status]}
    </span>
  );
}

/** A thin meter for a tally: its tier's color, green once nothing is left. */
export function TallyBar({ tally, color, className = "h-1.5" }: { tally: Tally; color: string; className?: string }) {
  const full = tally.total > 0 && tally.met >= tally.total;
  return (
    <span className={`block w-full overflow-hidden rounded-full bg-meter-track ${className}`} aria-hidden>
      <span className="standing-fill block h-full rounded-full" style={{ width: `${pct(tally)}%`, background: full ? "var(--ok)" : color }} />
    </span>
  );
}

/**
 * A tally as a track of pips, one for each target: filled for reached,
 * hollow for left. Reads as a count without a number, and turns green
 * when the track is full. Long tallies fall back to a plain meter.
 */
export function PipTrack({ tally, color, small = false }: { tally: Tally; color: string; small?: boolean }) {
  if (tally.total === 0) return <span className={`block ${small ? "h-1" : "h-2"}`} aria-hidden />;
  if (tally.total > 36) return <TallyBar tally={tally} color={color} className={small ? "h-1" : "h-2"} />;
  const full = tally.met >= tally.total;
  return (
    <span className={`standing-fill flex w-full ${small ? "h-1 gap-[3px]" : "h-2 gap-[2px]"}`} aria-hidden>
      {Array.from({ length: tally.total }, (_, i) => (
        <span
          key={i}
          className={`block h-full min-w-0 flex-1 rounded-[2px] ${i < tally.met ? "" : "bg-meter-track"}`}
          style={i < tally.met ? { background: full ? "var(--ok)" : color } : undefined}
        />
      ))}
    </span>
  );
}
