import { CheckBox, type CheckState } from "@/components/check-box";
import { GameIcon } from "@/components/game-icon";
import { READY_LABEL, type SeatReading } from "@/lib/game/raids";
import { readinessLine, type PlacedPiece, type Readiness, type ReadyState } from "@/lib/game/setup-ready";
import { qualityText } from "@/lib/format";
import { PLACE_LABEL, PROBLEM_WORDS } from "./words";

export function readyCheck(state: ReadyState): CheckState {
  return state === "ready" ? "done" : state === "not-ready" ? "open" : "unknown";
}

/** Ready or not, as the site's tick box with its word: ticked green is ready, empty is not, dashed is "no save says". */
export function ReadyMark({ state, title, label = true, className = "" }: { state: ReadyState; title?: string; label?: boolean; className?: string }) {
  const tone = state === "ready" ? "text-ok" : state === "not-ready" ? "text-fg" : "text-fg-subtle";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${tone} ${className}`} title={title}>
      {label ? <span>{READY_LABEL[state]}</span> : null}
      <CheckBox state={readyCheck(state)} title={title ?? READY_LABEL[state]} />
    </span>
  );
}

/** One seat's state and why, in a line. */
export function seatLine(seat: SeatReading): string {
  if (seat.problem) return PROBLEM_WORDS[seat.problem];
  if (seat.lost.length > 0) return `No longer in Wizard's Wardrobe: ${seat.lost.join(", ")}.`;
  return readinessLine(seat.readiness);
}

export function seatState(seat: SeatReading): ReadyState {
  return seat.problem || seat.readiness.state === "empty" ? "unknown" : seat.readiness.state;
}

function Piece({ piece }: { piece: PlacedPiece }) {
  const missing = piece.place === "elsewhere" || piece.place === "bank";
  const here = piece.place === "worn" || piece.place === "bag";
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
      <span className={`shrink-0 text-right text-[12px] ${missing ? "text-fg" : "text-fg-subtle"}`}>{PLACE_LABEL[piece.place ?? "unknown"]}</span>
      <CheckBox state={here ? "done" : piece.place == null ? "unknown" : "open"} title={PLACE_LABEL[piece.place ?? "unknown"]} />
    </li>
  );
}

const COLUMNS = "grid grid-cols-1 gap-x-8 @[44rem]:grid-cols-2";

/**
 * A setup's gear, each item once: what is not on the character first and
 * in full, what is on it folded away under its count.
 */
export function PieceList({ readiness }: { readiness: Readiness }) {
  const missing = readiness.pieces.filter((p) => p.place !== "worn" && p.place !== "bag");
  const here = readiness.pieces.filter((p) => p.place === "worn" || p.place === "bag");
  if (readiness.pieces.length === 0) return null;
  return (
    <div className="@container min-w-0">
      {missing.length > 0 ? (
        <ul className={`${COLUMNS} divide-y divide-border/40 @[44rem]:divide-y-0`}>
          {missing.map((p) => (
            <Piece key={p.key} piece={p} />
          ))}
        </ul>
      ) : null}
      {here.length > 0 ? (
        <details className="group mt-1">
          <summary className="cursor-pointer list-none py-1 text-[13px] text-fg-muted hover:text-fg [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show the {here.length} on the character</span>
            <span className="hidden group-open:inline">Hide the {here.length} on the character</span>
          </summary>
          <ul className={COLUMNS}>
            {here.map((p) => (
              <Piece key={p.key} piece={p} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
