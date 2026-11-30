import { test } from "node:test";
import assert from "node:assert/strict";
import { assignKeepsakes, companionProgress, companionTags, keepsakeFor, keepsakeText, readCompanionGuide } from "./companions";

const catalog = [
  { collectibleId: 9001, name: "Bastian Hallix", race: "Imperial", hint: "Complete the quest Competition and Contracts.", perk: { abilityId: 1, name: "Bastian's Insight" }, introQuest: { questId: 6667, name: "Competition and Contracts", zone: "Blackwood" } },
  { collectibleId: 9002, name: "Zerith-var", perk: { abilityId: 2, name: "Zerith-var's Favor" } },
  { collectibleId: 9003, name: "Ember" },
];
const keepsakes = [
  { collectibleId: 700, name: "Bastian's Family Sword", unlocked: true },
  { collectibleId: 701, name: "Ja'kh's Bell of Bounty", description: "Grants Zerith-var's Favor at all times.", unlocked: false },
  { collectibleId: 702, name: "Remembered Trinket", description: "A keepsake." },
];

test("a keepsake is matched on the game's text, by name then by perk", () => {
  assert.equal(keepsakeFor(catalog[0], keepsakes)?.collectibleId, 700);
  assert.equal(keepsakeFor(catalog[1], keepsakes)?.collectibleId, 701);
  assert.equal(keepsakeFor({ name: "Ja'kh", perk: { name: "Zerith-var's Favor" } }, [keepsakes[1]])?.collectibleId, 701);
});

test("a keepsake nothing names stays loose; a short name never matches inside a word", () => {
  assert.equal(keepsakeFor(catalog[2], keepsakes), null);
  assert.equal(keepsakeFor({ name: "Ember" }, [{ collectibleId: 1, name: "Remembered Trinket" }]), null);
  const guide = readCompanionGuide({ catalog, account: [], keepsakes, characters: [] });
  assert.deepEqual(guide.looseKeepsakes.map((k) => k.collectibleId), [702]);
  assert.deepEqual(guide.keepsakes, { total: 3, unlocked: 1 });
});

test("level, skills and gear are the account's; quest and rapport each character's own", () => {
  const guide = readCompanionGuide({
    catalog,
    account: [
      { collectibleId: 9001, name: "Bastian Hallix", owned: true, level: 20, bar: [{ slot: 2, abilityId: 5 }, { slot: 1, abilityId: 4 }] },
      { collectibleId: 9009, name: "Mirri Elendis", owned: true },
    ],
    keepsakes,
    characters: [
      { id: "a", name: "Casien", companions: [{ collectibleId: 9001, name: "Bastian Hallix", introQuestDone: true, rapport: "Close", rapportValue: 2500 }] },
      { id: "b", name: "Alt", companions: [{ collectibleId: 9001, name: "Bastian Hallix", introQuestDone: false }] },
      { id: "c", name: "Old save" },
    ],
    maxLevel: 20,
  });
  const bastian = guide.companions.find((c) => c.name === "Bastian Hallix")!;
  assert.equal(bastian.maxed, true);
  assert.equal(bastian.source, "Complete the quest Competition and Contracts.");
  assert.deepEqual(bastian.bar.map((s) => s.slot), [1, 2]);
  assert.deepEqual(bastian.characters.map((c) => [c.character, c.introQuestDone, c.rapport]), [
    ["Casien", true, "Close"],
    ["Alt", false, null],
  ]);
  // Owned but not yet in the catalog: listed, marked as not scanned.
  const mirri = guide.companions.find((c) => c.name === "Mirri Elendis");
  assert.equal(mirri?.catalogued, false);
  assert.equal(mirri?.owned, true);
  // Not owned ones come after the owned.
  assert.deepEqual(guide.companions.map((c) => c.owned), [true, true, false, false]);
});

test("the game's own sentence on a keepsake wins over a name in its story", () => {
  const idol = { collectibleId: 1, name: "Old Idol", description: 'Bastian found it.\n\nPermanently grants the passive "Mirri\'s Expertise" to the bearer.' };
  const medal = { collectibleId: 2, name: "Medallion", description: 'Permanently grants the passive "Bastian\'s Insight" to the bearer.' };
  assert.equal(keepsakeFor({ name: "Bastian Hallix", perk: { name: "Bastian's Insight" } }, [idol, medal])?.collectibleId, 2);
  assert.equal(keepsakeFor({ name: "Mirri Elendis", perk: { name: "Mirri's Expertise" } }, [idol, medal])?.collectibleId, 1);
});

test("a keepsake's text splits into what it grants and its story", () => {
  assert.deepEqual(keepsakeText('A jade bell.\n\nPermanently grants the passive "Zerith\'s Guidance" to the bearer.'), {
    grants: 'Permanently grants the passive "Zerith\'s Guidance" to the bearer.',
    story: "A jade bell.",
  });
  assert.deepEqual(keepsakeText("Just a story."), { grants: null, story: "Just a story." });
  assert.deepEqual(keepsakeText(null), { grants: null, story: null });
});

test("with no catalog scan, the save's own perks still match every keepsake", () => {
  const guide = readCompanionGuide({
    catalog: [],
    account: [
      { collectibleId: 1, name: "Zerith-var", owned: true, perk: { abilityId: 219638, name: "Zerith's Guidance" } },
      { collectibleId: 2, name: "Sharp-as-Night", owned: true },
      { collectibleId: 3, name: "Bastian Hallix", owned: true },
    ],
    keepsakes: [
      { collectibleId: 10, name: "Ja'kh's Bell of Bounty", description: 'A jade bell.\n\nPermanently grants the passive "Zerith\'s Guidance" to the bearer.', unlocked: true },
      { collectibleId: 11, name: "Sharp's Handmade Fishing Lure", unlocked: true },
      { collectibleId: 12, name: "Bastian's Julianos Medallion", unlocked: true },
    ],
    characters: [],
  });
  assert.deepEqual(guide.companions.map((c) => [c.name, c.keepsake?.collectibleId, c.perk?.name ?? null]), [
    ["Bastian Hallix", 12, null],
    ["Sharp-as-Night", 11, null],
    ["Zerith-var", 10, "Zerith's Guidance"],
  ]);
  assert.deepEqual(guide.looseKeepsakes, []);
});

test("the surest match is settled first, and an id tie beats any wording", () => {
  // The idol's story names Bastian, but it quotes Mirri's perk: Mirri gets it, Bastian keeps his own.
  const idol = { collectibleId: 1, name: "Old Idol", description: 'Bastian found it.\n\nPermanently grants the passive "Mirri\'s Expertise" to the bearer.' };
  const medal = { collectibleId: 2, name: "Bastian's Medallion" };
  const byId = { collectibleId: 3, name: "Plain Trinket", referenceId: 777 };
  const got = assignKeepsakes(
    [
      { id: 100, name: "Bastian Hallix" },
      { id: 200, name: "Mirri Elendis", perk: { abilityId: 5, name: "Mirri's Expertise" } },
      { id: 300, name: "Ember", perk: { abilityId: 777, name: "Ember's Intuition" } },
    ],
    [idol, medal, byId],
  );
  assert.deepEqual([got.get(100)?.collectibleId, got.get(200)?.collectibleId, got.get(300)?.collectibleId], [2, 1, 3]);
});

test("a hyphenated name's first part only counts in the possessive", () => {
  assert.equal(keepsakeFor({ name: "Sharp-as-Night" }, [{ collectibleId: 1, name: "A Sharp Knife" }]), null);
  assert.equal(keepsakeFor({ name: "Sharp-as-Night" }, [{ collectibleId: 1, name: "Sharp's Handmade Fishing Lure" }])?.collectibleId, 1);
});

test("what still needs doing leads the list, and the tags say what is missing", () => {
  const guide = readCompanionGuide({
    catalog: [],
    account: [
      { collectibleId: 1, name: "Azandar", owned: true, level: 20 },
      { collectibleId: 2, name: "Bastian Hallix", owned: true, level: 20 },
      { collectibleId: 3, name: "Ember", owned: true },
      { collectibleId: 4, name: "Mirri Elendis", owned: false },
    ],
    keepsakes: [
      { collectibleId: 10, name: "Azandar's Tea Set", unlocked: true },
      { collectibleId: 11, name: "Bastian's Medallion", unlocked: false },
    ],
    characters: [],
    maxLevel: 20,
  });
  assert.deepEqual(guide.companions.map((c) => [c.name, companionProgress(c)]), [
    ["Bastian Hallix", "incomplete"],
    ["Ember", "incomplete"],
    ["Azandar", "complete"],
    ["Mirri Elendis", "unrecruited"],
  ]);
  assert.deepEqual(guide.companions.map((c) => companionTags(c)), [["incomplete", "keepsake"], ["incomplete", "unread"], ["complete"], ["unrecruited"]]);
});
