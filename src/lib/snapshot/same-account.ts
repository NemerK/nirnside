/**
 * Is a save from the account Nirnside already holds?
 *
 * Nirnside holds one account. Most of it is replaced by each import, but a
 * few things are kept and only ever added to, because the game stops saying
 * them: an achievement one character earned (Maelstrom Arena's are still
 * each character's own) and the ranks that rose between saves. Kept things
 * must not cross to another account, so an import asks this first and
 * forgets them when the answer is no.
 *
 * An account is its @name on one megaserver: the same @name on EU and on
 * NA are two accounts with their own characters and achievements. A save
 * with no name yet ("@unknown", the addon's placeholder) says nothing, and
 * is treated as the same account rather than as a reason to forget.
 */
export interface AccountKey {
  displayName?: string | null;
  region?: string | null;
}

const known = (name: string | null | undefined): name is string => !!name && name.trim() !== "" && name.trim().toLowerCase() !== "@unknown";

export function sameAccount(held: AccountKey | null | undefined, incoming: AccountKey): boolean {
  if (!held || !known(held.displayName) || !known(incoming.displayName)) return true;
  if (held.displayName.trim().toLowerCase() !== incoming.displayName.trim().toLowerCase()) return false;
  const a = held.region?.trim().toUpperCase();
  const b = incoming.region?.trim().toUpperCase();
  return !a || !b || a === b;
}
