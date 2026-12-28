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
 *
 * **Everything here is a transform or an opacity, and nothing else**
 * (owner, 29 December 2026: "optimize performance and animations"). Those
 * two the browser moves on its compositor, off the thread the page is
 * drawn on, so a flight stays smooth while the page it is flying to is
 * being built underneath it. A crop that was animated as a clip path was
 * painted again on that thread every frame, and stuttered exactly then.
 * So the crop is two boxes: an outer one that takes the thing's shape (and
 * cuts off what is outside it) and an inner one that undoes the squeeze,
 * frame for frame (`growFrames`). A test holds the frames to that.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A flight, a glide to a neighbour, and the last cross-fade from the picture of a page to the page. */
export const FLIGHT_MS = 480;
export const GLIDE_MS = 440;
export const SETTLE_MS = 140;
/** A page that comes with no flight (a key, the search) still arrives in the direction of its move. */
export const ARRIVE_MS = 360;
/** The camera never dives further than this: past it the picture is only blur. */
export const DIVE_MAX = 3.4;
export const DIVE_MIN = 1.12;
/** A card's corners at rest. */
export const CARD_RADIUS = 22;

const round = (n: number) => Math.round(n * 100) / 100;

/** How hard the spring pulls, over one flight. It is home (within a hundredth) when the flight ends, so nothing waits on a tail nobody sees. */
const PULL = 6;

/** Where the spring is at `t` (0 to 1 of a flight): 0 at the start, 1 at the end, a little past 1 on the way when `damping` is under 1. */
export function springAt(t: number, damping = 0.78): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const wd = PULL * Math.sqrt(Math.max(1e-6, 1 - damping * damping));
  const at = (x: number) => 1 - Math.exp(-damping * PULL * x) * (Math.cos(wd * x) + ((damping * PULL) / wd) * Math.sin(wd * x));
  return at(t) / at(1);
}

/**
 * The spring as an easing: a little past the mark, then home, written as
 * the points of a `linear()` so that the compositor can run it.
 */
export function spring(damping = 0.78, points = 36): string {
  const out: string[] = [];
  for (let i = 0; i <= points; i++) out.push(String(round(springAt(i / points, damping))));
  return `linear(${out.join(", ")})`;
}

/** The spring where the browser can run one, and the nearest curve where it cannot. */
export function springOr(supported: boolean, damping?: number): string {
  return supported ? spring(damping) : "cubic-bezier(0.2, 0.9, 0.25, 1)";
}

export interface GrowFrames {
  /** The card's outer box: it takes the shape of the thing, and cuts off what is outside it. */
  outer: Keyframe[];
  /** The card's inner box: it undoes the outer one's squeeze, so the page keeps its proportions. */
  inner: Keyframe[];
}

/** How many frames a grown card's way is written in. Between two of them the browser goes straight. */
export const GROW_STEPS = 30;

/**
 * A card growing out of `from` to rest (or, with `back`, shrinking into
 * it), frame for frame, the spring already in the frames (play them with a
 * `linear` easing). Both boxes turn about their top left corner.
 *
 * The page keeps its proportions (one scale for both sides) and is cropped
 * to the thing's shape: at the sides when the thing is narrower than the
 * card is, at the foot when it is flatter. Its top is the thing's top, so
 * a heading stays a heading. Only transforms: see the header.
 */
export function growFrames(card: Box, from: Box, back = false, steps = GROW_STEPS): GrowFrames {
  const small = Math.max(from.width / card.width, from.height / card.height, 0.02);
  const outer: Keyframe[] = [];
  const inner: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = back ? 1 - springAt(t) : springAt(t);
    const mix = (a: number, b: number) => a + (b - a) * p;
    const sx = Math.max(0.01, mix(from.width, card.width) / card.width);
    const sy = Math.max(0.01, mix(from.height, card.height) / card.height);
    const page = mix(small, 1);
    // The page stands in the middle of the outer box, as wide as it is at this scale.
    const side = (sx * card.width - card.width * page) / 2 / sx;
    outer.push({ offset: t, transform: `translate(${round(mix(from.left, card.left) - card.left)}px, ${round(mix(from.top, card.top) - card.top)}px) scale(${rnd4(sx)}, ${rnd4(sy)})` });
    inner.push({ offset: t, transform: `translate(${round(side)}px, 0px) scale(${rnd4(page / sx)}, ${rnd4(page / sy)})` });
  }
  return { outer, inner };
}
const rnd4 = (n: number) => Math.round(n * 10000) / 10000;

export interface Dive {
  transform: string;
  /** Where the layer turns about. Set on the layer itself, never in a frame: an origin in a frame takes the flight off the compositor. */
  origin: string;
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
    origin: `${round(cx - layer.left)}px ${round(cy - layer.top)}px`,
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
