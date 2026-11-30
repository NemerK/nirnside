import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import type { Character } from "./schema";
import { loadSnapshotFromFile } from "./load";
import { accountWallet, archivedCharacters, liveCharacters } from "./roster";

function char(partial: Partial<Character> & { id: string; name: string }): Character {
  return {
    class: "Nightblade",
    race: "Khajiit",
    alliance: "Aldmeri Dominion",
    gender: null,
    level: 50,
    championPoints: 0,
    mundus: null,
    attributes: {},
    vampire: { isVampire: false, stage: 0 },
    werewolf: { isWerewolf: false },
    classMastery: false,
    classMasteries: [],
    skillLines: [],
    champion: [],
    equipped: [],
    companions: [],
    scribingScripts: [],
    research: { crafts: [] },
    motifs: [],
    recipeLists: [],
    lastSeen: 1,
    gold: 0,
    telVar: 0,
    alliancePoints: 0,
    dailies: null,
    archivedAt: null,
    wardrobe: null,
    ...partial,
  };
}

describe("roster gold and archive", () => {
  it("keeps deleted characters out of the live roster", () => {
    const all = [
      char({ id: "a", name: "Alive", gold: 44000 }),
      char({ id: "b", name: "Gone", gold: 12, archivedAt: 99 }),
    ];
    assert.deepEqual(
      liveCharacters(all).map((c) => c.id),
      ["a"],
    );
    assert.deepEqual(
      archivedCharacters(all).map((c) => c.id),
      ["b"],
    );
  });

  it("sums live character wallets plus bank instead of last-logout gold", () => {
    const characters = [
      char({ id: "a", name: "Rich", gold: 44000 }),
      char({ id: "b", name: "Broke", gold: 0 }),
      char({ id: "c", name: "Deleted", gold: 999999, archivedAt: 1 }),
    ];
    assert.equal(accountWallet(characters, { gold: 0, currencies: { bankGold: 1000 } }).gold.total, 45000);
  });

  it("falls back to legacy account gold when no per-character wallets exist yet", () => {
    const characters = [char({ id: "a", name: "Old", gold: 0 })];
    const gold = accountWallet(characters, { gold: 44000, currencies: { bankGold: 0 } }).gold;
    assert.equal(gold.total, 44000);
    assert.equal(gold.legacy, true);
  });

  it("reports wallet and bank parts separately for the account total", () => {
    const characters = [
      char({ id: "a", name: "Rich", gold: 44000 }),
      char({ id: "b", name: "Broke", gold: 0 }),
    ];
    const gold = accountWallet(characters, { gold: 99, currencies: { bankGold: 1000 } }).gold;
    assert.deepEqual([gold.wallets, gold.bank, gold.total, gold.legacy], [44000, 1000, 45000, false]);
  });

  it("sample snapshot sums live wallets plus bank and keeps the deleted toon in archive", () => {
    const snap = loadSnapshotFromFile(resolve("data/sample/Nirnside.lua"));
    assert.equal(liveCharacters(snap.characters).length, 3);
    assert.equal(archivedCharacters(snap.archivedCharacters).length, 1);
    assert.equal(archivedCharacters(snap.archivedCharacters)[0].name, "Whispers-of-Moon");
    const wallet = accountWallet([...snap.characters, ...snap.archivedCharacters], { gold: snap.gold, currencies: snap.currencies });
    assert.equal(wallet.gold.total, 4218764);
    assert.equal(wallet.gold.bank, 500000);
    assert.ok(snap.items.some((it) => it.ownerCharacter === "Whispers-of-Moon"));
    assert.equal(wallet.telVar.total, 15230);
    assert.equal(snap.currencies.alliancePoints, 402118);
    assert.equal(snap.currencies.tradeBars, 11156);
    assert.equal(snap.currencies.tomePoints, 4923);
    assert.equal(wallet.alliancePoints.total, 402118);
    assert.equal(snap.houses.length, 6);
    assert.equal(snap.houses.filter((h) => h.primary).length, 1);
    assert.equal(snap.houses.find((h) => h.primary)?.name, "Grand Psijic Villa");
    const sings = snap.characters.find((c) => c.name === "Sings-With-Shadows");
    assert.equal(sings?.dailies?.randomNormal.status, "cooldown");
    assert.equal(sings?.dailies?.pledges.find((p) => p.giver === "maj")?.dungeon, "Fungal Grotto I");
    const baker = snap.characters.find((c) => c.name === "Bakes-Sweet-Rolls");
    assert.equal(baker?.dailies ?? null, null);
    assert.ok((sings?.research.crafts.length ?? 0) > 0);
    assert.ok((sings?.motifs.length ?? 0) > 0);
    assert.ok((sings?.recipeLists.length ?? 0) > 0);
    assert.ok(snap.outfitStyles.some((c) => c.groups.some((g) => g.styles.length > 0)));
  });

  it("sums live Tel Var instead of last-logout Tel Var", () => {
    const characters = [
      char({ id: "a", name: "Rich", telVar: 100 }),
      char({ id: "b", name: "Broke", telVar: 20 }),
      char({ id: "c", name: "Deleted", telVar: 9999, archivedAt: 1 }),
    ];
    assert.equal(accountWallet(characters, { currencies: { telVar: 1 } }).telVar.total, 120);
  });

  it("sums live Alliance Points instead of the account-location zero", () => {
    const characters = [
      char({ id: "a", name: "PvP", alliancePoints: 80000 }),
      char({ id: "b", name: "PvE", alliancePoints: 150 }),
      char({ id: "c", name: "Deleted", alliancePoints: 999999, archivedAt: 1 }),
    ];
    assert.equal(accountWallet(characters, { currencies: { alliancePoints: 0 } }).alliancePoints.total, 80150);
  });

  it("adds what the bank holds of every carried currency, and each character's vouchers", () => {
    const characters = [
      char({ id: "a", name: "Crafter", alliancePoints: 100, wallet: { gold: 5, telVar: 7, alliancePoints: 100, writVouchers: 320 } }),
      char({ id: "b", name: "Alt", alliancePoints: 50, wallet: { gold: 0, telVar: 0, alliancePoints: 50, writVouchers: 40 } }),
      char({ id: "c", name: "Deleted", wallet: { writVouchers: 9999 }, archivedAt: 1 }),
    ];
    const wallet = accountWallet(characters, {
      currencies: { writVouchers: 0 },
      bankCurrencies: { gold: 1000, telVar: 30, alliancePoints: 2000, writVouchers: 600 },
    });
    assert.deepEqual([wallet.writVouchers.wallets, wallet.writVouchers.bank, wallet.writVouchers.total], [360, 600, 960]);
    assert.equal(wallet.alliancePoints.total, 2150);
    assert.equal(wallet.telVar.total, 37);
    assert.equal(wallet.gold.total, 1005);
  });
});
