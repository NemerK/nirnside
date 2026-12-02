import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUP_DUNGEONS, MAELSTROM_ARENA, PUBLIC_DUNGEONS } from "./skill-point-dungeons";
import { SKILL_POINT_QUESTS, TUTORIAL_QUESTS } from "./skill-point-quests";
import { SKILL_POINT_ACHIEVEMENTS, questName, readSkillPoints } from "./skill-points";

const shards = { known: true, points: 100, pointsTotal: 192 };
const rules = { skillPointsByLevel: [0, 1, 1, 1, 2] };
const ids = (id: number | readonly number[]) => (typeof id === "number" ? [id] : id);

/**
 * A real character, as Snapshot 0.9.57 saved it on 2 December 2026: level
 * 50, 232 skill points spent and none unspent, Alliance War rank 12, 222
 * skyshards (74 points of 195), every quest it has completed, and which of
 * the achievements this model looks at it has.
 */
const REAL = {
  level: 50,
  skillPoints: 0,
  skillPointsSpent: 232,
  avaRank: 12,
  completedQuests: [
    1294, 1489, 1678, 2549, 2550, 2569, 2852, 3114, 3157, 3431, 3520, 3581, 3583, 3584, 3585, 3587, 3588, 3589, 3590, 3591, 3592, 3594, 3598, 3602,
    3610, 3615, 3616, 3617, 3618, 3621, 3622, 3626, 3627, 3631, 3632, 3633, 3634, 3635, 3639, 3642, 3643, 3645, 3646, 3647, 3648, 3652, 3659, 3662,
    3667, 3670, 3671, 3695, 3696, 3697, 3698, 3699, 3734, 3735, 3736, 3737, 3751, 3752, 3787, 3788, 3789, 3794, 3806, 3826, 3837, 3854, 3856, 3858,
    3860, 3863, 3865, 3868, 3916, 3917, 3958, 3993, 3999, 4054, 4107, 4145, 4202, 4246, 4296, 4303, 4336, 4346, 4379, 4432, 4469, 4538, 4555, 4589,
    4597, 4641, 4675, 4722, 4737, 4767, 4778, 4813, 4822, 4831, 4894, 4911, 4964, 5037, 5038, 5039, 5040, 5045, 5057, 5067, 5068, 5074, 5075, 5087,
    5102, 5113, 5120, 5136, 5244, 5246, 5248, 5249, 5259, 5260, 5273, 5274, 5277, 5278, 5282, 5283, 5284, 5288, 5289, 5290, 5302, 5303, 5306, 5309,
    5310, 5312, 5314, 5315, 5342, 5352, 5368, 5374, 5377, 5381, 5382, 5388, 5389, 5392, 5394, 5395, 5396, 5400, 5403, 5406, 5407, 5409, 5412, 5413,
    5415, 5416, 5417, 5418, 5431, 5487, 5518, 5519, 5521, 5522, 5523, 5524, 5538, 5540, 5542, 5595, 5599, 5635, 5637, 5694, 5696, 5699, 5702, 5704,
    5708, 5719, 5720, 5726, 5735, 5742, 5778, 5797, 5800, 5802, 5803, 5816, 5818, 5819, 5820, 5822, 5831, 5866, 5889, 5891, 5906, 5915, 5931, 5937,
    5941, 5949, 5952, 5953, 5956, 6007, 6014, 6054, 6064, 6065, 6096, 6098, 6099, 6100, 6101, 6102, 6103, 6104, 6105, 6171, 6172, 6181, 6185, 6186,
    6188, 6190, 6192, 6194, 6195, 6196, 6197, 6198, 6199, 6218, 6227, 6228, 6238, 6249, 6251, 6253, 6299, 6306, 6318, 6329, 6341, 6342, 6343, 6344,
    6345, 6346, 6347, 6349, 6350, 6351, 6353, 6414, 6467, 6476, 6503, 6505, 6507, 6561, 6576, 6578, 6654, 6683, 6685, 6695, 6756, 6757, 6769, 6783,
    6799, 6803, 6807, 6809, 6812, 6813, 6816, 6818, 6826, 6837, 7031, 7034, 7035, 7036, 7037, 7040, 7041, 7042, 7043, 7061, 7065, 7096, 7101, 7104,
    7108, 7109, 7110, 7111, 7115, 7120, 7182, 7191, 7194, 7207, 7212, 7216, 7221, 7228, 7230, 7233, 7263, 7266, 7269, 7272, 7306, 7325, 7363, 7381,
    7432, 7435, 7437, 7461,
  ],
  completedAchievements: [371, 372, 379, 380, 381, 388, 445, 460, 468, 469, 470, 707, 708, 713, 714, 874, 1304, 2095, 2096, 2444, 2445, 2714, 2715, 2994, 2995, 4000, 4002],
};
const REAL_RULES = {
  skillPointsByLevel: [0, 1, 1, 1, 2, 1, 1, 1, 1, 3, 1, 1, 1, 1, 2, 1, 1, 1, 1, 3, 1, 1, 1, 1, 2, 1, 1, 1, 1, 3, 1, 1, 1, 1, 2, 1, 1, 1, 1, 3, 1, 1, 1, 1, 2, 1, 1, 1, 1, 3],
};

test("on a real character the sources add up to the game's own total, with nothing left over", () => {
  const r = readSkillPoints(REAL, REAL_RULES, { known: true, points: 74, pointsTotal: 195 });
  assert.equal(r.earned, 232);
  assert.deepEqual(r.sources.map((s) => [s.id, s.points, s.of]), [
    ["levels", 64, 64],
    ["skyshards", 74, 195],
    ["rank", 12, 50],
    ["quests", 10, 178],
    ["group", 45, 60],
    ["public", 26, 36],
    ["arena", 1, 1],
  ]);
  assert.deepEqual([r.placed, r.unplaced], [232, 0]);
  // The dungeons it has left, by name.
  assert.deepEqual(r.dungeons.group.rows.filter((d) => d.done === false).map((d) => d.name), [
    "Bal Sunnar", "Bedlam Veil", "Black Gem Foundry", "Coral Aerie", "Earthen Root Enclave", "Exiled Redoubt", "Lep Seclusa", "March of Sacrifices (solo)",
    "Moon Hunter Keep (solo)", "Naj-Caldeesh", "Oathsworn Pit", "Scrivener's Hall", "Selene's Web", "Shipwright's Regret", "Unhallowed Grave",
  ]);
  assert.deepEqual(r.dungeons.public.rows.filter((d) => d.done === false).map((d) => d.name), [
    "Calindvale Gardens", "Deetra Grotto", "Forgotten Wastes", "Ghost Haven Bay", "Gorne", "Nchuleftingth", "Old Orsinium", "Rkindaleft", "Spire of the Crimson Coin", "The Underweave",
  ]);
  assert.equal(r.dungeons.arena.done, true);
});

test("the lists are as built: 177 quests, five tutorials, 58 group dungeons with two solo quests, 36 public dungeons", () => {
  assert.equal(SKILL_POINT_QUESTS.length, 177);
  assert.equal(SKILL_POINT_QUESTS.filter(([, , kind]) => kind === "m").length, 11);
  assert.equal(new Set(SKILL_POINT_QUESTS.flatMap(([id]) => ids(id))).size, 177);
  assert.deepEqual(TUTORIAL_QUESTS.map(([id]) => id), [6646, 6455, 6324, 6143, 5804]);
  assert.equal(GROUP_DUNGEONS.length, 58);
  assert.deepEqual(GROUP_DUNGEONS.filter(([, , , , solo]) => solo != null).map(([name, , , , solo]) => [name, solo]), [["March of Sacrifices", 7509], ["Moon Hunter Keep", 7514]]);
  assert.equal(PUBLIC_DUNGEONS.length, 36);
  assert.equal(new Set(PUBLIC_DUNGEONS.map(([, , id]) => id)).size, 36);
  assert.equal(SKILL_POINT_ACHIEVEMENTS.length, 37);
  assert.equal(MAELSTROM_ARENA.achievement, 1304);
  // No quest is counted twice between the lists.
  const dungeonQuests = GROUP_DUNGEONS.flatMap(([, , quest, , solo]) => (solo != null ? [quest, solo] : [quest]));
  const questIds = new Set([...SKILL_POINT_QUESTS.flatMap(([id]) => ids(id)), ...TUTORIAL_QUESTS.map(([id]) => id)]);
  assert.equal(dungeonQuests.length, 60);
  assert.ok(dungeonQuests.every((q) => !questIds.has(q)));
});

test("sources add up beside the game's own total, and the rest is shown as not placed", () => {
  // Soul Shriven in Coldharbour (4296) is a main quest, Banishing the Banished (4107) a dungeon's; 42 is on no list.
  const r = readSkillPoints({ level: 4, skillPoints: 6, skillPointsSpent: 120, avaRank: 12, completedQuests: [4296, 4107, 42], completedAchievements: [380] }, rules, shards);
  assert.equal(r.earned, 126);
  assert.deepEqual(r.sources.map((s) => [s.id, s.points, s.of, s.trust]), [
    ["levels", 3, 5, "game"],
    ["skyshards", 100, 192, "game"],
    ["rank", 12, 50, "reference"],
    ["quests", 1, 178, "reference"],
    ["group", 1, 60, "reference"],
    ["public", 1, 36, "reference"],
    ["arena", 0, 1, "reference"],
  ]);
  assert.deepEqual([r.placed, r.unplaced], [118, 8]);
  const cells = r.dungeons.group.rows.find((d) => d.name === "Banished Cells I")!;
  assert.deepEqual([cells.done, cells.what, cells.zone], [true, "Banishing the Banished", "Auridon"]);
  // What is left comes first, so the one that is done is last.
  assert.equal(r.dungeons.group.rows.at(-1)?.name, "Banished Cells I");
  const hallows = r.dungeons.public.rows.find((d) => d.name === "Bad Man's Hallows")!;
  assert.deepEqual([hallows.done, hallows.what, hallows.zone], [true, "Bad Man's Group Event", "Glenumbra"]);
});

test("quests whose ids cannot be told apart count right and are named only when all or none are done", () => {
  const rift = (completedQuests: number[]) => readSkillPoints({ completedQuests }, rules, shards).groups.find((g) => g.name === "The Rift")!;
  const pooled = ["Shattered Hopes", "Stomping Sinmur", "Through the Shroud"];
  const states = (g: ReturnType<typeof rift>) => g.quests.filter((q) => pooled.includes(q.name)).map((q) => q.done);
  const none = rift([]);
  assert.deepEqual([none.done, none.total, states(none)], [0, 3, [false, false, false]]);
  const one = rift([4139]);
  assert.deepEqual([one.done, one.total, states(one)], [1, 3, [null, null, null]]);
  assert.match(one.quests[0].note ?? "", /1 of this zone's 3 are done/);
  const all = rift([3968, 4139, 4188]);
  assert.deepEqual([all.done, all.total, states(all)], [3, 3, [true, true, true]]);
});

test("the tutorials are one point between them", () => {
  const two = readSkillPoints({ completedQuests: [6646, 5804] }, rules, shards);
  const group = two.groups.find((g) => g.name === "Tutorial")!;
  assert.deepEqual([group.done, group.total, group.quests.map((q) => [q.name, q.done])], [1, 1, [["The Gates of Adamant", true]]]);
  assert.equal(two.sources.find((s) => s.id === "quests")?.points, 1);
  // With none completed the save cannot say, and it is not offered as something left to do.
  const none = readSkillPoints({ completedQuests: [4296] }, rules, shards).groups.find((g) => g.name === "Tutorial")!;
  assert.deepEqual([none.done, none.total, none.quests[0].done], [0, 0, null]);
});

test("the groups: main quest, guilds, zones; what is left comes first inside one", () => {
  const r = readSkillPoints({ completedQuests: [6972, 4296, 7061] }, rules, shards);
  const all = r.groups.flatMap((g) => g.quests);
  assert.equal(all.find((q) => q.name === "Keeper of the Fate")?.done, true);
  assert.equal(all.find((q) => q.name === "Fate's Proxy")?.done, false);
  assert.equal(all.find((q) => q.name === "The Margins of Ire")?.done, true);
  assert.equal(all.find((q) => q.name === "Jode's Core")?.done, false);
  const main = r.groups.find((g) => g.name === "Main Quest")!;
  assert.deepEqual([main.done, main.total], [1, 11]);
  assert.equal(main.quests.at(-1)?.name, "Soul Shriven in Coldharbour");
  assert.deepEqual(r.groups.filter((g) => ["Thieves Guild", "Dark Brotherhood"].includes(g.name)).map((g) => [g.name, g.quests.length]).sort(), [["Dark Brotherhood", 8], ["Thieves Guild", 6]]);
  assert.equal(r.groups.find((g) => g.name === "Dungeons"), undefined);
});

test("what the save does not say stays unknown, and nothing is totalled from it", () => {
  const r = readSkillPoints({ level: 50, skillPoints: 3 }, {}, { known: false, points: 0, pointsTotal: 192 });
  assert.equal(r.earned, null);
  assert.equal(r.questsRead, false);
  assert.deepEqual(r.sources.map((s) => s.points), [null, null, null, null, null, null, null]);
  assert.equal(r.unplaced, null);
  assert.ok(r.groups.every((g) => g.total === 0));
  assert.deepEqual([r.dungeons.group.read, r.dungeons.public.read, r.dungeons.arena.done], [false, false, null]);
  assert.ok(r.dungeons.group.rows.every((d) => d.done === null));
  // Achievements can be read on a character whose quests are not: public dungeons show, group dungeons wait.
  const half = readSkillPoints({ completedAchievements: [] }, {}, shards);
  assert.deepEqual([half.dungeons.public.read, half.dungeons.public.done, half.dungeons.group.read], [true, 0, false]);
});

test("page names lose the wiki's suffix", () => {
  assert.equal(questName("Deadlight (quest)"), "Deadlight");
  assert.equal(questName("A Lasting Winter"), "A Lasting Winter");
});
