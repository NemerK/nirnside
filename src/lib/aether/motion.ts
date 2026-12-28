/**
 * How Aether's own two movements go (the rest is the app's:
 * lib/ui/motion.ts). Pure, so the figures can be tested; the shell runs
 * them (components/aether/shell.tsx).
 *
 *  - A window opens out of its app's icon in the dock: it grows from that
 *    point, as a window does from its icon on any desktop.
 *  - The desktop's widgets arrive a beat apart when you come back to it.
 */
import { MOTION } from "@/lib/ui/motion";

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Movement {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
}

/** How long a window takes to open, and how small it starts. */
export const WINDOW_MS = 340;
export const WINDOW_FROM = 0.88;

/**
 * A window opening. It grows from the middle of its icon; with no icon to
 * be found (a page no app owns), from the middle of its own foot.
 * Nothing is held afterwards: the window is as the stylesheet draws it.
 */
export function windowOpening(win: Box, icon: Box | null): Movement {
  const x = icon ? icon.left + icon.width / 2 - win.left : win.width / 2;
  const y = icon ? icon.top + icon.height / 2 - win.top : win.height;
  const origin = `${Math.round(x)}px ${Math.round(y)}px`;
  return {
    keyframes: [
      { opacity: 0, scale: String(WINDOW_FROM), transformOrigin: origin },
      { opacity: 1, scale: "1", transformOrigin: origin },
    ],
    options: { duration: WINDOW_MS, easing: MOTION.ease },
  };
}

/** One widget arriving on the desktop: the `index`-th, a beat after the one before, up to the app's own number of beats. */
export function widgetArrival(index: number): Movement {
  return {
    keyframes: [
      { opacity: 0, scale: "0.94", translate: `0 ${MOTION.risePx}px` },
      { opacity: 1, scale: "1", translate: "0 0" },
    ],
    options: { duration: MOTION.riseMs, delay: Math.min(Math.max(index, 0), MOTION.beats + 3) * 35, easing: MOTION.ease, fill: "backwards" },
  };
}
