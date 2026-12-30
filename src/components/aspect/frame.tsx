"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PartyMember } from "@/components/party/types";
import type { LinesShown } from "@/lib/aspect/lines";
import type { OfficialRoleId } from "@/lib/roles/types";

/**
 * What a character's stage needs from the look around it (character-bar.tsx):
 * the roster, the role the player gave each character, whether the
 * drifting effects are on, and how borrowed skill lines are shown. A look that carries the stage gives it once, in
 * its layout: Aspect through its shell, Prism beside Aether's.
 */
export interface AspectFrame {
  members: PartyMember[];
  /** characterId → which of Nirnside's own roles the player gave them first (lib/db/roles.ts). */
  roles: Record<string, OfficialRoleId>;
  /** The drifting effects, as the player set them (Settings, `aspectAmbient`). */
  ambient: boolean;
  /** How a character who plays borrowed skill lines is drawn, as the player set it (Settings, "Borrowed skill lines"). */
  lines: LinesShown;
}
const FrameContext = createContext<AspectFrame>({ members: [], roles: {}, ambient: true, lines: "class" });

export function useAspectFrame(): AspectFrame {
  return useContext(FrameContext);
}

export function AspectFrameProvider({ members, roles, ambient, lines, children }: AspectFrame & { children: ReactNode }) {
  const frame = useMemo<AspectFrame>(() => ({ members, roles, ambient, lines }), [members, roles, ambient, lines]);
  return <FrameContext.Provider value={frame}>{children}</FrameContext.Provider>;
}
