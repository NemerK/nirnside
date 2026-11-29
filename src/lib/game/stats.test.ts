import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { effectText, effectsText, findStat, formatPercent, labelFromKey, readStats } from "./stats";
import { readBuffs } from "./buffs";

describe("stats, worded as the game's window", () => {
  const stats = {
    main: [
      { key: "magicka_max", stat: 1, label: "Maximum Magicka", value: 38215 },
      { key: "spell_power", stat: 7, label: null, value: 4102 },
    ],
    advanced: [
      { category: "Combat", key: "critical_chance", stat: 102, label: "Critical Chance", format: "flatOrPercent", flat: 21918, percent: 55.24 },
      { category: "Combat", key: "critical_damage", stat: 101, label: "Critical Damage", format: "percent", flat: null, percent: 71 },
      { category: "Combat", key: "physical_penetration", stat: 103, label: "Physical Penetration", format: "flatAndPercent", flat: 7000, percent: 21.2 },
      { category: "Rewards", key: "all_xp", stat: 104, label: "Experience Gain", format: "flat", flat: null, percent: null },
    ],
  };

  it("keeps the game's rows and order, and names an unnamed row from its key", () => {
    const r = readStats(stats)!;
    assert.deepEqual(r.main.map((s) => [s.label, s.text]), [["Maximum Magicka", "38,215"], ["Spell Power", "4,102"]]);
  });

  it("shows an Advanced Stat by its format, and drops one with no value", () => {
    const r = readStats(stats)!;
    assert.deepEqual(r.advanced.map((g) => g.category), ["Combat"]);
    assert.deepEqual(
      r.advanced[0].stats.map((s) => s.text),
      ["55.2%", "71%", "7,000 (21.2%)"],
    );
    assert.equal(findStat(r, "critical_damage")?.percent, 71);
    assert.equal(findStat(r, "magicka_max")?.value, 38215);
    assert.equal(findStat(r, "missing"), null);
  });

  it("is null before the addon saved stats", () => {
    assert.equal(readStats(null), null);
    assert.equal(readStats({ main: [], advanced: [] }), null);
  });

  it("words what an ability adds", () => {
    assert.equal(effectText({ key: "critical_damage", stat: 1, label: "Critical Damage", value: 11, format: "percent" }), "+11% Critical Damage");
    assert.equal(effectText({ key: "weapon_and_spell_damage", stat: 2, label: null, value: 238 }), "+238 Weapon And Spell Damage");
    assert.equal(effectsText([]), null);
    assert.equal(formatPercent(9.149), "9.1%");
    assert.equal(labelFromKey("health_regen_combat"), "Health Regen Combat");
  });

  it("says an amount once, however many stats the game lists it under", () => {
    // The Thief: one rating under three plain stats, and again as an advanced stat marked "percent".
    assert.equal(
      effectsText([
        { key: "critical_chance", stat: 28, label: "Critical Chance", value: 1982 },
        { key: "critical_strike", stat: 16, label: "Weapon Critical", value: 1982 },
        { key: "spell_critical", stat: 23, label: "Spell Critical", value: 1982 },
        { key: "critical_chance", stat: 25, value: 1982, advanced: true, format: "percent" },
      ]),
      "+1,982 Critical Chance",
    );
    // The Shadow: advanced only, the first entry unnamed.
    assert.equal(
      effectsText([
        { key: "critical_percent", stat: 21, value: 17, advanced: true, format: "percent" },
        { key: "critical_healing", stat: 22, label: "Critical Healing", value: 17, advanced: true, format: "percent" },
        { key: "critical_damage", stat: 23, label: "Critical Damage", value: 17, advanced: true, format: "percent" },
      ]),
      "+17% Critical Healing and Critical Damage",
    );
    // Different amounts stay apart.
    assert.equal(
      effectsText([
        { key: "health_max", stat: 7, label: "Maximum Health", value: 5000 },
        { key: "magicka_max", stat: 4, label: "Maximum Magicka", value: 4500 },
      ]),
      "+5,000 Maximum Health, +4,500 Maximum Magicka",
    );
  });

  it("gives every lasting effect its text and amount", () => {
    const [b] = readBuffs(
      [{ name: "Boon: The Lord", mundus: true, description: "Increases your Max Health by 2,231.", effects: [{ key: "health_max", stat: 3, label: "Maximum Health", value: 2231 }] }],
      0,
    );
    assert.equal(b.description, "Increases your Max Health by 2,231.");
    assert.equal(b.amount, "+2,231 Maximum Health");
  });
});
