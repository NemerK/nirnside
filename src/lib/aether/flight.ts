/**
 * The figures of Aether's flights: where a card stands when it is as small
 * as the thing it grew out of, how far the camera dives into that thing,
 * and the spring everything moves on. Pure, so they can be tested; the
 * engine (components/aether/engine.ts) plays them.
 *
 * Two shapes carry every move (lib/aether/places.ts decides which):
 *
 *  - **grown**: a card is drawn at its full size and shown small, over the
 *    thing it comes out of (a tile on the map, a row, a crest), cropped to
 *    that thing's shape, so it never looks squeezed. Growing is going from
 *    there to rest; shrinking back is the same figures the other way.
 *  - **dived**: what is left behind is not pushed aside, the camera goes
 *    into it: it swells around the thing that was clicked until that thing
 *    would fill the card, and is gone. Coming back out is the same,
 *    reversed. This is what makes it one space.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A flight, a glide to a neighbour, and the last cross-fade from the picture of a page to the page. */
export const FLIGHT_MS = 640;
export const GLIDE_MS = 580;
export const SETTLE_MS = 170;
/** A page that comes with no flight (a key, the search) still arrives in the direction of its move. */
export const ARRIVE_MS = 440;
/** The camera never dives further than this: past it the picture is only blur. */
export const DIVE_MAX = 3.4;
export const DIVE_MIN = 1.12;
/** A card's corners at rest. */
export const CARD_RADIUS = 22;

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * A spring as an easing: critically close to an OS's (a little past the
 * mark, then home), written as the points of a `linear()` so that the
 * compositor can run it. `damping` under 1 overshoots; 1 does not.
 */
export function spring(damping = 0.78, points = 36): string {
  const w = 8;
  const wd = w * Math.sqrt(Math.max(1e-6, 1 - damping * damping));
  const at = (t: number) => 1 - Math.exp(-damping * w * t) * (Math.cos(wd * t) + ((damping * w) / wd) * Math.sin(wd * t));
  const end = at(1);
  const out: string[] = [];
  for (let i = 0; i <= points; i++) out.push(String(round(i === points ? 1 : at(i / points) / end)));
  return `linear(${out.join(", ")})`;
}

/** The spring where the browser can run one, and the nearest curve where it cannot. */
export function springOr(supported: boolean, damping?: number): string {
  return supported ? spring(damping) : "cubic-bezier(0.2, 0.9, 0.25, 1)";
}

export interface Pose {
  transform: string;
  clipPath: string;
}

/** A card at rest: where the stylesheet puts it, whole. */
export function atRest(radius = CARD_RADIUS): Pose {
  return { transform: "translate(0px, 0px) scale(1)", clipPath: `inset(0px 0px 0px 0px round ${radius}px)` };
}

/**
 * A card shown as small as `from`, over it. The card keeps its proportions
 * (one scale for both sides) and is cropped to the thing's shape: at the
 * sides when the thing is narrower than the card is, at the foot when it is
 * flatter. Its top is the thing's top, so a heading stays a heading.
 */
export function grown(card: Box, from: Box, radius = CARD_RADIUS): Pose {
  const s = Math.max(from.width / card.width, from.height / card.height, 0.02);
  const side = Math.max(0, (card.width - from.width / s) / 2);
  const foot = Math.max(0, card.height - from.height / s);
  const x = from.left - card.left - side * s;
  const y = from.top - card.top;
  return {
    transform: `translate(${round(x)}px, ${round(y)}px) scale(${round(s)})`,
    clipPath: `inset(0px ${round(side)}px ${round(foot)}px ${round(side)}px round ${round(radius / s)}px)`,
  };
}

export interface Dive {
  transform: string;
  transformOrigin: string;
  scale: number;
}

/**
 * A layer dived into at `at`: it swells around that thing until the thing
 * would be as wide as the card, and the thing's middle goes to the card's.
 */
export function dived(layer: Box, at: Box, card: Box): Dive {
  const scale = Math.min(DIVE_MAX, Math.max(DIVE_MIN, card.width / Math.max(1, at.width)));
  const cx = at.left + at.width / 2;
  const cy = at.top + at.height / 2;
  const dx = card.left + card.width / 2 - cx;
  const dy = card.top + card.height / 2 - cy;
  // The further the dive, the less of the way the middle has to travel before the layer is gone.
  const pull = scale >= 2 ? 0.6 : 1;
  return {
    transform: `translate(${round(dx * pull)}px, ${round(dy * pull)}px) scale(${round(scale)})`,
    transformOrigin: `${round(cx - layer.left)}px ${round(cy - layer.top)}px`,
    scale,
  };
}

/** The middle of a card, small: where a flight starts when nothing was clicked. */
export function middleOf(card: Box, share = 0.3): Box {
  const width = card.width * share;
  const height = card.height * share;
  return { left: card.left + (card.width - width) / 2, top: card.top + (card.height - height) / 2, width, height };
}

/**
 * The fan: the cards side by side, each laid over the one before as far as
 * it takes for all of them to be on the stage. Gives each card's left edge.
 */
export function fan(count: number, stage: number, card: number, gap = 28): number[] {
  if (count <= 0) return [];
  const room = stage - card;
  const step = count === 1 ? 0 : Math.min(card + gap, Math.max(40, room / (count - 1)));
  const width = card + step * (count - 1);
  const start = Math.max(0, (stage - width) / 2);
  return Array.from({ length: count }, (_, i) => round(start + i * step));
}

/**
 * How small the fan shows a card: small enough that each card shows at
 * least `share` of itself from under the next (the one pointed at comes
 * to the front whole), never larger than `most` (of
 * the card's real size, and of what the window's height allows), and never
 * so small that nothing can be read on it.
 */
export function fanScale(count: number, stage: number, card: number, tall = 1, share = 0.34, most = 0.46, least = 0.22): number {
  const wide = stage / (1 + share * Math.max(0, count - 1)) / Math.max(1, card);
  return round(Math.max(least, Math.min(most, tall, wide)));
}
