import type { SceneKind } from "./scenes";

/**
 * Which scene stands behind which part of the app. Keyed by the first
 * part of the address after the look's root, so the four looks agree.
 */
const BY_AREA: Record<string, SceneKind> = {
  profile: "moons",
  inventory: "hoard",
  items: "hoard",
  collections: "manor",
  stickerbook: "manor",
  houses: "manor",
  achievements: "summit",
  dailies: "road",
  companions: "camp",
  "skill-points": "moons",
  characters: "banners",
  c: "banners",
  roster: "banners",
  craft: "forge",
  crafting: "forge",
  knowledge: "forge",
  library: "tower",
  encyclopedia: "tower",
  planner: "chart",
  goals: "chart",
  builds: "chart",
  raids: "banners",
};

const LOOK_ROOTS = new Set(["party", "orrery", "lorebook", "inkwash"]);

/** The scene for an address; the two moons over the mountains wherever nothing else fits. */
export function sceneFor(pathname: string): SceneKind {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] && LOOK_ROOTS.has(parts[0])) parts.shift();
  // The Library's houses and companions keep the Library's tower, except their own pages.
  if ((parts[0] === "library" || parts[0] === "encyclopedia") && parts[1] === "houses") return "manor";
  if ((parts[0] === "library" || parts[0] === "encyclopedia") && parts[1] === "companions") return "camp";
  return BY_AREA[parts[0] ?? ""] ?? "moons";
}
