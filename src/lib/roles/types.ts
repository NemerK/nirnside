import type { RoleIconId } from "./icons";

export interface Role {
  id: string;
  name: string;
  color: string;
  /** One of `ROLE_ICONS` (roles/icons.ts), picked by the player; null until then. */
  icon: string | null;
  sortOrder: number;
}

/** characterId → one or more role ids. Survives snapshot re-imports. */
export type RoleAssignments = Record<string, string[]>;

export interface CharacterFilters {
  /** Matches name, class, race, or assigned role name. */
  q?: string;
  className?: string;
  race?: string;
  alliance?: string;
  /** Role id, or "none" for unassigned. */
  role?: string;
}

export const ROLE_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export const SUGGESTED_ROLES: { name: string; color: string; icon: RoleIconId }[] = [
  { name: "Tank", color: "#3f7fd6", icon: "heavy-helm" },
  { name: "Healer", color: "#4ba36a", icon: "healing-staff" },
  { name: "DPS", color: "#c0453b", icon: "dual-blades" },
  { name: "Crafter", color: "#c8a35a", icon: "hammer-anvil" },
];
