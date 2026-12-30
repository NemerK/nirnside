/**
 * What a look's frame needs on every page: the account line and the light
 * roster (every look's layout reads it). Never throws: a missing or
 * empty database gives an empty frame.
 */
import type { PartyAccount, PartyMember } from "@/components/party/types";
import { getBorrowedClassLines } from "@/lib/db/class-lines";
import { getAccount, getCharacters } from "@/lib/db/queries";
import { classIcon } from "@/lib/classes";
import { applyRosterOrder, getRosterOrder } from "@/lib/roster/order";
import { getDisabledModules } from "@/lib/modules";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function shellFrame(): { account: PartyAccount | null; members: PartyMember[]; disabled: string[] } {
  const a = safe(() => getAccount(), null);
  const account: PartyAccount | null = a
    ? { displayName: a.displayName, region: a.region, esoPlus: a.esoPlus, lastSnapshot: a.lastSnapshot }
    : null;
  const borrowed = a ? safe(() => getBorrowedClassLines(), new Map<string, { own: string[]; borrowed: string[] }>()) : new Map<string, { own: string[]; borrowed: string[] }>();
  const members: PartyMember[] = a
    ? safe(
        () =>
          applyRosterOrder(getCharacters(), getRosterOrder()).map((c) => ({
            id: c.id,
            name: c.name,
            className: c.class,
            race: c.race,
            alliance: c.alliance,
            level: c.level,
            championPoints: c.championPoints,
            lastSeen: c.lastSeen,
            vampireStage: c.vampire.isVampire ? c.vampire.stage || 1 : 0,
            werewolf: c.werewolf.isWerewolf,
            crest: classIcon(c.class) ?? null,
            classLines: borrowed.get(c.id),
          })),
        [],
      )
    : [];
  return { account, members, disabled: safe(() => getDisabledModules(), []) };
}
