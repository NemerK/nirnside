"use client";

import type { ReactNode } from "react";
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
  return (
    <SkyDial sky={{ ...sky, now }} bodies={bodies}>
      {children}
    </SkyDial>
  );
}

export function LiveDayLine({ sky }: { sky: OrrerySky }) {
  const now = useNowFrom(sky.now);
  return <DayLine sky={{ ...sky, now }} />;
}
