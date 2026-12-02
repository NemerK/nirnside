/**
 * Dungeons that give a skill point: reference data, not the game's own.
 *
 * The game does not say which quests or achievements award a skill point,
 * so these lists come from references and are checked against a real
 * character's total (see `skill-point-quests.ts`).
 *
 * Group dungeons. One skill point for the story quest of each (UESP,
 * Online:Skills: "one for each completed dungeon storyline quest"), and
 * one more for the solo version's quest in the two dungeons that have one.
 * - Quest ids: Urich's Skill Point Finder 7.5.4 (public source,
 *   github.com/yachoor/uspf, read 2 December 2026). 55 of the 58 agree
 *   with the id on the quest's UESP page; UESP gives none for the other 3
 *   (Tempest Island, Unhallowed Grave, Castle Thorn). Four of the 55
 *   (Darkshade Caverns I and II, Ruins of Mazzatun, Coral Aerie) are
 *   quests whose UESP page states no skill point; the real character has
 *   three of them and the points.
 * - Quest names and zones: UESP's quest and dungeon pages.
 * - Dungeon names: the game's own, as its achievement categories name
 *   them in a save (all 58 matched).
 *
 * Public dungeons. One skill point for each one's group event, which the
 * game records as an achievement on the character (UESP, Nchuthnkarst:
 * "Like all public dungeon group events, completing this fight awards a
 * skill point").
 * - The 36 dungeons, their zones and the achievement's name: UESP,
 *   Online:Public Dungeons and each dungeon's page.
 * - Achievement ids: USPF 7.5.4. In a zone with two public dungeons,
 *   which id is which follows USPF's own keys. On a real account all 36
 *   ids are achievements that some characters have and others lack.
 *
 * Maelstrom Arena. One skill point for the achievement "Maelstrom Arena Champion"
 * (1304), from USPF; the name is the game's.
 *
 * Generated; do not edit a row by hand without a source.
 */

/** [dungeon, zone, story quest id, story quest, the solo version's quest id or null]. */
export const GROUP_DUNGEONS: readonly (readonly [string, string, number, string, number | null])[] = [
  ["Arx Corinium", "Shadowfen", 4202, "Force of Nature", null],
  ["Bal Sunnar", "Stonefalls", 6896, "Unstuck From Time", null],
  ["Banished Cells I", "Auridon", 4107, "Banishing the Banished", null],
  ["Banished Cells II", "Auridon", 4597, "The Plan", null],
  ["Bedlam Veil", "Wrothgar", 7155, "The Forgotten Vault", null],
  ["Black Drake Villa", "Gold Coast", 6576, "Burning Secrets", null],
  ["Black Gem Foundry", "Solstice", 7323, "Deadly Armaments", null],
  ["Blackheart Haven", "Bangkorai", 4589, "Jumping Ship", null],
  ["Blessed Crucible", "The Rift", 4469, "Fires of Battle", null],
  ["Bloodroot Forge", "Craglorn", 5889, "Blood for Blood", null],
  ["Castle Thorn", "Western Skyrim", 6507, "Blood of the Past", null],
  ["City of Ash I", "Greenshade", 4778, "Razor's Edge", null],
  ["City of Ash II", "Greenshade", 5120, "Return to Ash", null],
  ["Coral Aerie", "Summerset", 6740, "An Order Gone Awry", null],
  ["Cradle of Shadows", "Shadowfen", 5702, "Silk and Shadow", null],
  ["Crypt of Hearts I", "Rivenspire", 4379, "Lover's Torment", null],
  ["Crypt of Hearts II", "Rivenspire", 5113, "Edge of Darkness", null],
  ["Darkshade Caverns I", "Deshaan", 4145, "Mine All Mine", null],
  ["Darkshade Caverns II", "Deshaan", 4641, "What Was Lost", null],
  ["Depths of Malatar", "Gold Coast", 6251, "The Guiding Light", null],
  ["Direfrost Keep", "Eastmarch", 4346, "Nobles' Rest", null],
  ["Dread Cellar", "Blackwood", 6685, "Quaking Dread", null],
  ["Earthen Root Enclave", "High Isle", 6835, "The Stonelore Defense", null],
  ["Elden Hollow I", "Grahtwood", 4336, "Ancient Remains", null],
  ["Elden Hollow II", "Grahtwood", 4675, "Consuming Darkness", null],
  ["Exiled Redoubt", "West Weald", 7235, "Undying Requiem", null],
  ["Falkreath Hold", "Craglorn", 5891, "Falkreath's Demise", null],
  ["Fang Lair", "Bangkorai", 6064, "Casting the Bones", null],
  ["Frostvault", "Eastmarch", 6249, "Lock and Keystone", null],
  ["Fungal Grotto I", "Stonefalls", 3993, "Kings of the Grotto", null],
  ["Fungal Grotto II", "Stonefalls", 4303, "Lighting the Shadows", null],
  ["Graven Deep", "High Isle", 6837, "Haunted Depths", null],
  ["Icereach", "Wrothgar", 6414, "The Frozen Isle", null],
  ["Imperial City Prison", "Cyrodiil", 5136, "Summary Execution", null],
  ["Lair of Maarselok", "Grahtwood", 6351, "The Azure Blight", null],
  ["Lep Seclusa", "Hew's Bane", 7237, "Upstart Emperor", null],
  ["March of Sacrifices", "Greenshade", 6188, "The Great Hunt", 7509],
  ["Moon Hunter Keep", "Reaper's March", 6186, "Moonlight Ascent", 7514],
  ["Moongrave Fane", "Northern Elsweyr", 6349, "The Sanguine Successor", null],
  ["Naj-Caldeesh", "Solstice", 7320, "Unearthed and Unexplored", null],
  ["Oathsworn Pit", "The Reach", 7105, "Victory Through Strife", null],
  ["Red Petal Bastion", "Glenumbra", 6683, "A Rose of Many Thorns", null],
  ["Ruins of Mazzatun", "Shadowfen", 5403, "Sap and Stone", null],
  ["Scalecaller Peak", "Stormhaven", 6065, "Plans of Pestilence", null],
  ["Scrivener's Hall", "The Rift", 7027, "A War of Scribes", null],
  ["Selene's Web", "Reaper's March", 4733, "Knowledge Gained", null],
  ["Shipwright's Regret", "Rivenspire", 6742, "Wright of Passage", null],
  ["Spindleclutch I", "Glenumbra", 4054, "Deadly Whispers", null],
  ["Spindleclutch II", "Glenumbra", 4555, "Blood Relations", null],
  ["Stone Garden", "Blackreach: Greymoor Caverns", 6505, "Method and Madness", null],
  ["Tempest Island", "Malabal Tor", 4538, "Eye of the Storm", null],
  ["The Cauldron", "Deshaan", 6578, "Into the Deep", null],
  ["Unhallowed Grave", "Bangkorai", 6416, "Unhallowed Grave", null],
  ["Vaults of Madness", "Coldharbour", 4822, "Mind of Madness", null],
  ["Volenfell", "Alik'r Desert", 4432, "Blood and Sand", null],
  ["Wayrest Sewers I", "Stormhaven", 4246, "Deception in the Dark", null],
  ["Wayrest Sewers II", "Stormhaven", 4813, "No Second Chances", null],
  ["White Gold Tower", "Cyrodiil", 5342, "Planemeld Obverse", null],
];

/** [dungeon, zone, the group event's achievement id, the achievement's name on UESP]. */
export const PUBLIC_DUNGEONS: readonly (readonly [string, string, number, string])[] = [
  ["Bad Man's Hallows", "Glenumbra", 380, "Bad Man's Group Event"],
  ["Bonesnap Ruins", "Stormhaven", 714, "Bonesnap Ruins Group Event"],
  ["Calindvale Gardens", "Solstice", 4471, "Calindvale Gardens Group Event"],
  ["Crimson Cove", "Malabal Tor", 460, "Crimson Cove Group Event"],
  ["Crow's Wood", "Stonefalls", 379, "Crow's Wood Group Event"],
  ["Deetra Grotto", "Solstice", 4264, "Deetra Grotto Group Event"],
  ["Forgotten Crypts", "Deshaan", 388, "Forgotten Crypts Group Event"],
  ["Forgotten Wastes", "Vvardenfell", 1855, "Forgotten Wastes Group Event"],
  ["Ghost Haven Bay", "High Isle", 3281, "Ghost Haven Bay Group Event"],
  ["Gorne", "Telvanni Peninsula", 3658, "Gorne Group Event"],
  ["Hall of the Dead", "Eastmarch", 381, "Hall of the Dead Group Event"],
  ["Karnwasten", "Summerset", 2096, "Karnwasten Group Event"],
  ["Labyrinthian", "Western Skyrim", 2714, "Labyrinthian Group Event"],
  ["Leftwheal Trading Post", "West Weald", 4000, "Mirror Smasher"],
  ["The Lion's Den", "The Rift", 371, "Lion's Den Group Event"],
  ["Lost City of the Na-Totambu", "Alik'r Desert", 707, "Na-Totambu Group Event"],
  ["Nchuleftingth", "Vvardenfell", 1846, "Nchuleftingth Group Event"],
  ["Nchuthnkarst", "Blackreach: Greymoor Caverns", 2715, "Nchuthnkarst Group Event"],
  ["Obsidian Scar", "Rivenspire", 713, "Obsidian Scar Group Event"],
  ["Old Orsinium", "Wrothgar", 1238, "Old Orsinium Group Event"],
  ["Orcrest", "Northern Elsweyr", 2445, "Orcrest Group Event"],
  ["Razak's Wheel", "Bangkorai", 708, "Razak's Wheel Group Event"],
  ["Rimmen Necropolis", "Northern Elsweyr", 2444, "Rimmen Necropolis Group Event"],
  ["Rkindaleft", "Wrothgar", 1235, "Rkindaleft Group Event"],
  ["Root Sunder Ruins", "Grahtwood", 470, "Root Sunder Group Event"],
  ["Rulanyil's Fall", "Greenshade", 445, "Rulanyil's Fall Group Event"],
  ["Sanguine's Demesne", "Shadowfen", 372, "Sanguine's Group Event"],
  ["The Silent Halls", "Blackwood", 2994, "The Silent Halls Group Event"],
  ["Silorn", "West Weald", 4002, "Brazen Victory"],
  ["Spire of the Crimson Coin", "High Isle", 3283, "Crimson Coin Group Event"],
  ["Sunhold", "Summerset", 2095, "Sunhold Group Event"],
  ["Toothmaul Gully", "Auridon", 468, "Toothmaul Gully Group Event"],
  ["The Underweave", "Apocrypha", 3657, "The Underweave Group Event"],
  ["The Vile Manse", "Reaper's March", 469, "Vile Manse Group Event"],
  ["Village of the Lost", "Coldharbour", 874, "Village of the Lost Group Event"],
  ["Zenithar's Abbey", "Blackwood", 2995, "Zenithar's Abbey Group Event"],
];

/** The achievement for clearing Maelstrom Arena, which gives one skill point. */
export const MAELSTROM_ARENA = { achievement: 1304, name: "Maelstrom Arena Champion" } as const;
