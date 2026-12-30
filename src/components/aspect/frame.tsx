"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PartyMember } from "@/components/party/types";
import type { OfficialRoleId } from "@/lib/roles/types";

/**
 * What a character's stage needs from the look around it (character-bar.tsx):
 * the roster, the role the player gave each character, and whether the
 * drifting effects are on. A look that carries the stage gives it once, in
 * its layout: Aspect through its shell, Prism beside Aether's.
 */
export interface AspectFrame {
  members: PartyMember[];
  /** characterId → which of Nirnside's own roles the player gave them first (lib/db/roles.ts). */
  roles: Record<string, OfficialRoleId>;
  /** The drifting effects, as the player set them (Settings, `aspectAmbient`). */
  ambient: boolean;
}
const FrameContext = createContext<AspectFrame>({ members: [], roles: {}, ambient: true });

export function useAspectFrame(): AspectFrame {
  return useContext(FrameContext);
}

export function AspectFrameProvider({ members, roles, ambient, children }: AspectFrame & { children: ReactNode }) {
  const frame = useMemo<AspectFrame>(() => ({ members, roles, ambient }), [members, roles, ambient]);
  return <FrameContext.Provider value={frame}>{children}</FrameContext.Provider>;
}
