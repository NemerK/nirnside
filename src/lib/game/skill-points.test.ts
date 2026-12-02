import assert from "node:assert/strict";
import { test } from "node:test";
import { SKILL_POINT_QUESTS } from "./skill-point-quests";
import { questName, readSkillPoints } from "./skill-points";

const shards = { known: true, points: 100, pointsTotal: 192 };
const rules = { skillPointsByLevel: [0, 1, 1, 1, 2] };

test("the list is UESP's as read: 234 quests, 222 with an id, one id shared by two", () => {
  assert.equal(SKILL_POINT_QUESTS.length, 234);
  assert.equal(SKILL_POINT_QUESTS.filter(([id]) => id != null).length, 222);
  assert.equal(SKILL_POINT_QUESTS.reduce((n, [id]) => n + (id ?? 0), 0), 1270215);
  assert.deepEqual(SKILL_POINT_QUESTS.filter(([id]) => id === 6971).map(([, name]) => name), ["Fate's Proxy", "Keeper of the Fate"]);
  assert.equal(SKILL_POINT_QUESTS.filter(([, , kind]) => kind === "m").length, 11);
});

test("sources add up beside the game's own total, and the rest is shown as not placed", () => {
  // Soul Shriven in Coldharbour (4296) and Banishing the Banished (4107) are on the list; 42 is not.
  const r = readSkillPoints({ level: 4, skillPoints: 6, skillPointsSpent: 120, avaRank: 12, completedQuests: [4296, 4107, 42] }, rules, shards);
  assert.equal(r.earned, 126);
  assert.deepEqual(r.sources.map((s) => [s.id, s.points, s.of, s.trust]), [
    ["levels", 3, 5, "game"],
    ["skyshards", 100, 192, "game"],
    ["rank", 12, 50, "reference"],
    ["quests", 2, 220, "reference"],
  ]);
  assert.deepEqual([r.placed, r.unplaced], [117, 9]);
});

test("a quest with no id, or an id two quests share, cannot be checked", () => {
  const r = readSkillPoints({ completedQuests: [6971, 4296] }, rules, shards);
  const all = r.groups.flatMap((g) => g.quests);
  assert.equal(all.find((q) => q.name === "Fate's Proxy")?.done, null);
  assert.equal(all.find((q) => q.name === "Blood of the Past")?.done, null);
  assert.equal(all.find((q) => q.name === "Soul Shriven in Coldharbour")?.done, true);
  const main = r.groups.find((g) => g.name === "Main Quest")!;
  assert.deepEqual([main.done, main.total], [1, 11]);
  // What is left comes first inside a group.
  assert.equal(main.quests.at(-1)?.name, "Soul Shriven in Coldharbour");
  assert.deepEqual(r.groups.filter((g) => ["Thieves Guild", "Dark Brotherhood", "Dungeons"].includes(g.name)).map((g) => [g.name, g.quests.length]).sort(), [["Dark Brotherhood", 8], ["Dungeons", 54], ["Thieves Guild", 6]]);
});

test("what the save does not say stays unknown, and nothing is totalled from it", () => {
  const r = readSkillPoints({ level: 50, skillPoints: 3 }, {}, { known: false, points: 0, pointsTotal: 192 });
  assert.equal(r.earned, null);
  assert.equal(r.questsRead, false);
  assert.deepEqual(r.sources.map((s) => s.points), [null, null, null, null]);
  assert.equal(r.unplaced, null);
  assert.ok(r.groups.every((g) => g.total === 0));
});

test("page names lose the wiki's suffix", () => {
  assert.equal(questName("Deadlight (quest)"), "Deadlight");
  assert.equal(questName("The Great Hunt (Solo Dungeon)"), "The Great Hunt (solo)");
  assert.equal(questName("A Lasting Winter"), "A Lasting Winter");
});
