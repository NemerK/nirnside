import type { ItemQuality, WardrobeSetup } from "../snapshot/schema";

/**
 * Is a Wizard's Wardrobe setup's gear on the character?
 *
 * A setup is a plan (principle 7), so this never says what a character
 * wears. It answers one question about the plan: could the character put
 * it on right now, with what it carries?
 *
 * Sources, best first:
 *  - `id`: Wizard's Wardrobe keeps each piece's unique id
 *    (`Id64ToString(GetItemUniqueId(BAG_WORN, slot))`, WW.SaveGear in
 *    WizardsWardrobe.lua) and finds the piece again by that id before it
 *    equips a setup (WW.GetItemLocation scans BAG_WORN and BAG_BACKPACK;
 *    WWB.ScanBank scans BAG_BANK and BAG_SUBSCRIBER_BANK). Nirnside
 *    Snapshot 0.9.59+ does the same lookup at logout and saves the answer
 *    on the piece as `where`. Source read: github.com/nicokimmel/wizardswardrobe
 *    at 6dc18bd (29 January 2026).
 *  - `name`: saves from before 0.9.59 carry no `where`. The piece is then
 *    looked for among the items the same save listed, by name and trait.
 *    That finds an item like it, not that very item, so an answer by name
 *    is shown as such. Quality is left out of the match on purpose: WW's
 *    link is from the day the setup was saved, and a piece improved since
 *    is still the same piece.
 *
 * Where a missing piece is: a piece that is not on its character and not
 * in the bank is looked for on the other characters, among the gear each
 * one's own latest save listed. By the unique id when that save carries
 * ids (Snapshot 0.9.60+ puts `GetItemUniqueId` on every gear item), else
 * by name and trait. Found nowhere, it is said to be on no character:
 * guild banks and house storage are never read, so it may be there.
 *
 * Not encoded: whether the character has bag room to swap, or whether a
 * piece in the bank can be reached (WW withdraws at a bank only). A piece
 * in the bank is reported as in the bank, and the setup as not ready.
 */

export type GearPlace = "worn" | "bag" | "bank" | "elsewhere";

/** An item the character carries, or one in the account's bank. */
export interface HeldGear {
  name: string;
  trait: string | null;
  place: "worn" | "bag" | "bank";
  /** The item's unique id, on saves that carry it (0.9.60+). */
  uid?: string | null;
}

/** A piece of gear another character carries, as that character's latest save has it. */
export interface OtherGear {
  owner: string;
  name: string;
  trait: string | null;
  place: "worn" | "bag";
  uid?: string | null;
}

/** Who else holds a piece that is not on its character. */
export interface PieceHolder {
  name: string;
  place: "worn" | "bag";
  by: "id" | "name";
}

export interface PlacedPiece {
  /** The same for one item across setups: its unique id, or slot, name and trait. */
  key: string;
  slot: string;
  name: string;
  icon: string | null;
  setName: string | null;
  trait: string | null;
  quality: ItemQuality | null;
  mythic: boolean;
  /** Where it is, or null when no save says. */
  place: GearPlace | null;
  /** How it was found: by the game's unique id, or by name and trait. */
  by: "id" | "name" | null;
  /** For a piece that is elsewhere: the other character that has it, when one does. */
  holder: PieceHolder | null;
}

type SetupGear = WardrobeSetup["gear"];

function nameKey(name: string, trait: string | null | undefined): string {
  return `${name.trim().toLowerCase()}|${(trait ?? "").trim().toLowerCase()}`;
}

/**
 * Each piece of one setup with where it is. `held` is what the character
 * carries plus the bank, for saves that do not say where a piece is; pass
 * null when that is not known either. `others` is the gear on the other
 * characters, to say who has a piece that is elsewhere.
 */
export function placeSetupGear(gear: SetupGear, held: HeldGear[] | null, others: OtherGear[] = []): PlacedPiece[] {
  const heldById = new Map<string, HeldGear>();
  for (const item of held ?? []) if (item.uid) heldById.set(item.uid, item);
  // Looked through only when a piece turns out to be elsewhere.
  const holderOf = (piece: SetupGear[number]): PieceHolder | null => {
    const same = piece.uid ? others.find((o) => o.uid === piece.uid) : undefined;
    if (same) return { name: same.owner, place: same.place, by: "id" };
    const k = nameKey(piece.name, piece.trait);
    const like = others.find((o) => nameKey(o.name, o.trait) === k);
    return like ? { name: like.owner, place: like.place, by: "name" } : null;
  };

  // Two rings of one name need two rings: each held item answers for one piece.
  const here = new Map<string, number>();
  const bank = new Map<string, number>();
  for (const item of held ?? []) {
    const pile = item.place === "bank" ? bank : here;
    const k = nameKey(item.name, item.trait);
    pile.set(k, (pile.get(k) ?? 0) + 1);
  }
  const take = (pile: Map<string, number>, k: string) => {
    const left = pile.get(k) ?? 0;
    if (left <= 0) return false;
    pile.set(k, left - 1);
    return true;
  };

  return gear.map((piece) => {
    const base = {
      key: piece.uid ? `id:${piece.uid}` : `${piece.slot}|${nameKey(piece.name, piece.trait)}`,
      slot: piece.slot,
      name: piece.name,
      icon: piece.icon ?? null,
      setName: piece.setName ?? null,
      trait: piece.trait ?? null,
      quality: piece.quality ?? null,
      mythic: piece.mythic,
    };
    if (piece.where) return { ...base, place: piece.where, by: "id" as const, holder: piece.where === "elsewhere" ? holderOf(piece) : null };
    // The save lists this very item among what the character holds.
    const mine = piece.uid ? heldById.get(piece.uid) : undefined;
    if (mine) return { ...base, place: mine.place, by: "id" as const, holder: null };
    if (!held) return { ...base, place: null, by: null, holder: null };
    const k = nameKey(piece.name, piece.trait);
    const place: GearPlace = take(here, k) ? "bag" : take(bank, k) ? "bank" : "elsewhere";
    return { ...base, place, by: "name" as const, holder: place === "elsewhere" ? holderOf(piece) : null };
  });
}

export type ReadyState = "ready" | "not-ready" | "unknown" | "empty";

export interface Readiness {
  state: ReadyState;
  /** How the pieces were found; "name" as soon as one of them was. */
  by: "id" | "name" | null;
  /** Each item once, however many setups use it; what is missing first. */
  pieces: PlacedPiece[];
  /** Worn or in the bag. */
  here: number;
  bank: number;
  elsewhere: number;
  unknown: number;
}

const PLACE_ORDER: Record<string, number> = { elsewhere: 0, bank: 1, unknown: 2, bag: 3, worn: 4 };

/**
 * Several setups together (a page, or the ones picked for a raid): ready
 * when every piece any of them needs is worn or in the bag.
 */
export function readReadiness(setups: PlacedPiece[][]): Readiness {
  const seen = new Map<string, PlacedPiece>();
  for (const pieces of setups) {
    for (const piece of pieces) {
      const had = seen.get(piece.key);
      // The same item in two setups is one item; by name, the worse answer stands.
      if (!had || PLACE_ORDER[piece.place ?? "unknown"] < PLACE_ORDER[had.place ?? "unknown"]) seen.set(piece.key, piece);
    }
  }
  const pieces = [...seen.values()];
  const count = (test: (p: PlacedPiece) => boolean) => pieces.filter(test).length;
  const here = count((p) => p.place === "worn" || p.place === "bag");
  const bank = count((p) => p.place === "bank");
  const elsewhere = count((p) => p.place === "elsewhere");
  const unknown = count((p) => p.place == null);
  const order = new Map(pieces.map((p, i) => [p, i]));
  pieces.sort((a, b) => PLACE_ORDER[a.place ?? "unknown"] - PLACE_ORDER[b.place ?? "unknown"] || order.get(a)! - order.get(b)!);
  const state: ReadyState = pieces.length === 0 ? "empty" : bank + elsewhere > 0 ? "not-ready" : unknown > 0 ? "unknown" : "ready";
  const by = pieces.some((p) => p.by === "name") ? "name" : pieces.some((p) => p.by === "id") ? "id" : null;
  return { state, by, pieces, here, bank, elsewhere, unknown };
}

/** In a few words, for a title or a line under a name. */
export function readinessLine(r: Readiness): string {
  if (r.state === "empty") return "No gear in the setup";
  if (r.state === "ready") return `All ${r.pieces.length} pieces on the character`;
  const parts: string[] = [];
  if (r.elsewhere) parts.push(`${r.elsewhere} not on this character`);
  if (r.bank) parts.push(`${r.bank} in the bank`);
  if (r.unknown) parts.push(`${r.unknown} not read yet`);
  return `${parts.join(", ")} (of ${r.pieces.length})`;
}
