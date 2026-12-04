import { CheckBox, type CheckState } from "@/components/check-box";
import { GameIcon } from "@/components/game-icon";
import { READY_LABEL, type SeatReading } from "@/lib/game/raids";
import { readinessLine, type PlacedPiece, type Readiness, type ReadyState } from "@/lib/game/setup-ready";
import { qualityText } from "@/lib/format";
import { PROBLEM_WORDS, pieceWhere } from "./words";

export function readyCheck(state: ReadyState): CheckState {
  return state === "ready" ? "done" : state === "not-ready" ? "open" : "unknown";
}

/**
 * Ready or not, as the site's tick box with its word: ticked green is
 * ready, empty is not, dashed is "no save says". Where there is nothing
 * to check (no character and page linked), nothing is drawn.
 */
export function ReadyMark({ state, title, label = true, className = "" }: { state: ReadyState; title?: string; label?: boolean; className?: string }) {
  if (state === "empty") return null;
  const tone = state === "ready" ? "text-ok" : state === "not-ready" ? "text-fg" : "text-fg-subtle";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${tone} ${className}`} title={title}>
      {label ? <span>{READY_LABEL[state]}</span> : null}
      <CheckBox state={readyCheck(state)} title={title ?? READY_LABEL[state]} />
    </span>
  );
}

/** One character's state and why, in a line. */
export function seatLine(seat: SeatReading): string {
  if (seat.problem) return PROBLEM_WORDS[seat.problem];
  if (seat.lost.length > 0) return `No longer in Wizard's Wardrobe: ${seat.lost.join(", ")}.`;
  return readinessLine(seat.readiness);
}

export function seatState(seat: SeatReading): ReadyState {
  if (seat.problem === "not-linked" || seat.problem === "no-setups") return "empty";
  return seat.problem || seat.readiness.state === "empty" ? "unknown" : seat.readiness.state;
}

function Piece({ piece }: { piece: PlacedPiece }) {
  const here = piece.place === "worn" || piece.place === "bag";
  const byName = piece.holder?.by === "name";
  return (
    <li className="flex min-w-0 items-center gap-2.5 py-1.5">
      <GameIcon name={piece.name || piece.slot} icon={piece.icon ?? undefined} size={28} />
      <span className="min-w-0 flex-1">
        <span className={`block text-[13px] leading-snug ${piece.quality ? qualityText(piece.quality) : "text-fg"}`}>{piece.name || piece.slot}</span>
        <span className="block text-[12px] leading-snug text-fg-subtle">
          {piece.slot}
          {piece.trait ? `, ${piece.trait}` : ""}
        </span>
      </span>
      <span className={`max-w-[56%] shrink-0 text-right text-[12px] leading-snug ${here ? "text-fg-subtle" : "text-fg"}`} title={byName ? "An item of this name and trait is there. That character's save has no item ids yet (Nirnside Snapshot 0.9.60 adds them)." : undefined}>
        {pieceWhere(piece)}
        {byName ? <span className="whitespace-nowrap text-fg-subtle"> (by name)</span> : null}
      </span>
      <CheckBox state={here ? "done" : piece.place == null ? "unknown" : "open"} title={pieceWhere(piece)} />
    </li>
  );
}

/**
 * A page's gear, each item once: what is not on the character first, each
 * with where it is; what is on it folded away under its count.
 */
export function PieceList({ readiness }: { readiness: Readiness }) {
  const missing = readiness.pieces.filter((p) => p.place !== "worn" && p.place !== "bag");
  const here = readiness.pieces.filter((p) => p.place === "worn" || p.place === "bag");
  if (readiness.pieces.length === 0) return null;
  const nowhere = missing.some((p) => p.place === "elsewhere" && !p.holder);
  return (
    <div className="min-w-0">
      {missing.length > 0 ? (
        <ul className="divide-y divide-border/40">
          {missing.map((p) => (
            <Piece key={p.key} piece={p} />
          ))}
        </ul>
      ) : null}
      {nowhere ? <p className="mt-1 text-[12px] leading-relaxed text-fg-subtle">A piece on no character may be in a guild bank or a house chest; Nirnside never reads those.</p> : null}
      {here.length > 0 ? (
        <details className="group mt-1">
          <summary className="cursor-pointer list-none py-1 text-[13px] text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show the {here.length} on the character</span>
            <span className="hidden group-open:inline">Hide the {here.length} on the character</span>
          </summary>
          <ul className="divide-y divide-border/40">
            {here.map((p) => (
              <Piece key={p.key} piece={p} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
