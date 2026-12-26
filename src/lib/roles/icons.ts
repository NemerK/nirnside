/**
 * The icons a role can carry (owner, December 2026: "allow me to assign
 * icons to roles… an assortment befitting the game: heavy armor for a tank,
 * dual wield swords for a damage dealer, and so on").
 *
 * A role is the player's own label, so its icon is the player's choice and
 * nothing here is a fact about the game. The pictures are drawn for
 * Nirnside (`components/role-icon.tsx`): plain shapes of things any
 * fantasy game has (a helm, a bow, a chalice). None is the game's artwork,
 * and none is fetched from anywhere.
 *
 * An id is kept on the role. Never rename or remove one that has shipped:
 * a role holding an id no longer listed shows its color dot again.
 */

export const ROLE_ICON_GROUPS = ["Tank", "Damage", "Healer", "Support", "Trades and travels", "Marks"] as const;
export type RoleIconGroup = (typeof ROLE_ICON_GROUPS)[number];

export const ROLE_ICONS = [
  // Tank
  { id: "heavy-helm", label: "Heavy helm", group: "Tank" },
  { id: "tower-shield", label: "Tower shield", group: "Tank" },
  { id: "sword-and-shield", label: "Sword and shield", group: "Tank" },
  { id: "cuirass", label: "Heavy cuirass", group: "Tank" },
  { id: "horned-helm", label: "Horned helm", group: "Tank" },
  { id: "bulwark", label: "Bulwark", group: "Tank" },
  // Damage
  { id: "dual-blades", label: "Dual wield", group: "Damage" },
  { id: "greatsword", label: "Greatsword", group: "Damage" },
  { id: "battle-axe", label: "Battle axe", group: "Damage" },
  { id: "bow", label: "Bow", group: "Damage" },
  { id: "dagger", label: "Dagger", group: "Damage" },
  { id: "flame-staff", label: "Flame staff", group: "Damage" },
  { id: "lightning", label: "Lightning", group: "Damage" },
  { id: "frost", label: "Frost", group: "Damage" },
  { id: "tome", label: "Spell tome", group: "Damage" },
  { id: "skull", label: "Skull", group: "Damage" },
  { id: "claws", label: "Claws", group: "Damage" },
  // Healer
  { id: "healing-staff", label: "Restoration staff", group: "Healer" },
  { id: "mending-heart", label: "Mending heart", group: "Healer" },
  { id: "chalice", label: "Chalice", group: "Healer" },
  { id: "sprout", label: "Sprout", group: "Healer" },
  { id: "sun", label: "Sun", group: "Healer" },
  { id: "droplet", label: "Spring water", group: "Healer" },
  // Support
  { id: "war-horn", label: "War horn", group: "Support" },
  { id: "banner", label: "Standard", group: "Support" },
  { id: "ward", label: "Ward", group: "Support" },
  { id: "brazier", label: "Brazier", group: "Support" },
  // Trades and travels
  { id: "hammer-anvil", label: "Hammer and anvil", group: "Trades and travels" },
  { id: "flask", label: "Alchemist's flask", group: "Trades and travels" },
  { id: "pickaxe", label: "Pickaxe", group: "Trades and travels" },
  { id: "quill", label: "Quill", group: "Trades and travels" },
  { id: "fish-hook", label: "Fishing hook", group: "Trades and travels" },
  { id: "coin-purse", label: "Coin purse", group: "Trades and travels" },
  { id: "chest", label: "Chest", group: "Trades and travels" },
  { id: "compass", label: "Compass", group: "Trades and travels" },
  { id: "horseshoe", label: "Horseshoe", group: "Trades and travels" },
  // Marks
  { id: "crown", label: "Crown", group: "Marks" },
  { id: "star", label: "Star", group: "Marks" },
  { id: "mask", label: "Mask", group: "Marks" },
  { id: "moon", label: "Moon", group: "Marks" },
  { id: "bat", label: "Bat", group: "Marks" },
] as const satisfies readonly { id: string; label: string; group: RoleIconGroup }[];

export type RoleIconId = (typeof ROLE_ICONS)[number]["id"];

const BY_ID = new Map<string, (typeof ROLE_ICONS)[number]>(ROLE_ICONS.map((i) => [i.id, i]));

/** The icon under this id, or null: nothing kept, or an id this version does not draw. */
export function roleIcon(id: string | null | undefined): (typeof ROLE_ICONS)[number] | null {
  return id ? (BY_ID.get(id) ?? null) : null;
}

/** The icons of a group, in their listed order. */
export function roleIconsIn(group: RoleIconGroup): (typeof ROLE_ICONS)[number][] {
  return ROLE_ICONS.filter((i) => i.group === group);
}

/**
 * An icon to offer first for a role by its name. Only an offer: a role has
 * no icon until the player picks one (or takes a suggested role, which
 * comes with its own).
 */
const BY_NAME: [RegExp, RoleIconId][] = [
  [/\boff[\s-]?tank\b|\bot\b/i, "sword-and-shield"],
  [/\btank/i, "heavy-helm"],
  [/\bheal/i, "healing-staff"],
  [/\b(dps|dd|damage|dealer)\b/i, "dual-blades"],
  [/\b(support|buff)/i, "war-horn"],
  [/\b(craft|smith)/i, "hammer-anvil"],
  [/\b(bank|mule|storage)/i, "chest"],
  [/\b(trad|merchant|gold)/i, "coin-purse"],
  [/\b(thie|steal|rogue)/i, "mask"],
  [/\b(pvp|cyrodiil|emperor)/i, "crown"],
  [/\b(fish|angl)/i, "fish-hook"],
  [/\b(gather|farm|harvest)/i, "pickaxe"],
  [/\bvamp/i, "bat"],
  [/\b(were|wolf)/i, "claws"],
];

export function suggestedRoleIcon(name: string): RoleIconId | null {
  for (const [re, id] of BY_NAME) if (re.test(name)) return id;
  return null;
}
