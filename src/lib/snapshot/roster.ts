import { carriedTotals, type CarriedKey, type CarriedTotal } from "../game/currencies";
import type { AccountSnapshot, Character } from "./schema";

export function isArchived(c: Character): boolean {
  return c.archivedAt != null && c.archivedAt > 0;
}

export function liveCharacters(chars: Character[]): Character[] {
  return chars.filter((c) => !isArchived(c));
}

export function archivedCharacters(chars: Character[]): Character[] {
  return chars.filter(isArchived);
}

/** Names of deleted characters whose last-known bags should stay out of the live inventory. */
export function archivedOwnerNames(chars: Character[]): Set<string> {
  return new Set(archivedCharacters(chars).map((c) => c.name));
}

export function archivedOwnerIds(chars: Character[]): Set<string> {
  return new Set(archivedCharacters(chars).map((c) => c.id));
}

/**
 * The snapshot without deleted characters. The addon notices a deletion when
 * the game's own character list no longer has the character (it then files
 * it under archivedCharacters), and a deleted character's bags left with it.
 * Older addons kept those bags in the save, so they are dropped here too.
 */
export function withoutDeletedCharacters(snap: AccountSnapshot): { snap: AccountSnapshot; deleted: Character[] } {
  const deleted = [...snap.archivedCharacters, ...archivedCharacters(snap.characters)];
  if (deleted.length === 0) return { snap, deleted };
  const live = liveCharacters(snap.characters);
  const goneIds = new Set(deleted.map((c) => c.id));
  const liveNames = new Set(live.map((c) => c.name));
  const goneNames = new Set(deleted.map((c) => c.name).filter((n) => !liveNames.has(n)));
  const items = snap.items.filter((it) => {
    if (it.ownerCharacterId) return !goneIds.has(it.ownerCharacterId);
    return !(it.ownerCharacter && goneNames.has(it.ownerCharacter));
  });
  return { snap: { ...snap, characters: live, archivedCharacters: [], items }, deleted };
}

export type AccountWallet = Record<CarriedKey, CarriedTotal>;

/** As much of the account's record as the wallet needs. */
export interface WalletAccount {
  /** Older saves: one account figure for gold. */
  gold?: number | null;
  currencies?: Record<string, number> | null;
  /** What the bank holds, by currency key (Snapshot 0.9.53+). */
  bankCurrencies?: Record<string, number> | null;
}

/**
 * The account's gold, Tel Var, Alliance Points and Writ Vouchers: every
 * living character's own amount as of its last save, plus the bank's
 * (`carriedTotals`). Deleted characters are left out. This is the one
 * place pages get these totals, so they never show "whoever saved last".
 */
export function accountWallet(characters: Character[], account: WalletAccount | null | undefined): AccountWallet {
  const c = account?.currencies ?? {};
  return carriedTotals(liveCharacters(characters), account?.bankCurrencies, {
    gold: account?.gold,
    bankGold: c.bankGold,
    telVar: c.telVar,
    alliancePoints: c.alliancePoints ?? c.alliancePoint,
    writVouchers: c.writVouchers ?? c.writVoucher,
  });
}
