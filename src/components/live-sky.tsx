"use client";

import { useEffect, type ReactNode } from "react";
import { DayLine } from "@/components/lorebook/day-line";
import { useNowFrom } from "@/components/live-time";
import { SkyDial, type DialBody } from "@/components/orrery/sky-dial";
import type { OrrerySky } from "@/lib/orrery/events";

/**
 * Orrery's dial and Lorebook's day line with the clock running: the "now"
 * hand and the lit part of the day move on by themselves. What a moment's
 * passing changes in the lists beside them arrives with the frame's redraw.
 */
export function LiveSkyDial({ sky, bodies, children }: { sky: OrrerySky; bodies: DialBody[]; children?: ReactNode }) {
  const now = useNowFrom(sky.now);
  useDialDrawnOnce();
  return (
    <SkyDial sky={{ ...sky, now }} bodies={bodies}>
      {children}
    </SkyDial>
  );
}

/** The dial has drawn itself by now, however many characters stand on it (orrery.css). */
const DIAL_DRAWN_MS = 1200;

/**
 * The dial draws itself once, when the window opens. After that it is
 * simply there: coming back to the page does not play the drawing again,
 * and a dot that a redraw adds does not wait its turn. The mark is on the
 * document, so it lasts as long as the window does.
 */
function useDialDrawnOnce() {
  useEffect(() => {
    const drawn = () => {
      document.documentElement.dataset.dialDrawn = "1";
    };
    const timer = window.setTimeout(drawn, DIAL_DRAWN_MS);
    return () => {
      window.clearTimeout(timer);
      drawn();
    };
  }, []);
}

export function LiveDayLine({ sky }: { sky: OrrerySky }) {
  const now = useNowFrom(sky.now);
  return <DayLine sky={{ ...sky, now }} />;
}
