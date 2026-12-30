/** A destination the Party navigation and search can open. */
export interface PartyLink {
  id: string;
  label: string;
  href: string;
  blurb: string;
}

/** The slice of a character the party band and search need. */
export interface PartyMember {
  id: string;
  name: string;
  className: string;
  race: string;
  /** The character's alliance, for heraldry. */
  alliance?: string;
  level: number;
  championPoints: number;
  /** Null until this character has logged out with the addon installed. */
  lastSeen: number | null;
  vampireStage: number;
  werewolf: boolean;
  /** In-game class crest texture path, when known. */
  crest: string | null;
  /**
   * The class lines their save shows equipped, for a character who plays borrowed ones (subclassing;
   * game/classes.ts `equippedClassLines`): their own and the borrowed, by the game's names. Absent for a
   * character playing their own three, and where the save does not say.
   */
  classLines?: { own: string[]; borrowed: string[] };
}

export interface PartyAccount {
  displayName: string;
  region: string;
  esoPlus: boolean;
  lastSnapshot: number;
}
