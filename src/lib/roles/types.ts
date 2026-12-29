import type { RoleIconId } from "./icons";

export interface Role {
  id: string;
  name: string;
  color: string;
  /** One of `ROLE_ICONS` (roles/icons.ts), picked by the player; null until then. */
  icon: string | null;
  sortOrder: number;
  /** Set on Nirnside's own three roles, which every install has and nobody can delete or rename. Null on a role the player made. */
  official?: OfficialRoleId | null;
}

/**
 * Nirnside's own roles (owner, 30 December 2026: "Nirnside should have
 * Tank, Healer, Damage Dealer … as official ranks that cannot be
 * deleted"). They are the three roles the game itself groups by, and a
 * look can give each its own picture of a class (the Aspect look does).
 * Which of them a character plays is still the player's own word: no save
 * says it.
 *
 * `aliases` are the names a role made before this is recognised by, so a
 * player's own "Tank" or "DPS" becomes the official one with its colour,
 * icon, characters and targets kept.
 */
export type OfficialRoleId = "tank" | "healer" | "dd";
export const OFFICIAL_ROLES: readonly { id: OfficialRoleId; name: string; color: string; icon: RoleIconId; aliases: readonly string[] }[] = [
  { id: "tank", name: "Tank", color: "#3f7fd6", icon: "heavy-helm", aliases: ["tank", "tanks"] },
  { id: "healer", name: "Healer", color: "#4ba36a", icon: "healing-staff", aliases: ["healer", "healers", "heal", "heals"] },
  { id: "dd", name: "Damage Dealer", color: "#c0453b", icon: "dual-blades", aliases: ["damage dealer", "damage dealers", "dd", "dps", "damage"] },
];
export const isOfficialRole = (role: Pick<Role, "official">): boolean => role.official != null;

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
  { name: "Crafter", color: "#c8a35a", icon: "hammer-anvil" },
];
