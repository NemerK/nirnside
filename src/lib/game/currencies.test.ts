import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canonicalizeCurrencies, carriedAmount, carriedTotals, walletEntries, withCarriedTotals } from "./currencies";

describe("walletEntries", () => {
  it("keeps in-game order and always shows AP / transmutes / keys / writs", () => {
    const rows = walletEntries({
      writVouchers: 6640,
      alliancePoints: 402118,
      transmuteCrystals: 812,
      undauntedKeys: 21,
      eventTickets: 0,
      crowns: 0,
    });
    assert.deepEqual(
      rows.map((r) => r.key),
      ["alliancePoints", "transmuteCrystals", "undauntedKeys", "writVouchers"],
    );
    assert.equal(rows[0].amount, 402118);
  });

  it("hides bankGold and telVar (those belong on the character table)", () => {
    const rows = walletEntries({
      bankGold: 500000,
      telVar: 15230,
      alliancePoints: 1,
      transmuteCrystals: 0,
      undauntedKeys: 0,
      writVouchers: 0,
    });
    assert.equal(
      rows.some((r) => r.key === "bankGold" || r.key === "telVar"),
      false,
    );
  });

  it("appends unknown live-patch currencies instead of dropping them", () => {
    const rows = walletEntries({
      alliancePoints: 0,
      transmuteCrystals: 0,
      undauntedKeys: 0,
      writVouchers: 0,
      mysteryTokens: 42,
    });
    const extra = rows.find((r) => r.key === "mysteryTokens");
    assert.ok(extra);
    assert.equal(extra?.label, "Mystery Tokens");
    assert.equal(extra?.amount, 42);
  });

  it("can include zeros when asked", () => {
    const rows = walletEntries({ alliancePoints: 0, transmuteCrystals: 0 }, { includeZero: true });
    assert.ok(rows.some((r) => r.key === "crowns" && r.amount === 0));
    assert.ok(rows.some((r) => r.key === "alliancePoints"));
  });

  it("folds singular leftover keys into the stable wallet rows", () => {
    const rows = walletEntries(
      {
        alliancePoints: 0,
        alliancePoint: 0,
        crowns: 2295,
        crown: 2295,
        tradeBars: 11606,
        tradeBar: 11606,
        premiumTomeTokens: 0,
        premiumTomeToken: 10,
        undauntedCrest: 0,
        challengeReroll: 12,
        transmuteCrystals: 506,
        transmuteCrystal: 506,
      },
      { includeZero: true },
    );
    const keys = rows.map((r) => r.key);
    assert.equal(keys.filter((k) => k === "crowns" || k === "crown").length, 1);
    assert.equal(rows.find((r) => r.key === "crowns")?.amount, 2295);
    assert.equal(rows.find((r) => r.key === "tradeBars")?.amount, 11606);
    assert.equal(rows.find((r) => r.key === "premiumTomeTokens")?.amount, 10);
    assert.equal(rows.find((r) => r.key === "transmuteCrystals")?.amount, 506);
    assert.equal(
      keys.some((k) => k === "crown" || k === "tradeBar" || k === "premiumTomeToken" || k === "transmuteCrystal"),
      false,
    );
    assert.ok(rows.some((r) => r.key === "challengeReroll" && r.amount === 12));
    assert.ok(rows.some((r) => r.key === "undauntedCrest" && r.amount === 0));
  });

  it("canonicalizes a live snapshot that wrote both plural and singular keys", () => {
    const folded = canonicalizeCurrencies({
      crowns: 2295,
      crown: 2295,
      seal: 15575,
      seals: 15575,
      archivalFortune: 8010,
      archivalFortunes: 8010,
    });
    assert.equal(folded.crowns, 2295);
    assert.equal(folded.seals, 15575);
    assert.equal(folded.archivalFortunes, 8010);
    assert.equal("crown" in folded, false);
    assert.equal("seal" in folded, false);
    assert.equal("archivalFortune" in folded, false);
  });

  it("lists every character largest first, unknown ones after, and the bank last", () => {
    const totals = carriedTotals(
      [
        { name: "B", lastSeen: 1, gold: 10 },
        { name: "A", lastSeen: 1, gold: 50 },
        { name: "C", lastSeen: null, gold: 0 },
      ],
      { gold: 500 },
    );
    assert.deepEqual(totals.gold.lines, [
      { name: "A", amount: 50 },
      { name: "B", amount: 10 },
      { name: "C", amount: null },
      { name: "Bank", amount: 500 },
    ]);
    assert.deepEqual([totals.gold.wallets, totals.gold.bank, totals.gold.total, totals.gold.unread], [60, 500, 560, 1]);
  });

  it("reads a character's vouchers from its wallet, and calls them unknown on an older save", () => {
    assert.equal(carriedAmount({ name: "New", lastSeen: 1, wallet: { writVouchers: 320 } }, "writVouchers"), 320);
    assert.equal(carriedAmount({ name: "Old", lastSeen: 1 }, "writVouchers"), null);
    assert.equal(carriedAmount({ name: "Old", lastSeen: 1, alliancePoints: 77 }, "alliancePoints"), 77);
    assert.equal(carriedAmount({ name: "Never", lastSeen: null, gold: 5 }, "gold"), null);
    // The wallet wins over the older single fields.
    assert.equal(carriedAmount({ name: "Both", lastSeen: 1, alliancePoints: 1, wallet: { alliancePoints: 2 } }, "alliancePoints"), 2);
  });

  it("a currency no character or bank reports falls back to the older account figure, marked as such", () => {
    const totals = carriedTotals([{ name: "Old", lastSeen: 1 }], null, { writVouchers: 6640, bankGold: 0 });
    assert.deepEqual([totals.writVouchers.total, totals.writVouchers.legacy, totals.writVouchers.unread], [6640, true, 1]);
    assert.equal(totals.writVouchers.bank, null);
    assert.equal(totals.gold.bank, 0);
  });

  it("totals replace the carried keys in a wallet record, and the account-only list leaves them out", () => {
    const totals = carriedTotals([{ name: "A", lastSeen: 1, wallet: { alliancePoints: 10, writVouchers: 5 } }], { alliancePoints: 90, writVouchers: 95 });
    const wallet = withCarriedTotals({ writVouchers: 0, crowns: 7 }, totals);
    assert.deepEqual([wallet.alliancePoints, wallet.writVouchers, wallet.crowns], [100, 100, 7]);
    assert.deepEqual(walletEntries(wallet).map((r) => r.key), ["alliancePoints", "crowns", "transmuteCrystals", "undauntedKeys", "writVouchers"]);
    assert.deepEqual(walletEntries(wallet, { accountOnly: true }).map((r) => r.key), ["crowns", "transmuteCrystals", "undauntedKeys"]);
  });
});
