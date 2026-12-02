/**
 * Quests that reward a skill point: reference data, not the game's own.
 *
 * The game does not tell an addon which quests award a skill point (only a
 * quest still in the journal shows its reward), so this list is built from
 * two references and checked against a real character.
 *
 * Sources.
 * - Which quest ids count: Urich's Skill Point Finder 7.5.4 (the addon's
 *   public source, github.com/yachoor/uspf, read 2 December 2026): its 165
 *   zone quests, 11 main quests and the Infinite Archive's quest. Only the
 *   ids are taken from it.
 * - Names, kinds and zones: UESP's category "Online-Quests with Skill
 *   Points" and each page's "Online Quest Header", read through the wiki's
 *   API on 2 December 2026.
 * - The check: on a real level 50 character saved by Snapshot 0.9.57, the
 *   game's own total (232) is met exactly by levels, skyshards, Alliance
 *   War rank, this list, the dungeons in `skill-point-dungeons.ts` and
 *   nothing else (`skill-points.test.ts` holds that character's facts).
 *
 * Where the two references differ, and what was done:
 * - UESP gives no id for 11 of these quests. Six are the only quest of
 *   their zone that USPF's ids leave unnamed, so they pair by elimination;
 *   two are named in USPF's own notes. Five cannot be told apart (The
 *   Rift's three, Reaper's March's two): they carry their zone's spare ids
 *   as a pool, which counts right and names a quest done only when the
 *   whole pool is done or none of it is.
 * - UESP gives "Fate's Proxy" and "Keeper of the Fate" the same id (6971);
 *   USPF has 6972 for Keeper of the Fate.
 * - UESP gives "The Margins of Ire" (the Infinite Archive's quest) the id
 *   6610, among Blackwood's; USPF checks 7061, and the real character has
 *   7061 and the point.
 * - "Jode's Core" and "Heroes of Blackwood" are on USPF's list; UESP's
 *   pages state no skill point for them.
 * - The five tutorials each state a skill point on UESP. A character does
 *   one of them, so they are one point between them (`TUTORIAL_QUESTS`),
 *   as USPF counts it.
 * - Group dungeon quests are in `skill-point-dungeons.ts`.
 *
 * Kinds: m main quest, a alliance story, s zone or chapter story, g guild
 * storyline, o other.
 *
 * Generated; do not edit a row by hand without a source.
 */

export type SkillPointQuestKind = "m" | "a" | "s" | "g" | "o";

/** [quest id, or the ids one of which it is; UESP page name; kind; zone]. */
export const SKILL_POINT_QUESTS: readonly (readonly [number | readonly number[], string, SkillPointQuestKind, string])[] = [
  [6700, "Against All Hope", "s", "The Deadlands"],
  [2222, "Alasan's Plot", "a", "Alik'r Desert"],
  [6697, "Ambition's End", "s", "The Deadlands"],
  [2997, "Amputating the Hand", "a", "Alik'r Desert"],
  [6894, "And Now, Perhaps, Peace", "s", "Galen"],
  [5468, "The Anger of a King", "s", "Wrothgar"],
  [3379, "Angof the Gravesinger (quest)", "a", "Glenumbra"],
  [6548, "The Awakening Darkness", "s", "The Reach"],
  [6551, "Blood of the Reach", "s", "The Reach"],
  [5481, "Blood on a King's Hands", "s", "Wrothgar"],
  [465, "The Blood-Splattered Shield", "a", "Rivenspire"],
  [6768, "Blood, Books, and Steel", "o", "High Isle"],
  [3006, "Bloodthorn Assassins", "a", "Glenumbra"],
  [6708, "Born of Grief", "s", "The Deadlands"],
  [4730, "Breaking the Shackle", "s", "Coldharbour"],
  [6762, "Buried at the Bay", "o", "High Isle"],
  [6132, "Buried Memories", "s", "Summerset"],
  [4337, "Buyer Beware", "o", "Malabal Tor"],
  [6245, "By River and Root", "s", "Murkmire"],
  [7025, "A Calamity of Fate", "s", "Telvanni Peninsula"],
  [4607, "Castle of the Worm (quest)", "m", ""],
  [6723, "The Celestial Palanquin", "s", "The Deadlands"],
  [6781, "A Chance for Peace", "s", "High Isle"],
  [4552, "Chasing Shadows", "m", ""],
  [6977, "Chronicle of Fate", "s", "Apocrypha"],
  [5534, "Cleaning House", "g", ""],
  [6976, "Conclave of Fate", "s", "Telvanni Peninsula"],
  [4832, "Council of the Five Companions", "m", ""],
  [6126, "The Crystal Tower", "s", "Summerset"],
  [6393, "The Dark Aeon", "s", "Southern Elsweyr"],
  [6476, "Dark Clouds Over Solitude", "s", "Western Skyrim"],
  [6554, "The Dark Heart", "s", "The Reach"],
  [5567, "Dark Revelations", "g", "Gold Coast"],
  [4474, "Daughter of Giants", "m", ""],
  [6481, "Daughter of the Wolf", "s", "Western Skyrim"],
  [6699, "Deadlight (quest)", "s", "The Deadlands"],
  [6259, "Death and Dreaming", "s", "Murkmire"],
  [3735, "The Death of Balreth", "a", "Stonefalls"],
  [7285, "The Deep Tombs of Xul-Haj", "s", "Solstice"],
  [6025, "Deepening Shadows", "s", "The Clockwork City"],
  [[4712, 4720], "The Den of Lorkhaj", "a", "Reaper's March"],
  [6550, "The Despot of Markarth", "s", "The Reach"],
  [6724, "Destruction Incarnate", "s", "The Deadlands"],
  [6003, "Divine Blessings", "s", "Vvardenfell"],
  [6401, "The Dragon's Lair", "s", "Southern Elsweyr"],
  [6404, "The Dragonguard", "s", "Southern Elsweyr"],
  [6852, "The Dream of Kasorayn", "s", "Galen"],
  [3910, "The Dream of the Hist", "a", "Shadowfen"],
  [6707, "The Durance Vile", "s", "The Deadlands"],
  [6552, "The End of Eternity", "s", "The Reach"],
  [4115, "Eternal Slumber", "a", "Eastmarch"],
  [3267, "The Fall of Faolchu", "a", "Glenumbra"],
  [5948, "Family Reunion", "o", "Vvardenfell"],
  [7077, "Fate of the Forgotten Prince", "s", "West Weald"],
  [6974, "Fate's Lost Dream", "s", "Telvanni Peninsula"],
  [6971, "Fate's Proxy", "s", "Telvanni Peninsula"],
  [6566, "A Feast of Souls", "s", "The Reach"],
  [5600, "Filling the Void", "g", "Gold Coast"],
  [4758, "The Final Assault", "s", "Coldharbour"],
  [7286, "The Final Dark", "s", "Solstice"],
  [[4712, 4720], "The First Step", "a", "Reaper's March"],
  [5556, "A Flawless Plan", "g", ""],
  [5549, "Forever Hold Your Peace", "g", ""],
  [7317, "The Gates of Mor Naril (quest)", "s", "Solstice"],
  [3634, "The General's Demise", "a", "Stonefalls"],
  [5597, "A Ghost from the Past", "g", "Gold Coast"],
  [7296, "The Gift of Death", "s", "Solstice"],
  [4847, "God of Schemes", "m", ""],
  [7393, "The Golden Knight", "o", "Solstice"],
  [4868, "The Grip of Madness", "a", "Grahtwood"],
  [6853, "Guardian of Y'ffelon", "s", "Galen"],
  [4836, "Halls of Torment (quest)", "m", ""],
  [4831, "The Harborage (quest)", "m", ""],
  [5922, "The Heart of a Telvanni", "o", "Vvardenfell"],
  [4386, "Heart of the Matter", "a", "Grahtwood"],
  [6660, "Heroes of Blackwood", "s", "Blackwood"],
  [6975, "A Hidden Fate", "s", "Apocrypha"],
  [6847, "The Hidden Lord", "s", "High Isle"],
  [6693, "Hope Springs Eternal", "s", "The Deadlands"],
  [7329, "Hunt for the Great Mage", "s", "Solstice"],
  [7078, "In Memory Of", "s", "West Weald"],
  [6057, "In Search of a Sponsor", "s", "The Clockwork City"],
  [7076, "Ithelia's Fury", "s", "West Weald"],
  [6848, "The Ivy Throne", "s", "Galen"],
  [6315, "Jode's Core (quest)", "s", "Northern Elsweyr"],
  [3831, "The Judgment of Veloth", "a", "Deshaan"],
  [6972, "Keeper of the Fate", "s", "Telvanni Peninsula"],
  [4606, "Keepers of the Shell", "a", "Shadowfen"],
  [7074, "King Nantharion's Gambit", "s", "West Weald"],
  [5447, "A King-Sized Problem", "s", "Wrothgar"],
  [6560, "Kingdom of Ash", "s", "The Reach"],
  [6696, "The Last Ambition", "s", "The Deadlands"],
  [4885, "A Lasting Winter", "a", "Grahtwood"],
  [5595, "A Lesson in Silence", "g", "Gold Coast"],
  [4972, "The Liberation of Northpoint", "a", "Rivenspire"],
  [4602, "Light from the Darkness", "s", "Coldharbour"],
  [6048, "The Light of Knowledge", "s", "The Clockwork City"],
  [4884, "The Lightless Remnant", "a", "Rivenspire"],
  [5532, "The Long Game", "g", ""],
  [6052, "Lost in the Gloam", "s", "The Clockwork City"],
  [6113, "Lost in Translation", "s", "Summerset"],
  [7061, "The Margins of Ire", "o", "Apocrypha"],
  [6266, "Missing in Murkmire", "s", "Murkmire"],
  [4479, "Motes in the Moonlight", "a", "Reaper's March"],
  [6619, "A Mysterious Event", "s", "Blackwood"],
  [6397, "New Moon Rising", "s", "Southern Elsweyr"],
  [4061, "One Victor, One King", "a", "Eastmarch"],
  [6399, "Order of the New Moon", "s", "Southern Elsweyr"],
  [4891, "The Parley", "a", "Bangkorai"],
  [5531, "Partners in Crime", "g", ""],
  [7071, "Paths of Chaos", "s", "West Weald"],
  [4765, "Pelidil's End", "a", "Greenshade"],
  [6753, "People of Import", "s", "High Isle"],
  [3797, "Plague Bringer", "a", "Deshaan"],
  [6403, "The Pride of Alkosh (quest)", "s", "Southern Elsweyr"],
  [6402, "The Pride of Elsweyr", "s", "Southern Elsweyr"],
  [5545, "Prison Break", "g", ""],
  [3235, "Purifying the Wyrd Tree", "a", "Glenumbra"],
  [5599, "Questions of Faith", "g", "Gold Coast"],
  [6336, "A Rage of Dragons", "s", "Northern Elsweyr"],
  [4452, "Reap What Is Sown", "a", "Malabal Tor"],
  [2192, "A Reckoning with Uwafa", "a", "Alik'r Desert"],
  [6409, "Reformation", "s", "Southern Elsweyr"],
  [7294, "The Regent of Sunport", "s", "Solstice"],
  [7073, "Relics of the Three Princes", "s", "West Weald"],
  [6244, "The Remnant of Argon (quest)", "s", "Murkmire"],
  [4143, "Restore the Silvenar", "a", "Malabal Tor"],
  [1633, "The Return of the Dream Shard", "a", "Stormhaven"],
  [4222, "Rites of the Queen", "a", "Auridon"],
  [3868, "Sadal's Final Defeat", "a", "Stonefalls"],
  [6849, "A Sea of Troubles", "s", "Galen"],
  [3817, "The Seal of Three", "a", "Deshaan"],
  [6570, "Second Chances", "s", "The Reach"],
  [6855, "Seeds of Destruction", "s", "Galen"],
  [7072, "Seeds of Suspicion", "s", "West Weald"],
  [4261, "Sever All Ties", "a", "Auridon"],
  [4867, "Shadow of Sancre Tor", "m", ""],
  [[3968, 4139, 4188], "Shattered Hopes", "a", "The Rift"],
  [6859, "The Siege of Vastyr", "s", "Galen"],
  [5540, "Signed in Blood", "g", "Gold Coast"],
  [467, "Sir Hughes' Fate", "a", "Stormhaven"],
  [4590, "The Skin-Stealer's Lair", "a", "Shadowfen"],
  [4117, "Songs of Sovngarde", "a", "Eastmarch"],
  [4296, "Soul Shriven in Coldharbour", "m", ""],
  [5596, "A Special Request", "g", "Gold Coast"],
  [6973, "Spirit of Fate", "s", "Telvanni Peninsula"],
  [[3968, 4139, 4188], "Stomping Sinmur", "a", "The Rift"],
  [4912, "Storming the Garrison", "a", "Bangkorai"],
  [6063, "The Strangeness of Seht", "s", "The Clockwork City"],
  [4690, "Striking at the Heart", "a", "Greenshade"],
  [6547, "The Study of Souls", "s", "The Reach"],
  [5482, "The Sublime Brazier", "s", "Imperial City"],
  [6246, "Sunken Treasure", "s", "Murkmire"],
  [6243, "The Swamp and the Serpent", "s", "Murkmire"],
  [4764, "The Tharn Speaks", "m", ""],
  [4750, "Throne of the Wilderking", "a", "Greenshade"],
  [[3968, 4139, 4188], "Through the Shroud", "a", "The Rift"],
  [6850, "Tides of Ruin", "s", "Galen"],
  [6765, "To Catch a Magus", "s", "High Isle"],
  [6050, "To The Clockwork City", "s", "The Clockwork City"],
  [4960, "To Walk on Far Shores", "a", "Bangkorai"],
  [6304, "Two Queens", "s", "Northern Elsweyr"],
  [6394, "Uneasy Alliances", "s", "Southern Elsweyr"],
  [6616, "An Unexpected Adversary", "s", "Blackwood"],
  [6991, "An Unhealthy Fate", "s", "Apocrypha"],
  [6046, "Unto the Dark", "s", "The Clockwork City"],
  [7075, "The Untraveled Road", "s", "West Weald"],
  [575, "Vaermina's Gambit", "a", "Stormhaven"],
  [4837, "Valley of Blades", "m", ""],
  [6466, "The Vampire Scholar", "s", "Western Skyrim"],
  [4345, "The Veil Falls", "a", "Auridon"],
  [6047, "Where Shadows Lie", "s", "The Clockwork City"],
  [6241, "Whispers in the Wood", "s", "Murkmire"],
  [7220, "The Wing of the Crow", "o", "The Scholarium"],
  [7284, "The Worm Turns", "s", "Solstice"],
  [5598, "The Wrath of Sithis", "g", "Gold Coast"],
  [7295, "The Writhing Wall", "s", "Solstice"],
];

/** The tutorials, newest first: completing any one is the tutorial's single skill point. [quest id, UESP page name, zone]. */
export const TUTORIAL_QUESTS: readonly (readonly [number, string, string])[] = [
  [6646, "The Gates of Adamant", "Isle of Balfiera"],
  [6455, "Bound in Blood", "Western Skyrim"],
  [6324, "Bright Moons, Warm Sands", "Northern Elsweyr"],
  [6143, "The Mind Trap", "Summerset"],
  [5804, "Broken Bonds", "Vvardenfell"],
];
