/**
 * Party's navigation, grouped the way Atlas groups it: by whose data it is.
 * Module ids match Setup's on/off switches (lib/modules.ts).
 */

export type PartyIcon =
  | "home"
  | "bag"
  | "layers"
  | "trophy"
  | "calendar"
  | "users"
  | "book"
  | "library"
  | "companion" | "shard" | "raid"
  | "image"
  | "list"
  | "swords"
  | "settings";

export interface PartyNavItem {
  id: string;
  label: string;
  href: string;
  icon: PartyIcon;
  /** Addresses that light this item up (prefixes). */
  match: string[];
  permanent?: boolean;
  /** Hidden only if every listed module is switched off. */
  anyOf?: string[];
}

export interface PartyNavGroup {
  label: string;
  items: PartyNavItem[];
}

export const PARTY_NAV: PartyNavGroup[] = [
  {
    label: "Overview",
    items: [{ id: "home", label: "Profile", href: "/party", icon: "home", match: ["/party"], permanent: true }],
  },
  {
    label: "Account",
    items: [
      { id: "inventory", label: "Inventory", href: "/party/inventory", icon: "bag", match: ["/party/inventory"] },
      {
        id: "collections",
        label: "Collections",
        href: "/party/collections",
        icon: "layers",
        match: ["/party/collections"],
        anyOf: ["stickerbook", "styles", "houses"],
      },
      { id: "achievements", label: "Achievements", href: "/party/achievements", icon: "trophy", match: ["/party/achievements"] },
      { id: "dailies", label: "Dailies", href: "/party/dailies", icon: "calendar", match: ["/party/dailies"] },
      { id: "companions", label: "Companions", href: "/party/companions", icon: "companion", match: ["/party/companions"] },
      { id: "skill-points", label: "Skill points", href: "/party/skill-points", icon: "shard", match: ["/party/skill-points"] },
      { id: "gallery", label: "Gallery", href: "/party/gallery", icon: "image", match: ["/party/gallery"] },
    ],
  },
  {
    label: "Characters",
    items: [
      { id: "characters", label: "Roster", href: "/party/characters", icon: "users", match: ["/party/characters", "/party/c/"] },
      { id: "knowledge", label: "Craft", href: "/party/knowledge", icon: "book", match: ["/party/knowledge"] },
    ],
  },
  {
    label: "Catalog",
    items: [{ id: "encyclopedia", label: "Library", href: "/party/library", icon: "library", match: ["/party/library"] }],
  },
  {
    label: "Planning",
    items: [
      { id: "planner", label: "Planner", href: "/party/planner", icon: "list", match: ["/party/planner"] },
      { id: "builds", label: "Builds", href: "/party/builds", icon: "swords", match: ["/party/builds"] },
      { id: "raids", label: "Calendar", href: "/party/raids", icon: "raid", match: ["/party/raids"] },
    ],
  },
  {
    label: "System",
    items: [{ id: "setup", label: "Settings", href: "/party/setup", icon: "settings", match: ["/party/setup"], permanent: true }],
  },
];

export function navItemVisible(item: PartyNavItem, disabled: Set<string>): boolean {
  if (item.permanent) return true;
  if (item.anyOf?.length) return item.anyOf.some((id) => !disabled.has(id));
  return !disabled.has(item.id);
}

export function navItemActive(item: PartyNavItem, pathname: string): boolean {
  return item.match.some((m) =>
    m === "/party" ? pathname === "/party" : m.endsWith("/") ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`),
  );
}

/** Collections' tabs. */
export const COLLECTION_TABS = [
  { id: "sets", label: "Set collection" },
  { id: "styles", label: "Outfit styles" },
  { id: "collectibles", label: "Mounts, pets and more" },
  { id: "houses", label: "Houses" },
] as const;
export type CollectionTab = (typeof COLLECTION_TABS)[number]["id"];

/** The line under the Collections heading, per tab; one copy for every look. */
export const COLLECTION_LEAD: Record<CollectionTab, string> = {
  sets: "Set pieces and mythics collected on the account.",
  styles: "Outfit styles filed as the game's outfit window files them: armor or weapon, the slot, then the game's own headings, unlocked first.",
  collectibles: "Your Collections window: mounts, pets, costumes, mementos and the rest, unlocked first, with where the game says each comes from. Everything the scan read is in the Library.",
  houses: "Houses this account owns. House banks are never collected.",
};

/** Every section the shared section module renders. */
export type VaultSection = "inventory" | "sets" | "achievements" | "dailies" | "crafting" | "styles" | "houses" | "";
