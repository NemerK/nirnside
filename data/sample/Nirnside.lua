-- Sample Nirnside SavedVariables (Update 50 / Season One era).
-- This mimics exactly what the NirnsideSnapshot addon writes on logout/ReloadUI,
-- so the parser, importer and UI can be developed and demoed without the game.
-- Region EU, one @account, ESO+ active.
NirnsideData =
{
    ["Default"] =
    {
        ["@AzuraStar"] =
        {
            ["$AccountWide"] =
            {
                ["version"] = 1,
                ["displayName"] = "@AzuraStar",
                ["region"] = "EU",
                ["apiVersion"] = 101046,
                ["esoPlus"] = true,
                ["lastSnapshot"] = 1757800920,
                ["gold"] = 4218764,
                ["currencies"] =
                {
                    ["transmuteCrystals"] = 812,
                    ["bankGold"] = 500000,
                    ["telVar"] = 15230,
                    ["alliancePoints"] = 402118,
                    ["writVouchers"] = 6640,
                    ["eventTickets"] = 12,
                    ["undauntedKeys"] = 21,
                    ["crowns"] = 2295,
                    ["crownGems"] = 456,
                    ["seals"] = 15575,
                    ["outfitChangeTokens"] = 15,
                    ["archivalFortunes"] = 780,
                    ["imperialFragments"] = 3179,
                    ["tomePoints"] = 4923,
                    ["premiumTomeTokens"] = 10,
                    ["cachesOfTomePoints"] = 3,
                    ["tradeBars"] = 11156,
                },
                ["guilds"] =
                {
                    {
                        ["name"] = "Tamriel Trade Co",
                        ["rank"] = "Merchant",
                        ["trader"] = true,
                    },
                    {
                        ["name"] = "Nightfall Raiders",
                        ["rank"] = "Officer",
                        ["trader"] = false,
                    },
                    {
                        ["name"] = "Housing & Chill",
                        ["rank"] = "Member",
                        ["trader"] = false,
                    },
                },
                ["houses"] =
                {
                    { ["collectibleId"] = 1207, ["houseId"] = 1, ["name"] = "Snugpod", ["location"] = "Grahtwood", ["icon"] = "/esoui/art/icons/housing_uni_inc_housingpreview_snugpod.dds", ["primary"] = false },
                    { ["collectibleId"] = 2114, ["houseId"] = 46, ["name"] = "Grand Psijic Villa", ["location"] = "Artaeum", ["icon"] = "/esoui/art/icons/housing_uni_inc_housingpreview_psijicvilla.dds", ["primary"] = true },
                    { ["collectibleId"] = 1244, ["houseId"] = 14, ["name"] = "Hunding's Palatial Hall", ["location"] = "Hew's Bane", ["primary"] = false },
                    { ["collectibleId"] = 1725, ["houseId"] = 36, ["name"] = "Linchal Grand Manor", ["location"] = "Gold Coast", ["primary"] = false },
                    { ["collectibleId"] = 2312, ["houseId"] = 55, ["name"] = "The Fair Winds", ["location"] = "High Isle", ["primary"] = false },
                    { ["collectibleId"] = 2550, ["houseId"] = 68, ["name"] = "Frostvault Chasm", ["location"] = "Eastmarch", ["primary"] = false },
                },
                ["outfitStyles"] =
                {
                    {
                        ["name"] = "Hats",
                        ["groups"] =
                        {
                            { ["name"] = "High Elf", ["styles"] = { { ["collectibleId"] = 5011, ["name"] = "High Elf Hat", ["unlocked"] = true, ["itemStyleId"] = 7, ["icon"] = "/esoui/art/icons/gear_altmer_head_d.dds" }, { ["collectibleId"] = 5012, ["name"] = "High Elf Hood", ["unlocked"] = true, ["itemStyleId"] = 7 } } },
                            { ["name"] = "Dark Elf", ["styles"] = { { ["collectibleId"] = 5021, ["name"] = "Dark Elf Hat", ["unlocked"] = true, ["itemStyleId"] = 4 }, { ["collectibleId"] = 5022, ["name"] = "Dark Elf Hood", ["unlocked"] = false, ["itemStyleId"] = 4 } } },
                            { ["name"] = "Dwemer", ["styles"] = { { ["collectibleId"] = 5031, ["name"] = "Dwemer Hat", ["unlocked"] = false, ["itemStyleId"] = 14 } } },
                        },
                    },
                    {
                        ["name"] = "Light Armor",
                        ["groups"] =
                        {
                            { ["name"] = "High Elf", ["styles"] = { { ["collectibleId"] = 5111, ["name"] = "High Elf Robe", ["unlocked"] = true, ["itemStyleId"] = 7 }, { ["collectibleId"] = 5112, ["name"] = "High Elf Jerkin", ["unlocked"] = true, ["itemStyleId"] = 7 }, { ["collectibleId"] = 5113, ["name"] = "High Elf Epaulets", ["unlocked"] = true, ["itemStyleId"] = 7 } } },
                            { ["name"] = "Ancient Elf", ["styles"] = { { ["collectibleId"] = 5121, ["name"] = "Ancient Elf Robe", ["unlocked"] = true, ["itemStyleId"] = 11 }, { ["collectibleId"] = 5122, ["name"] = "Ancient Elf Jerkin", ["unlocked"] = false, ["itemStyleId"] = 11 } } },
                        },
                    },
                    {
                        ["name"] = "Weapons",
                        ["groups"] =
                        {
                            { ["name"] = "High Elf", ["styles"] = { { ["collectibleId"] = 5211, ["name"] = "High Elf Sword", ["unlocked"] = true, ["itemStyleId"] = 7 }, { ["collectibleId"] = 5212, ["name"] = "High Elf Bow", ["unlocked"] = true, ["itemStyleId"] = 7 } } },
                            { ["name"] = "Dwemer", ["styles"] = { { ["collectibleId"] = 5221, ["name"] = "Dwemer Sword", ["unlocked"] = false, ["itemStyleId"] = 14 }, { ["collectibleId"] = 5222, ["name"] = "Dwemer Shield", ["unlocked"] = true, ["itemStyleId"] = 14 } } },
                            { ["name"] = "Soul-Shriven", ["styles"] = { { ["collectibleId"] = 5231, ["name"] = "Soul-Shriven Sword", ["unlocked"] = true, ["itemStyleId"] = 29 } } },
                        },
                    },
                },
                ["mythics"] =
                {
                    {
                        ["setId"] = 574,
                        ["name"] = "Ring of the Pale Order",
                        ["collected"] = false,
                        ["leads"] =
                        {
                            { ["antiquityId"] = 5741, ["name"] = "Aurmine Ancestral Signet", ["recovered"] = true, ["hasLead"] = false },
                            { ["antiquityId"] = 5742, ["name"] = "Direnni Elegy Loop", ["recovered"] = false, ["hasLead"] = true, ["zone"] = "Alik'r Desert" },
                            { ["antiquityId"] = 5743, ["name"] = "Onyx Accent Stones", ["recovered"] = false, ["hasLead"] = false },
                            { ["antiquityId"] = 5744, ["name"] = "Order-Etched Gallery Rail", ["recovered"] = false, ["hasLead"] = false },
                            { ["antiquityId"] = 5745, ["name"] = "Pale Order's Golden Band", ["recovered"] = true, ["hasLead"] = false },
                        },
                    },
                    {
                        ["setId"] = 583,
                        ["name"] = "Spaulder of Ruin",
                        ["collected"] = false,
                        ["leads"] =
                        {
                            { ["antiquityId"] = 5831, ["name"] = "Petrified Daedroth Horn", ["recovered"] = true, ["hasLead"] = false },
                            { ["antiquityId"] = 5832, ["name"] = "Void Alloy Rivets", ["recovered"] = false, ["hasLead"] = false },
                            { ["antiquityId"] = 5833, ["name"] = "Void Alloy Lame Plates", ["recovered"] = true, ["hasLead"] = false },
                            { ["antiquityId"] = 5834, ["name"] = "Aureal Armor Glaze", ["recovered"] = false, ["hasLead"] = true, ["zone"] = "The Deadlands" },
                            { ["antiquityId"] = 5835, ["name"] = "Clannfear Leather Strapping", ["recovered"] = true, ["hasLead"] = false },
                        },
                    },
                },
                ["characters"] =
                {
                    {
                        ["id"] = "char-001",
                        ["name"] = "Sings-With-Shadows",
                        ["class"] = "Nightblade",
                        ["race"] = "Khajiit",
                        ["alliance"] = "Aldmeri Dominion",
                        ["gender"] = "Female",
                        ["level"] = 50,
                        ["championPoints"] = 3600,
                        ["gold"] = 2718764,
                        ["telVar"] = 15230,
                        ["alliancePoints"] = 280000,
                        ["archivedAt"] = nil,
                        ["mundus"] = "The Shadow",
                        ["attributes"] = { ["magicka"] = 0, ["health"] = 15, ["stamina"] = 49 },
                        ["vampire"] = { ["isVampire"] = true, ["stage"] = 3 },
                        ["werewolf"] = { ["isWerewolf"] = false },
                        ["classMastery"] = false,
                        ["classMasteries"] = { "Assassination", "Ardent Flame", "Herald of the Tome" },
                        ["lastSeen"] = 1757800920,
                        ["skillLines"] =
                        {
                            {
                                ["name"] = "Assassination",
                                ["category"] = "Class",
                                ["rank"] = 50,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Merciless Resolve",
                                        ["rank"] = 4,
                                        ["morph"] = 2,
                                        ["purchased"] = true,
                                        ["skillStyle"] = "Order of the Hour",
                                        ["description"] = "|cffffffA spectral arrow that deals |cFFCC00Magic Damage|r and heals you.|r",
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Grim Focus", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Relentless Focus", ["rank"] = 3, ["purchased"] = true, ["xp"] = 1200, ["xpMin"] = 800, ["xpMax"] = 2000 },
                                            { ["slot"] = 2, ["name"] = "Merciless Resolve", ["rank"] = 4, ["purchased"] = true, ["description"] = "|cffffffA spectral arrow that deals |cFFCC00Magic Damage|r and heals you.|r" },
                                        },
                                    },
                                    {
                                        ["name"] = "Killer's Blade",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Assassin's Blade", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Killer's Blade", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Impale", ["rank"] = 4, ["purchased"] = true },
                                        },
                                    },
                                    {
                                        ["name"] = "Death Stroke",
                                        ["rank"] = 4,
                                        ["morph"] = 0,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Death Stroke", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Incapacitating Strike", ["rank"] = 4, ["purchased"] = false },
                                            { ["slot"] = 2, ["name"] = "Soul Harvest", ["rank"] = 2, ["purchased"] = false },
                                        },
                                    },
                                    {
                                        ["name"] = "Master Assassin",
                                        ["rank"] = 2,
                                        ["morph"] = nil,
                                        ["purchased"] = true,
                                        ["passive"] = true,
                                        ["maxRank"] = 2,
                                    },
                                },
                            },
                            {
                                ["name"] = "Herald of the Tome",
                                ["category"] = "Class",
                                ["rank"] = 38,
                                ["subclassed"] = true,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Exhausting Fatecarver",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Fatecarver", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Exhausting Fatecarver", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Pragmatic Fatecarver", ["purchased"] = false },
                                        },
                                    },
                                    {
                                        ["name"] = "The Unblinking Eye",
                                        ["rank"] = 3,
                                        ["morph"] = 0,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "The Unblinking Eye", ["rank"] = 3, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "The Languid Eye", ["purchased"] = false },
                                            { ["slot"] = 2, ["name"] = "The Tide King's Gaze", ["purchased"] = false },
                                        },
                                    },
                                },
                            },
                            {
                                ["name"] = "Shadow",
                                ["category"] = "Class",
                                ["rank"] = 50,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Shadowy Disguise",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Shadow Cloak", ["rank"] = 4, ["purchased"] = false },
                                            { ["slot"] = 1, ["name"] = "Shadowy Disguise", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Dark Cloak", ["rank"] = 2, ["purchased"] = false },
                                        },
                                    },
                                    {
                                        ["name"] = "Blur",
                                        ["rank"] = 4,
                                        ["morph"] = 0,
                                        ["purchased"] = false,
                                        ["description"] = "|cffffffReduces damage taken and grants Major Evasion.|r",
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Blur", ["rank"] = 4, ["purchased"] = false, ["description"] = "|cffffffReduces damage taken and grants Major Evasion.|r" },
                                            { ["slot"] = 1, ["name"] = "Mirage", ["rank"] = 4, ["purchased"] = false },
                                            { ["slot"] = 2, ["name"] = "Double Take", ["rank"] = 2, ["purchased"] = false },
                                        },
                                    },
                                    {
                                        ["name"] = "Path of Darkness",
                                        ["rank"] = 0,
                                        ["morph"] = 0,
                                        ["purchased"] = false,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Path of Darkness", ["purchased"] = false },
                                            { ["slot"] = 1, ["name"] = "Twisting Path", ["purchased"] = false },
                                            { ["slot"] = 2, ["name"] = "Refreshing Path", ["purchased"] = false },
                                        },
                                    },
                                },
                            },
                            {
                                ["name"] = "Dual Wield",
                                ["category"] = "Weapon",
                                ["rank"] = 50,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Bloodthirst",
                                        ["rank"] = 4,
                                        ["morph"] = 2,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Flurry", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Rapid Strikes", ["rank"] = 2, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Bloodthirst", ["rank"] = 4, ["purchased"] = true },
                                        },
                                    },
                                    {
                                        ["name"] = "Traveling Knife",
                                        ["rank"] = 1,
                                        ["purchased"] = true,
                                        ["crafted"] = true,
                                        ["scribed"] = true,
                                        ["scripts"] = { "Physical Damage", "Lingering Torment", "Force" },
                                        ["icon"] = "/esoui/art/icons/ability_grimoire_dualwield.dds",
                                        ["description"] = "|cffffffThrow a knife that can be recalled, striking enemies on the way out and back.|r",
                                        ["morphs"] = {},
                                    },
                                },
                            },
                            {
                                ["name"] = "Vampire",
                                ["category"] = "World",
                                ["rank"] = 10,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Swarming Scion",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Blood Scion", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Swarming Scion", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Perfect Scion", ["purchased"] = false },
                                        },
                                    },
                                    {
                                        ["name"] = "Vampiric Drain",
                                        ["rank"] = 3,
                                        ["morph"] = 0,
                                        ["purchased"] = false,
                                        ["description"] = "|cffffffSiphon health from an enemy.|r",
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Vampiric Drain", ["rank"] = 3, ["purchased"] = false, ["description"] = "|cffffffSiphon health from an enemy.|r" },
                                            { ["slot"] = 1, ["name"] = "Drain Vigor", ["rank"] = 1, ["purchased"] = false },
                                            { ["slot"] = 2, ["name"] = "Exhilarating Drain", ["rank"] = 2, ["purchased"] = false },
                                        },
                                    },
                                },
                            },
                            {
                                ["name"] = "Soul Magic",
                                ["category"] = "Guild",
                                ["rank"] = 6,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Wield Soul",
                                        ["rank"] = 1,
                                        ["purchased"] = true,
                                        ["crafted"] = true,
                                        ["scribed"] = true,
                                        ["scripts"] = { "Magic Damage", "Class Flourish", "Berserk" },
                                        ["icon"] = "/esoui/art/icons/ability_grimoire_soulmagic1.dds",
                                        ["description"] = "|cffffffConjure a soul-bound weapon to strike an enemy and apply an effect.|r",
                                        ["morphs"] = {},
                                    },
                                    {
                                        ["name"] = "Soul Burst",
                                        ["rank"] = 0,
                                        ["purchased"] = false,
                                        ["crafted"] = true,
                                        ["scribed"] = false,
                                        ["scripts"] = {},
                                        ["icon"] = "/esoui/art/icons/ability_grimoire_soulmagic2.dds",
                                        ["description"] = "|cffffffUnleash a burst of soul energy around you.|r",
                                        ["morphs"] = {},
                                    },
                                },
                            },
                            {
                                ["name"] = "Mages Guild",
                                ["category"] = "Guild",
                                ["rank"] = 10,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Ulfsild's Contingency",
                                        ["rank"] = 1,
                                        ["purchased"] = true,
                                        ["crafted"] = true,
                                        ["scribed"] = true,
                                        ["scripts"] = { "Flame Damage", "Warrior's Opportunity", "Vulnerability" },
                                        ["icon"] = "/esoui/art/icons/ability_grimoire_magesguild.dds",
                                        ["description"] = "|cffffffPlace a rune that stores your next abilities and detonates them for area damage.|r",
                                        ["morphs"] = {},
                                    },
                                },
                            },
                            {
                                ["name"] = "Scribing",
                                ["category"] = "World",
                                ["rank"] = 5,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Scribing",
                                        ["rank"] = 1,
                                        ["purchased"] = true,
                                        ["passive"] = true,
                                        ["maxRank"] = 1,
                                        ["description"] = "|cffffffAllows you to scribe scripts onto grimoires.|r",
                                    },
                                },
                            },
                        },
                        ["champion"] =
                        {
                            {
                                ["name"] = "Warfare",
                                ["stars"] =
                                {
                                    { ["name"] = "Deadly Aim", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Master-at-Arms", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Backstabber", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Fighting Finesse", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Wrathful Strikes", ["points"] = 50, ["slotted"] = false },
                                },
                            },
                            {
                                ["name"] = "Fitness",
                                ["stars"] =
                                {
                                    { ["name"] = "Boundless Vitality", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Fortified", ["points"] = 20, ["slotted"] = true },
                                    { ["name"] = "Rejuvenation", ["points"] = 50, ["slotted"] = false },
                                },
                            },
                            {
                                ["name"] = "Craft",
                                ["stars"] =
                                {
                                    { ["name"] = "Steed's Blessing", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Gifted Rider", ["points"] = 75, ["slotted"] = true },
                                    { ["name"] = "Treasure Hunter", ["points"] = 50, ["slotted"] = true },
                                },
                            },
                        },
                        ["equipped"] =
                        {
                            { ["slot"] = "Head", ["bar"] = nil, ["name"] = "Slimecraw's Helm", ["icon"] = "/esoui/art/icons/gear_undauntedcrocodile_head_a.dds", ["quality"] = "legendary", ["setName"] = "Slimecraw", ["trait"] = "Divines", ["enchant"] = "Max Magicka" },
                            { ["slot"] = "Chest", ["bar"] = nil, ["name"] = "Coral Riptide Jack", ["icon"] = "/esoui/art/icons/gear_amenossea_med_chest_a.dds", ["quality"] = "legendary", ["setName"] = "Coral Riptide", ["trait"] = "Divines", ["enchant"] = "Max Stamina" },
                            { ["slot"] = "Shoulders", ["bar"] = nil, ["name"] = "Slimecraw's Pauldron", ["icon"] = "/esoui/art/icons/gear_undauntedcrocodile_shoulders_a.dds", ["quality"] = "legendary", ["setName"] = "Slimecraw", ["trait"] = "Divines", ["enchant"] = "Max Stamina" },
                            { ["slot"] = "Main Hand", ["bar"] = "front", ["name"] = "Coral Riptide Dagger", ["icon"] = "/esoui/art/icons/gear_amenossea_dagger_a.dds", ["quality"] = "legendary", ["setName"] = "Coral Riptide", ["trait"] = "Nirnhoned", ["enchant"] = "Weapon Damage", ["scribing"] = {} },
                            { ["slot"] = "Off Hand", ["bar"] = "front", ["name"] = "Coral Riptide Dagger", ["icon"] = "/esoui/art/icons/gear_amenossea_dagger_a.dds", ["quality"] = "legendary", ["setName"] = "Coral Riptide", ["trait"] = "Sharpened", ["enchant"] = "Flame Damage" },
                            { ["slot"] = "Main Hand", ["bar"] = "back", ["name"] = "Sul-Xan's Bow", ["icon"] = "/esoui/art/icons/gear_rockgrove_bow_a.dds", ["quality"] = "legendary", ["setName"] = "Sul-Xan's Torment", ["trait"] = "Infused", ["enchant"] = "Weakening", ["scribing"] = { "Ulfsild's Contingency" } },
                        },
                        ["companions"] =
                        {
                            { ["name"] = "Azandar al-Cybiades", ["rapport"] = "Cherished", ["level"] = 20 },
                            { ["name"] = "Sharp-as-Night", ["rapport"] = "Allied", ["level"] = 20 },
                        },
                        ["scribingScripts"] =
                        {
                            "Physical Damage",
                            "Pull",
                            "Force",
                            "Magic Damage",
                            "Class Flourish",
                            "Berserk",
                            "Flame Damage",
                            "Lingering Torment",
                            "Vulnerability",
                        },
                        ["research"] =
                        {
                            ["crafts"] =
                            {
                                {
                                    ["craft"] = "blacksmithing",
                                    ["name"] = "Blacksmithing",
                                    ["maxSlots"] = 3,
                                    ["lines"] =
                                    {
                                        { ["name"] = "Axe", ["traits"] = { { ["name"] = "Powered", ["known"] = true }, { ["name"] = "Charged", ["known"] = true }, { ["name"] = "Precise", ["known"] = true }, { ["name"] = "Infused", ["known"] = true }, { ["name"] = "Defending", ["known"] = true }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Sharpened", ["known"] = true }, { ["name"] = "Decisive", ["known"] = true }, { ["name"] = "Nirnhoned", ["known"] = true } } },
                                        { ["name"] = "Mace", ["traits"] = { { ["name"] = "Powered", ["known"] = true }, { ["name"] = "Charged", ["known"] = true }, { ["name"] = "Precise", ["known"] = true }, { ["name"] = "Infused", ["known"] = true }, { ["name"] = "Defending", ["known"] = true }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Sharpened", ["known"] = true }, { ["name"] = "Decisive", ["known"] = false }, { ["name"] = "Nirnhoned", ["known"] = false, ["researching"] = true, ["remainingSeconds"] = 1051200 } } },
                                        { ["name"] = "Helm", ["traits"] = { { ["name"] = "Sturdy", ["known"] = true }, { ["name"] = "Impenetrable", ["known"] = true }, { ["name"] = "Reinforced", ["known"] = true }, { ["name"] = "Well-fitted", ["known"] = false }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Infused", ["known"] = true }, { ["name"] = "Invigorating", ["known"] = false }, { ["name"] = "Divines", ["known"] = true }, { ["name"] = "Nirnhoned", ["known"] = false } } },
                                    },
                                },
                                {
                                    ["craft"] = "clothing",
                                    ["name"] = "Clothing",
                                    ["maxSlots"] = 3,
                                    ["lines"] =
                                    {
                                        { ["name"] = "Robe", ["traits"] = { { ["name"] = "Sturdy", ["known"] = true }, { ["name"] = "Impenetrable", ["known"] = true }, { ["name"] = "Reinforced", ["known"] = true }, { ["name"] = "Well-fitted", ["known"] = true }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Infused", ["known"] = false, ["researching"] = true, ["remainingSeconds"] = 522000 }, { ["name"] = "Invigorating", ["known"] = false }, { ["name"] = "Divines", ["known"] = true }, { ["name"] = "Nirnhoned", ["known"] = false } } },
                                        { ["name"] = "Jack", ["traits"] = { { ["name"] = "Sturdy", ["known"] = true }, { ["name"] = "Impenetrable", ["known"] = false }, { ["name"] = "Reinforced", ["known"] = true }, { ["name"] = "Well-fitted", ["known"] = false }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Infused", ["known"] = false }, { ["name"] = "Invigorating", ["known"] = false }, { ["name"] = "Divines", ["known"] = true }, { ["name"] = "Nirnhoned", ["known"] = false } } },
                                    },
                                },
                                {
                                    ["craft"] = "woodworking",
                                    ["name"] = "Woodworking",
                                    ["maxSlots"] = 3,
                                    ["lines"] =
                                    {
                                        { ["name"] = "Bow", ["traits"] = { { ["name"] = "Powered", ["known"] = true }, { ["name"] = "Charged", ["known"] = true }, { ["name"] = "Precise", ["known"] = true }, { ["name"] = "Infused", ["known"] = true }, { ["name"] = "Defending", ["known"] = true }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Sharpened", ["known"] = true }, { ["name"] = "Decisive", ["known"] = true }, { ["name"] = "Nirnhoned", ["known"] = true } } },
                                        { ["name"] = "Shield", ["traits"] = { { ["name"] = "Sturdy", ["known"] = true }, { ["name"] = "Impenetrable", ["known"] = true }, { ["name"] = "Reinforced", ["known"] = false }, { ["name"] = "Well-fitted", ["known"] = false }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Infused", ["known"] = false }, { ["name"] = "Invigorating", ["known"] = false }, { ["name"] = "Divines", ["known"] = false }, { ["name"] = "Nirnhoned", ["known"] = false } } },
                                    },
                                },
                                {
                                    ["craft"] = "jewelry",
                                    ["name"] = "Jewelry Crafting",
                                    ["maxSlots"] = 1,
                                    ["lines"] =
                                    {
                                        { ["name"] = "Necklace", ["traits"] = { { ["name"] = "Arcane", ["known"] = true }, { ["name"] = "Healthy", ["known"] = false }, { ["name"] = "Robust", ["known"] = true }, { ["name"] = "Infused", ["known"] = false }, { ["name"] = "Swift", ["known"] = true }, { ["name"] = "Harmony", ["known"] = false }, { ["name"] = "Triune", ["known"] = false }, { ["name"] = "Bloodthirsty", ["known"] = false }, { ["name"] = "Protective", ["known"] = false } } },
                                        { ["name"] = "Ring", ["traits"] = { { ["name"] = "Arcane", ["known"] = true }, { ["name"] = "Healthy", ["known"] = false }, { ["name"] = "Robust", ["known"] = false }, { ["name"] = "Infused", ["known"] = false }, { ["name"] = "Swift", ["known"] = true }, { ["name"] = "Harmony", ["known"] = false }, { ["name"] = "Triune", ["known"] = false }, { ["name"] = "Bloodthirsty", ["known"] = false }, { ["name"] = "Protective", ["known"] = false } } },
                                    },
                                },
                            },
                        },
                        ["motifs"] =
                        {
                            { ["name"] = "Crafting Motif 1: High Elf", ["known"] = 14, ["total"] = 14, ["chapters"] = { { ["name"] = "Axes", ["known"] = true }, { ["name"] = "Belts", ["known"] = true }, { ["name"] = "Boots", ["known"] = true }, { ["name"] = "Bows", ["known"] = true }, { ["name"] = "Chests", ["known"] = true }, { ["name"] = "Daggers", ["known"] = true }, { ["name"] = "Gloves", ["known"] = true }, { ["name"] = "Helmets", ["known"] = true }, { ["name"] = "Legs", ["known"] = true }, { ["name"] = "Maces", ["known"] = true }, { ["name"] = "Shields", ["known"] = true }, { ["name"] = "Shoulders", ["known"] = true }, { ["name"] = "Staves", ["known"] = true }, { ["name"] = "Swords", ["known"] = true } } },
                            { ["name"] = "Crafting Motif 2: Dark Elf", ["known"] = 14, ["total"] = 14, ["chapters"] = { { ["name"] = "Axes", ["known"] = true }, { ["name"] = "Belts", ["known"] = true }, { ["name"] = "Boots", ["known"] = true }, { ["name"] = "Bows", ["known"] = true }, { ["name"] = "Chests", ["known"] = true }, { ["name"] = "Daggers", ["known"] = true }, { ["name"] = "Gloves", ["known"] = true }, { ["name"] = "Helmets", ["known"] = true }, { ["name"] = "Legs", ["known"] = true }, { ["name"] = "Maces", ["known"] = true }, { ["name"] = "Shields", ["known"] = true }, { ["name"] = "Shoulders", ["known"] = true }, { ["name"] = "Staves", ["known"] = true }, { ["name"] = "Swords", ["known"] = true } } },
                            { ["name"] = "Crafting Motif 15: Dwemer", ["known"] = 3, ["total"] = 14, ["chapters"] = { { ["name"] = "Axes", ["known"] = true }, { ["name"] = "Belts", ["known"] = false }, { ["name"] = "Boots", ["known"] = false }, { ["name"] = "Bows", ["known"] = true }, { ["name"] = "Chests", ["known"] = false }, { ["name"] = "Daggers", ["known"] = false }, { ["name"] = "Gloves", ["known"] = false }, { ["name"] = "Helmets", ["known"] = false }, { ["name"] = "Legs", ["known"] = false }, { ["name"] = "Maces", ["known"] = false }, { ["name"] = "Shields", ["known"] = true }, { ["name"] = "Shoulders", ["known"] = false }, { ["name"] = "Staves", ["known"] = false }, { ["name"] = "Swords", ["known"] = false } } },
                            { ["name"] = "Crafting Motif 11: Ancient Elf", ["known"] = 8, ["total"] = 14, ["chapters"] = { { ["name"] = "Axes", ["known"] = true }, { ["name"] = "Belts", ["known"] = true }, { ["name"] = "Boots", ["known"] = true }, { ["name"] = "Bows", ["known"] = false }, { ["name"] = "Chests", ["known"] = true }, { ["name"] = "Daggers", ["known"] = false }, { ["name"] = "Gloves", ["known"] = true }, { ["name"] = "Helmets", ["known"] = true }, { ["name"] = "Legs", ["known"] = true }, { ["name"] = "Maces", ["known"] = false }, { ["name"] = "Shields", ["known"] = false }, { ["name"] = "Shoulders", ["known"] = true }, { ["name"] = "Staves", ["known"] = false }, { ["name"] = "Swords", ["known"] = false } } },
                            { ["name"] = "Crafting Motif 14: Daedric", ["known"] = 0, ["total"] = 14, ["chapters"] = { { ["name"] = "Axes", ["known"] = false }, { ["name"] = "Belts", ["known"] = false }, { ["name"] = "Boots", ["known"] = false }, { ["name"] = "Bows", ["known"] = false }, { ["name"] = "Chests", ["known"] = false }, { ["name"] = "Daggers", ["known"] = false }, { ["name"] = "Gloves", ["known"] = false }, { ["name"] = "Helmets", ["known"] = false }, { ["name"] = "Legs", ["known"] = false }, { ["name"] = "Maces", ["known"] = false }, { ["name"] = "Shields", ["known"] = false }, { ["name"] = "Shoulders", ["known"] = false }, { ["name"] = "Staves", ["known"] = false }, { ["name"] = "Swords", ["known"] = false } } },
                            { ["name"] = "Crafting Motif 29: Soul-Shriven", ["known"] = 1, ["total"] = 1, ["chapters"] = { { ["name"] = "Crafting Motif 29: Soul-Shriven Style", ["known"] = true } } },
                        },
                        ["recipeLists"] =
                        {
                            { ["name"] = "Meat Dishes", ["kind"] = "provisioning", ["known"] = 3, ["total"] = 4, ["recipes"] = { { ["name"] = "Chicken Breast", ["known"] = true, ["quality"] = 1 }, { ["name"] = "Beef Stew", ["known"] = true, ["quality"] = 2 }, { ["name"] = "Solitude Salmon Millet Soup", ["known"] = true, ["quality"] = 4 }, { ["name"] = "Orzorga's Red Frothgar", ["known"] = false, ["quality"] = 4 } } },
                            { ["name"] = "Fruit Dishes", ["kind"] = "provisioning", ["known"] = 2, ["total"] = 3, ["recipes"] = { { ["name"] = "Baked Apples", ["known"] = true, ["quality"] = 1 }, { ["name"] = "Cinnamon Grape Jelly", ["known"] = true, ["quality"] = 2 }, { ["name"] = "Fresh Apples and Eidar Cheese", ["known"] = false, ["quality"] = 3 } } },
                            { ["name"] = "Blueprints", ["kind"] = "furnishing", ["known"] = 2, ["total"] = 4, ["recipes"] = { { ["name"] = "Common Table, Square", ["known"] = true, ["quality"] = 1 }, { ["name"] = "High Elf Desk, Regal", ["known"] = true, ["quality"] = 3 }, { ["name"] = "Alinor Bookshelf, Grand", ["known"] = false, ["quality"] = 4 }, { ["name"] = "Psijic Table, Scryer's", ["known"] = false, ["quality"] = 5 } } },
                            { ["name"] = "Praxis", ["kind"] = "furnishing", ["known"] = 1, ["total"] = 3, ["recipes"] = { { ["name"] = "Rough Block, Stone", ["known"] = true, ["quality"] = 1 }, { ["name"] = "Ayleid Floor, Ancient", ["known"] = false, ["quality"] = 4 }, { ["name"] = "Deadlands Slab, Molten", ["known"] = false, ["quality"] = 4 } } },
                        },
                        ["wardrobe"] =
                        {
                            ["accountWide"] = false,
                            ["zones"] =
                            {
                                {
                                    ["tag"] = "GEN",
                                    ["name"] = "General",
                                    ["pages"] =
                                    {
                                        {
                                            ["id"] = 1,
                                            ["name"] = "Tank",
                                            ["setups"] =
                                            {
                                                {
                                                    ["name"] = "Trash",
                                                    ["gear"] =
                                                    {
                                                        { ["slot"] = "Head", ["name"] = "Nazaray Helm", ["setName"] = "Nazaray", ["trait"] = "Sturdy", ["quality"] = "legendary", ["icon"] = "/esoui/art/icons/gear_undglitteringgoad_head_a.dds", ["uid"] = "4611686018500000101", ["where"] = "worn" },
                                                        { ["slot"] = "Chest", ["name"] = "Pearlescent Ward Robe", ["setName"] = "Pearlescent Ward", ["trait"] = "Sturdy", ["quality"] = "legendary", ["uid"] = "4611686018500000102", ["where"] = "worn" },
                                                        { ["slot"] = "Main Hand", ["name"] = "Lucent Echoes Sword", ["setName"] = "Lucent Echoes", ["trait"] = "Infused", ["quality"] = "legendary", ["uid"] = "4611686018500000103", ["where"] = "bag" },
                                                        { ["slot"] = "Ring", ["name"] = "Ring of the Pale Order", ["setName"] = "Pale Order", ["trait"] = "Healthy", ["quality"] = "legendary", ["mythic"] = true, ["uid"] = "4611686018500000104", ["where"] = "worn" },
                                                    },
                                                    ["bars"] =
                                                    {
                                                        { ["bar"] = "front", ["skills"] = { { ["name"] = "Pierce Armor", ["icon"] = "/esoui/art/icons/ability_1handed_002_a.dds" }, { ["name"] = "Inner Rage" }, { ["name"] = "Heroic Slash" } } },
                                                        { ["bar"] = "back", ["skills"] = { { ["name"] = "Igneous Shield" }, { ["name"] = "Hardened Armor" } } },
                                                    },
                                                    ["cp"] = { "Ironclad", "Bracing Anchor", "Bulwark" },
                                                    ["food"] = { ["slot"] = "Food", ["name"] = "Bewitched Sugar Skulls" },
                                                },
                                                {
                                                    ["name"] = "Boss",
                                                    ["gear"] =
                                                    {
                                                        { ["slot"] = "Head", ["name"] = "Archdruid Devyric Helm", ["setName"] = "Archdruid Devyric", ["trait"] = "Sturdy", ["quality"] = "legendary", ["uid"] = "4611686018500000105", ["where"] = "bank" },
                                                        { ["slot"] = "Chest", ["name"] = "Turning Tide Cuirass", ["setName"] = "Turning Tide", ["trait"] = "Reinforced", ["quality"] = "legendary", ["uid"] = "4611686018500000106", ["where"] = "elsewhere" },
                                                    },
                                                    ["bars"] =
                                                    {
                                                        { ["bar"] = "front", ["skills"] = { { ["name"] = "Pierce Armor" }, { ["name"] = "Tremorscale" } } },
                                                        { ["bar"] = "back", ["skills"] = { { ["name"] = "Aggressive Horn" } } },
                                                    },
                                                    ["cp"] = { "Ironclad", "Duelist's Rebuff" },
                                                    ["food"] = nil,
                                                },
                                            },
                                        },
                                        {
                                            ["id"] = 2,
                                            ["name"] = "DPS",
                                            ["setups"] =
                                            {
                                                {
                                                    ["name"] = "Single Target",
                                                    ["gear"] =
                                                    {
                                                        { ["slot"] = "Main Hand", ["name"] = "Coral Riptide Dagger", ["setName"] = "Coral Riptide", ["trait"] = "Nirnhoned", ["quality"] = "legendary" },
                                                    },
                                                    ["bars"] =
                                                    {
                                                        { ["bar"] = "front", ["skills"] = { { ["name"] = "Merciless Resolve" }, { ["name"] = "Killer's Blade" } } },
                                                        { ["bar"] = "back", ["skills"] = { { ["name"] = "Fatecarver" } } },
                                                    },
                                                    ["cp"] = { "Deadly Aim", "Master-at-Arms" },
                                                    ["food"] = { ["slot"] = "Food", ["name"] = "Lava Foot Soup-and-Saltrice" },
                                                },
                                            },
                                        },
                                    },
                                },
                                {
                                    ["tag"] = "CR",
                                    ["name"] = "Cloudrest",
                                    ["pages"] =
                                    {
                                        {
                                            ["id"] = 1,
                                            ["name"] = "Main",
                                            ["setups"] =
                                            {
                                                {
                                                    ["name"] = "Z'Maja",
                                                    ["gear"] =
                                                    {
                                                        { ["slot"] = "Head", ["name"] = "Nazaray Helm", ["setName"] = "Nazaray", ["trait"] = "Sturdy", ["quality"] = "legendary" },
                                                    },
                                                    ["bars"] =
                                                    {
                                                        { ["bar"] = "front", ["skills"] = { { ["name"] = "Pierce Armor" } } },
                                                        { ["bar"] = "back", ["skills"] = { { ["name"] = "Aggressive Horn" } } },
                                                    },
                                                    ["cp"] = {},
                                                    ["food"] = nil,
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        ["dailies"] =
                        {
                            ["dayKey"] = "2025-09-13",
                            ["resetAt"] = 1757865600,
                            ["capturedAt"] = 1757800920,
                            ["randomNormal"] = { ["status"] = "cooldown", ["remainingSeconds"] = 28380 },
                            ["randomVeteran"] = { ["status"] = "available" },
                            ["writs"] =
                            {
                                { ["craft"] = "blacksmithing", ["name"] = "Blacksmith Writ", ["status"] = "done" },
                                { ["craft"] = "clothing", ["name"] = "Clothier Writ", ["status"] = "done" },
                                { ["craft"] = "woodworking", ["name"] = "Woodworker Writ", ["status"] = "done" },
                                { ["craft"] = "enchanting", ["name"] = "Enchanter Writ", ["status"] = "done" },
                                { ["craft"] = "alchemy", ["name"] = "Alchemist Writ", ["status"] = "accepted" },
                                { ["craft"] = "provisioning", ["name"] = "Provisioner Writ", ["status"] = "done" },
                                { ["craft"] = "jewelry", ["name"] = "Jewelry Crafting Writ", ["status"] = "unknown" },
                            },
                            ["pledges"] =
                            {
                                { ["giver"] = "maj", ["giverName"] = "Maj al-Ragath", ["dungeon"] = "Fungal Grotto I", ["status"] = "done", ["hardMode"] = false, ["difficulty"] = "normal" },
                                { ["giver"] = "glirion", ["giverName"] = "Glirion the Redbeard", ["dungeon"] = "City of Ash II", ["status"] = "ready", ["hardMode"] = true, ["difficulty"] = "veteran", ["inJournal"] = true },
                                { ["giver"] = "urgarlag", ["giverName"] = "Urgarlag Chief-bane", ["status"] = "unknown" },
                            },
                            ["worldBosses"] =
                            {
                                { ["zone"] = "wrothgar", ["questId"] = 5522, ["name"] = "", ["status"] = "accepted" },
                                { ["zone"] = "gold-coast", ["questId"] = 5605, ["name"] = "", ["status"] = "done" },
                            },
                            ["zoneDailiesKnown"] = true,
                            ["zoneDailies"] =
                            {
                                { ["zone"] = "summerset", ["kind"] = "delve", ["questId"] = 6159, ["name"] = "Culling Serpents", ["status"] = "done" },
                                { ["zone"] = "summerset", ["kind"] = "event", ["questId"] = 6166, ["name"] = "Sinking Summerset", ["status"] = "accepted" },
                                { ["zone"] = "northern-elsweyr", ["kind"] = "event", ["questId"] = 6357, ["name"] = "Dragon Hunt", ["status"] = "done" },
                            },
                        },
                    },
                    {
                        ["id"] = "char-002",
                        ["name"] = "Draugr-Bane",
                        ["class"] = "Dragonknight",
                        ["race"] = "Nord",
                        ["alliance"] = "Ebonheart Pact",
                        ["gender"] = "Male",
                        ["level"] = 50,
                        ["championPoints"] = 3600,
                        ["gold"] = 1000000,
                        ["telVar"] = 0,
                        ["alliancePoints"] = 122118,
                        ["archivedAt"] = nil,
                        ["mundus"] = "The Lord",
                        ["attributes"] = { ["magicka"] = 0, ["health"] = 64, ["stamina"] = 0 },
                        ["vampire"] = { ["isVampire"] = false, ["stage"] = 0 },
                        ["werewolf"] = { ["isWerewolf"] = true },
                        ["classMastery"] = true,
                        ["lastSeen"] = 1757714520,
                        ["skillLines"] =
                        {
                            {
                                ["name"] = "Draconic Power",
                                ["category"] = "Class",
                                ["rank"] = 50,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Green Dragon Blood",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Dragon Blood", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Green Dragon Blood", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Coagulating Blood", ["rank"] = 2, ["purchased"] = true },
                                        },
                                    },
                                },
                            },
                            {
                                ["name"] = "Class Mastery",
                                ["category"] = "Class",
                                ["rank"] = 1,
                                ["subclassed"] = false,
                                ["classMastery"] = true,
                                ["abilities"] =
                                {
                                    { ["name"] = "Inexorable Descent", ["rank"] = 1, ["purchased"] = true, ["passive"] = true },
                                    { ["name"] = "Booming Voice", ["rank"] = 1, ["purchased"] = true, ["passive"] = true },
                                    { ["name"] = "Wildfire Embers", ["rank"] = 0, ["purchased"] = false, ["passive"] = true },
                                    { ["name"] = "Resolute Defense", ["rank"] = 0, ["purchased"] = false, ["passive"] = true },
                                    { ["name"] = "Lead from the Front", ["rank"] = 0, ["purchased"] = false, ["passive"] = true },
                                },
                            },
                            {
                                ["name"] = "Werewolf",
                                ["category"] = "World",
                                ["rank"] = 10,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Pack Leader",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Werewolf Transformation", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Pack Leader", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Werewolf Berserker", ["purchased"] = false },
                                        },
                                    },
                                    {
                                        ["name"] = "Hircine's Fortitude",
                                        ["rank"] = 4,
                                        ["morph"] = 2,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Hircine's Bounty", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Hircine's Rage", ["rank"] = 3, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Hircine's Fortitude", ["rank"] = 4, ["purchased"] = true },
                                        },
                                    },
                                },
                            },
                            {
                                ["name"] = "One Hand and Shield",
                                ["category"] = "Weapon",
                                ["rank"] = 50,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Pierce Armor",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Puncture", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Pierce Armor", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Ransack", ["purchased"] = false },
                                        },
                                    },
                                },
                            },
                        },
                        ["champion"] =
                        {
                            {
                                ["name"] = "Fitness",
                                ["stars"] =
                                {
                                    { ["name"] = "Boundless Vitality", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Bastion", ["points"] = 50, ["slotted"] = true },
                                    { ["name"] = "Ironclad", ["points"] = 50, ["slotted"] = true },
                                },
                            },
                        },
                        ["equipped"] =
                        {
                            { ["slot"] = "Head", ["bar"] = nil, ["name"] = "Nazaray Helm", ["quality"] = "legendary", ["setName"] = "Nazaray", ["trait"] = "Reinforced", ["enchant"] = "Max Health" },
                            { ["slot"] = "Chest", ["bar"] = nil, ["name"] = "Turning Tide Cuirass", ["quality"] = "legendary", ["setName"] = "Turning Tide", ["trait"] = "Reinforced", ["enchant"] = "Max Health" },
                            { ["slot"] = "Main Hand", ["bar"] = "front", ["name"] = "Lucent Echoes Sword", ["quality"] = "legendary", ["setName"] = "Lucent Echoes", ["trait"] = "Charged", ["enchant"] = "Crusher" },
                        },
                        ["companions"] = {},
                        ["scribingScripts"] = { "Pull", "Stun" },
                        ["research"] =
                        {
                            ["crafts"] =
                            {
                                {
                                    ["craft"] = "blacksmithing",
                                    ["name"] = "Blacksmithing",
                                    ["maxSlots"] = 3,
                                    ["lines"] =
                                    {
                                        { ["name"] = "Helm", ["traits"] = { { ["name"] = "Sturdy", ["known"] = true }, { ["name"] = "Impenetrable", ["known"] = true }, { ["name"] = "Reinforced", ["known"] = true }, { ["name"] = "Well-fitted", ["known"] = true }, { ["name"] = "Training", ["known"] = true }, { ["name"] = "Infused", ["known"] = true }, { ["name"] = "Invigorating", ["known"] = true }, { ["name"] = "Divines", ["known"] = true }, { ["name"] = "Nirnhoned", ["known"] = true } } },
                                        { ["name"] = "Sword", ["traits"] = { { ["name"] = "Powered", ["known"] = true }, { ["name"] = "Charged", ["known"] = false }, { ["name"] = "Precise", ["known"] = true }, { ["name"] = "Infused", ["known"] = true }, { ["name"] = "Defending", ["known"] = true }, { ["name"] = "Training", ["known"] = false }, { ["name"] = "Sharpened", ["known"] = false }, { ["name"] = "Decisive", ["known"] = false }, { ["name"] = "Nirnhoned", ["known"] = false } } },
                                    },
                                },
                                {
                                    ["craft"] = "jewelry",
                                    ["name"] = "Jewelry Crafting",
                                    ["maxSlots"] = 1,
                                    ["lines"] =
                                    {
                                        { ["name"] = "Necklace", ["traits"] = { { ["name"] = "Arcane", ["known"] = false }, { ["name"] = "Healthy", ["known"] = true }, { ["name"] = "Robust", ["known"] = true }, { ["name"] = "Infused", ["known"] = false }, { ["name"] = "Swift", ["known"] = false }, { ["name"] = "Harmony", ["known"] = false }, { ["name"] = "Triune", ["known"] = true }, { ["name"] = "Bloodthirsty", ["known"] = false }, { ["name"] = "Protective", ["known"] = true } } },
                                    },
                                },
                            },
                        },
                        ["motifs"] =
                        {
                            { ["name"] = "Crafting Motif 4: Nord", ["known"] = 14, ["total"] = 14, ["chapters"] = { { ["name"] = "Axes", ["known"] = true }, { ["name"] = "Belts", ["known"] = true }, { ["name"] = "Boots", ["known"] = true }, { ["name"] = "Bows", ["known"] = true }, { ["name"] = "Chests", ["known"] = true }, { ["name"] = "Daggers", ["known"] = true }, { ["name"] = "Gloves", ["known"] = true }, { ["name"] = "Helmets", ["known"] = true }, { ["name"] = "Legs", ["known"] = true }, { ["name"] = "Maces", ["known"] = true }, { ["name"] = "Shields", ["known"] = true }, { ["name"] = "Shoulders", ["known"] = true }, { ["name"] = "Staves", ["known"] = true }, { ["name"] = "Swords", ["known"] = true } } },
                            { ["name"] = "Crafting Motif 15: Dwemer", ["known"] = 14, ["total"] = 14, ["chapters"] = { { ["name"] = "Axes", ["known"] = true }, { ["name"] = "Belts", ["known"] = true }, { ["name"] = "Boots", ["known"] = true }, { ["name"] = "Bows", ["known"] = true }, { ["name"] = "Chests", ["known"] = true }, { ["name"] = "Daggers", ["known"] = true }, { ["name"] = "Gloves", ["known"] = true }, { ["name"] = "Helmets", ["known"] = true }, { ["name"] = "Legs", ["known"] = true }, { ["name"] = "Maces", ["known"] = true }, { ["name"] = "Shields", ["known"] = true }, { ["name"] = "Shoulders", ["known"] = true }, { ["name"] = "Staves", ["known"] = true }, { ["name"] = "Swords", ["known"] = true } } },
                        },
                        ["recipeLists"] =
                        {
                            { ["name"] = "Meat Dishes", ["kind"] = "provisioning", ["known"] = 1, ["total"] = 4, ["recipes"] = { { ["name"] = "Chicken Breast", ["known"] = true, ["quality"] = 1 }, { ["name"] = "Beef Stew", ["known"] = false, ["quality"] = 2 }, { ["name"] = "Solitude Salmon Millet Soup", ["known"] = false, ["quality"] = 4 }, { ["name"] = "Orzorga's Red Frothgar", ["known"] = false, ["quality"] = 4 } } },
                        },
                        ["dailies"] =
                        {
                            ["dayKey"] = "2025-09-12",
                            ["resetAt"] = 1757779200,
                            ["capturedAt"] = 1757714520,
                            ["randomNormal"] = { ["status"] = "done" },
                            ["randomVeteran"] = { ["status"] = "done" },
                            ["writs"] =
                            {
                                { ["craft"] = "blacksmithing", ["name"] = "Blacksmith Writ", ["status"] = "done" },
                                { ["craft"] = "clothing", ["name"] = "Clothier Writ", ["status"] = "done" },
                                { ["craft"] = "woodworking", ["name"] = "Woodworker Writ", ["status"] = "done" },
                                { ["craft"] = "enchanting", ["name"] = "Enchanter Writ", ["status"] = "done" },
                                { ["craft"] = "alchemy", ["name"] = "Alchemist Writ", ["status"] = "done" },
                                { ["craft"] = "provisioning", ["name"] = "Provisioner Writ", ["status"] = "done" },
                                { ["craft"] = "jewelry", ["name"] = "Jewelry Crafting Writ", ["status"] = "done" },
                            },
                            ["pledges"] =
                            {
                                { ["giver"] = "maj", ["giverName"] = "Maj al-Ragath", ["dungeon"] = "Spindleclutch II", ["status"] = "done", ["hardMode"] = true, ["difficulty"] = "veteran" },
                                { ["giver"] = "glirion", ["giverName"] = "Glirion the Redbeard", ["dungeon"] = "Direfrost Keep", ["status"] = "done", ["hardMode"] = true, ["difficulty"] = "veteran" },
                                { ["giver"] = "urgarlag", ["giverName"] = "Urgarlag Chief-bane", ["dungeon"] = "Stone Garden", ["status"] = "done", ["hardMode"] = false, ["difficulty"] = "veteran" },
                            },
                            ["worldBosses"] =
                            {
                                { ["zone"] = "wrothgar", ["questId"] = 5518, ["name"] = "", ["status"] = "done" },
                                { ["zone"] = "vvardenfell", ["questId"] = 5865, ["name"] = "", ["status"] = "done" },
                                { ["zone"] = "summerset", ["questId"] = 6085, ["name"] = "", ["status"] = "accepted" },
                            },
                            ["zoneDailiesKnown"] = true,
                            ["zoneDailies"] =
                            {
                                { ["zone"] = "wrothgar", ["kind"] = "delve", ["questId"] = 5507, ["name"] = "Breakfast of the Bizarre", ["status"] = "done" },
                                { ["zone"] = "summerset", ["kind"] = "delve", ["questId"] = 6152, ["name"] = "Pilgrimage's End", ["status"] = "ready" },
                                { ["zone"] = "summerset", ["kind"] = "event", ["questId"] = 6166, ["name"] = "Sinking Summerset", ["status"] = "done" },
                            },
                        },
                    },
                    {
                        ["id"] = "char-003",
                        ["name"] = "Bakes-Sweet-Rolls",
                        ["class"] = "Arcanist",
                        ["race"] = "High Elf",
                        ["alliance"] = "Aldmeri Dominion",
                        ["gender"] = "Female",
                        ["level"] = 32,
                        ["championPoints"] = 0,
                        ["gold"] = 0,
                        ["telVar"] = 0,
                        ["alliancePoints"] = 0,
                        ["archivedAt"] = nil,
                        ["mundus"] = "The Atronach",
                        ["attributes"] = { ["magicka"] = 20, ["health"] = 0, ["stamina"] = 0 },
                        ["vampire"] = { ["isVampire"] = false, ["stage"] = 0 },
                        ["werewolf"] = { ["isWerewolf"] = false },
                        ["classMastery"] = false,
                        ["lastSeen"] = nil,
                        ["skillLines"] = {},
                        ["champion"] = {},
                        ["equipped"] = {},
                        ["companions"] = {},
                        ["scribingScripts"] = {},
                        ["research"] = {},
                    },
                },
                ["items"] =
                {
                    { ["itemId"] = 194512, ["name"] = "Coral Riptide Dagger", ["quality"] = "legendary", ["count"] = 1, ["ownerCharacter"] = "Sings-With-Shadows", ["location"] = "worn", ["setName"] = "Coral Riptide", ["setId"] = 693, ["trait"] = "Nirnhoned", ["level"] = 160, ["equipSlot"] = "Main Hand" },
                    { ["itemId"] = 187224, ["name"] = "Slimecraw's Helm", ["quality"] = "legendary", ["count"] = 1, ["ownerCharacter"] = "Sings-With-Shadows", ["location"] = "worn", ["setName"] = "Slimecraw", ["setId"] = 154, ["trait"] = "Divines", ["level"] = 160, ["equipSlot"] = "Head" },
                    { ["itemId"] = 147323, ["name"] = "Perfected Coral Riptide Bow", ["quality"] = "legendary", ["count"] = 1, ["ownerCharacter"] = "Sings-With-Shadows", ["location"] = "backpack", ["setName"] = "Coral Riptide", ["setId"] = 693, ["trait"] = "Infused", ["level"] = 160, ["equipSlot"] = "Two Hand" },
                    { ["itemId"] = 45814, ["name"] = "Rubedite Ingot", ["quality"] = "normal", ["count"] = 480, ["ownerCharacter"] = nil, ["location"] = "craftBag", ["trait"] = nil, ["level"] = nil },
                    { ["itemId"] = 23219, ["name"] = "Dwarven Oil", ["quality"] = "fine", ["count"] = 214, ["ownerCharacter"] = nil, ["location"] = "craftBag" },
                    { ["itemId"] = 64509, ["name"] = "Perfect Roe", ["quality"] = "legendary", ["count"] = 61, ["ownerCharacter"] = nil, ["location"] = "craftBag" },
                    { ["itemId"] = 135136, ["name"] = "Mythic Aetherial Ambrosia", ["quality"] = "legendary", ["count"] = 9, ["ownerCharacter"] = nil, ["location"] = "bank" },
                    { ["itemId"] = 194501, ["name"] = "Ozezan the Inferno Ring", ["quality"] = "legendary", ["count"] = 1, ["ownerCharacter"] = nil, ["location"] = "bank", ["setName"] = "Ozezan the Inferno", ["setId"] = 700, ["trait"] = "Bloodthirsty", ["level"] = 160, ["equipSlot"] = "Ring" },
                    { ["itemId"] = 171436, ["name"] = "Deadly Strike Bow", ["quality"] = "epic", ["count"] = 1, ["ownerCharacter"] = nil, ["location"] = "bank", ["setName"] = "Deadly Strike", ["setId"] = 356, ["trait"] = "Sharpened", ["level"] = 160, ["equipSlot"] = "Two Hand" },
                    { ["itemId"] = 153576, ["name"] = "Ring of the Pale Order", ["quality"] = "legendary", ["count"] = 1, ["ownerCharacter"] = nil, ["location"] = "subscriberBank", ["setName"] = "Pale Order", ["setId"] = 574, ["trait"] = "Bloodthirsty", ["level"] = 160, ["equipSlot"] = "Ring" },
                    { ["itemId"] = 187015, ["name"] = "Spaulder of Ruin", ["quality"] = "legendary", ["count"] = 1, ["ownerCharacter"] = nil, ["location"] = "subscriberBank", ["setName"] = "Spaulder of Ruin", ["setId"] = 583, ["trait"] = "Infused", ["level"] = 160, ["equipSlot"] = "Shoulders" },
                    { ["itemId"] = 121522, ["name"] = "Crown Repair Kit", ["quality"] = "fine", ["count"] = 30, ["ownerCharacter"] = "Draugr-Bane", ["location"] = "backpack" },
                    { ["itemId"] = 180571, ["name"] = "Turning Tide Cuirass", ["quality"] = "legendary", ["count"] = 1, ["ownerCharacter"] = "Draugr-Bane", ["location"] = "backpack", ["setName"] = "Turning Tide", ["trait"] = "Reinforced", ["level"] = 160, ["equipSlot"] = "Heavy Chest", ["uid"] = "4611686018500000106" },
                    { ["itemId"] = 30357, ["name"] = "Event Cake Slice", ["quality"] = "normal", ["count"] = 3, ["ownerCharacter"] = "Draugr-Bane", ["location"] = "backpack", ["obtainable"] = false },
                    { ["itemId"] = 64489, ["name"] = "Alliance War Repair Kit", ["quality"] = "normal", ["count"] = 12, ["ownerCharacter"] = "Draugr-Bane", ["location"] = "backpack" },
                    { ["itemId"] = 54181, ["name"] = "Lockpick", ["quality"] = "normal", ["count"] = 199, ["ownerCharacter"] = "Sings-With-Shadows", ["location"] = "backpack" },
                    { ["itemId"] = 88035, ["name"] = "Grand Repair Kit", ["quality"] = "superior", ["count"] = 8, ["ownerCharacter"] = "Sings-With-Shadows", ["location"] = "backpack" },
                    { ["itemId"] = 194513, ["name"] = "Coral Riptide Sash", ["quality"] = "epic", ["count"] = 1, ["ownerCharacter"] = nil, ["location"] = "bank", ["setName"] = "Coral Riptide", ["setId"] = 693, ["trait"] = "Divines", ["level"] = 160, ["equipSlot"] = "Waist" },
                    { ["itemId"] = 166149, ["name"] = "Stolen Silverware", ["quality"] = "fine", ["count"] = 4, ["ownerCharacter"] = "Sings-With-Shadows", ["location"] = "backpack", ["stolen"] = true },
                    { ["itemId"] = 134678, ["name"] = "Old Homestead Invitation", ["quality"] = "fine", ["count"] = 1, ["ownerCharacter"] = "Whispers-of-Moon", ["ownerCharacterId"] = "char-000", ["location"] = "backpack" },
                },
                ["archivedCharacters"] =
                {
                    {
                        ["id"] = "char-000",
                        ["name"] = "Whispers-of-Moon",
                        ["class"] = "Warden",
                        ["race"] = "Argonian",
                        ["alliance"] = "Ebonheart Pact",
                        ["gender"] = "Female",
                        ["level"] = 50,
                        ["championPoints"] = 2100,
                        ["gold"] = 999999,
                        ["telVar"] = 8000,
                        ["alliancePoints"] = 44000,
                        ["archivedAt"] = 1757000000,
                        ["mundus"] = "The Lady",
                        ["attributes"] = { ["magicka"] = 0, ["health"] = 32, ["stamina"] = 32 },
                        ["vampire"] = { ["isVampire"] = false, ["stage"] = 0 },
                        ["werewolf"] = { ["isWerewolf"] = false },
                        ["classMastery"] = true,
                        ["lastSeen"] = 1756990000,
                        ["skillLines"] =
                        {
                            {
                                ["name"] = "Animal Companions",
                                ["category"] = "Class",
                                ["rank"] = 50,
                                ["subclassed"] = false,
                                ["abilities"] =
                                {
                                    {
                                        ["name"] = "Growing Swarm",
                                        ["rank"] = 4,
                                        ["morph"] = 1,
                                        ["purchased"] = true,
                                        ["morphs"] =
                                        {
                                            { ["slot"] = 0, ["name"] = "Swarm", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 1, ["name"] = "Growing Swarm", ["rank"] = 4, ["purchased"] = true },
                                            { ["slot"] = 2, ["name"] = "Fetcher Infection", ["purchased"] = false },
                                        },
                                    },
                                },
                            },
                        },
                        ["champion"] = {},
                        ["equipped"] =
                        {
                            { ["slot"] = "Chest", ["bar"] = nil, ["name"] = "Hunding's Rage Jack", ["quality"] = "epic", ["setName"] = "Hunding's Rage", ["trait"] = "Well-fitted", ["enchant"] = "Max Stamina" },
                        },
                        ["companions"] = {},
                        ["scribingScripts"] = {},
                        ["research"] = {},
                    },
                },
                ["stickerbook"] =
                {
                    {
                        ["setId"] = 693,
                        ["name"] = "Coral Riptide",
                        ["category"] = "Trials",
                        ["subcategory"] = "Dreadsail Reef",
                        ["categoryOrder"] = 4, ["subOrder"] = 10,
                        ["pieces"] =
                        {
                            { ["slot"] = "Head",      ["type"] = "Heavy Head",      ["name"] = "Coral Riptide Helm",     ["collected"] = true },
                            { ["slot"] = "Chest",     ["type"] = "Medium Chest",    ["name"] = "Coral Riptide Jack",     ["collected"] = true },
                            { ["slot"] = "Shoulders", ["type"] = "Light Shoulders", ["name"] = "Coral Riptide Epaulets", ["collected"] = true },
                            { ["slot"] = "Hands",     ["type"] = "Medium Hands",    ["name"] = "Coral Riptide Bracers",  ["collected"] = true },
                            { ["slot"] = "Waist",     ["type"] = "Heavy Waist",     ["name"] = "Coral Riptide Girdle",   ["collected"] = false },
                            { ["slot"] = "Legs",      ["type"] = "Medium Legs",     ["name"] = "Coral Riptide Guards",   ["collected"] = true },
                            { ["slot"] = "Feet",      ["type"] = "Light Feet",      ["name"] = "Coral Riptide Shoes",    ["collected"] = true },
                            { ["slot"] = "Necklace",  ["type"] = "Necklace",        ["name"] = "Coral Riptide Necklace", ["collected"] = false },
                            { ["slot"] = "Ring",      ["type"] = "Ring",            ["name"] = "Coral Riptide Ring",     ["collected"] = true },
                            { ["slot"] = "Weapon",    ["type"] = "Restoration Staff", ["name"] = "Coral Riptide Restoration Staff", ["collected"] = true },
                        },
                    },
                    {
                        ["setId"] = 800,
                        ["name"] = "Turning Tide",
                        ["category"] = "Trials",
                        ["subcategory"] = "Lucent Citadel",
                        ["categoryOrder"] = 4, ["subOrder"] = 12,
                        ["pieces"] =
                        {
                            { ["slot"] = "Head",   ["type"] = "Heavy Head",   ["name"] = "Turning Tide Helm",   ["collected"] = false },
                            { ["slot"] = "Chest",  ["type"] = "Heavy Chest",  ["name"] = "Turning Tide Cuirass", ["collected"] = true },
                            { ["slot"] = "Legs",   ["type"] = "Medium Legs",  ["name"] = "Turning Tide Guards", ["collected"] = false },
                            { ["slot"] = "Weapon", ["type"] = "Battle Axe",   ["name"] = "Turning Tide Battle Axe", ["collected"] = false },
                        },
                    },
                    {
                        ["setId"] = 801,
                        ["name"] = "Lucent Echoes",
                        ["category"] = "Trials",
                        ["subcategory"] = "Lucent Citadel",
                        ["categoryOrder"] = 4, ["subOrder"] = 12,
                        ["pieces"] =
                        {
                            { ["slot"] = "Chest",  ["type"] = "Light Chest", ["name"] = "Lucent Echoes Robe",  ["collected"] = false },
                            { ["slot"] = "Weapon", ["type"] = "Inferno Staff", ["name"] = "Lucent Echoes Inferno Staff", ["collected"] = true },
                        },
                    },
                    {
                        ["setId"] = 700,
                        ["name"] = "Ozezan the Inferno",
                        ["category"] = "Monster Sets",
                        ["categoryOrder"] = 6, ["subOrder"] = 0,
                        ["pieces"] =
                        {
                            { ["slot"] = "Head",      ["type"] = "Heavy Head",      ["name"] = "Ozezan the Inferno Helm",     ["collected"] = true },
                            { ["slot"] = "Shoulders", ["type"] = "Heavy Shoulders", ["name"] = "Ozezan the Inferno Pauldron", ["collected"] = false },
                        },
                    },
                    {
                        ["setId"] = 154,
                        ["name"] = "Slimecraw",
                        ["category"] = "Monster Sets",
                        ["categoryOrder"] = 6, ["subOrder"] = 0,
                        ["pieces"] =
                        {
                            { ["slot"] = "Head",      ["type"] = "Medium Head",      ["name"] = "Slimecraw Helmet",  ["collected"] = true },
                            { ["slot"] = "Shoulders", ["type"] = "Medium Shoulders", ["name"] = "Slimecraw Arm Cops", ["collected"] = true },
                        },
                    },
                    {
                        ["setId"] = 574,
                        ["name"] = "Pale Order",
                        ["category"] = "Mythic Items",
                        ["categoryOrder"] = 8, ["subOrder"] = 0,
                        ["pieces"] =
                        {
                            { ["slot"] = "Ring", ["type"] = "Ring", ["name"] = "Ring of the Pale Order", ["collected"] = true },
                        },
                    },
                    {
                        ["setId"] = 583,
                        ["name"] = "Spaulder of Ruin",
                        ["category"] = "Mythic Items",
                        ["categoryOrder"] = 8, ["subOrder"] = 0,
                        ["pieces"] =
                        {
                            { ["slot"] = "Shoulders", ["type"] = "Light Shoulders", ["name"] = "Spaulder of Ruin", ["collected"] = true },
                        },
                    },
                    {
                        ["setId"] = 356,
                        ["name"] = "Deadly Strike",
                        ["category"] = "Cyrodiil",
                        ["categoryOrder"] = 9, ["subOrder"] = 0,
                        ["pieces"] =
                        {
                            { ["slot"] = "Shoulders", ["type"] = "Medium Shoulders", ["name"] = "Deadly Arm Cops", ["collected"] = true },
                            { ["slot"] = "Hands",     ["type"] = "Medium Hands",     ["name"] = "Deadly Bracers",  ["collected"] = true },
                            { ["slot"] = "Necklace",  ["type"] = "Necklace",         ["name"] = "Deadly Necklace", ["collected"] = true },
                            { ["slot"] = "Weapon",    ["type"] = "Dagger",           ["name"] = "Deadly Dagger",   ["collected"] = true },
                            { ["slot"] = "Head",      ["type"] = "Medium Head",      ["name"] = "Deadly Helmet",   ["collected"] = false },
                        },
                    },
                },
                ["achievements"] =
                {
                    "Aetherian Archive Conqueror", "Aetherian Archive Vanquisher",
                    "Cloudrest Conqueror", "Cloudrest Hard Mode",
                    "Rockgrove Conqueror",
                    "Maelstrom Arena Conqueror", "Maelstrom Arena: Perfect Run",
                    "Moongrave Fane Vanquisher", "Moongrave Fane Conqueror",
                },
                -- Structured records exactly as the addon exports them: name,
                -- description, points, completion, category and content all come
                -- straight from the game. The board is built from THIS, so
                -- completion is never inferred from a guessed name.
                ["achievementRecords"] =
                {
                    { ["id"] = 1001, ["name"] = "Aetherian Archive Conqueror", ["description"] = "Defeat the final boss of the Aetherian Archive.", ["points"] = 50, ["completed"] = true, ["category"] = "Trials", ["content"] = "Aetherian Archive" },
                    { ["id"] = 1002, ["name"] = "Aetherian Archive Vanquisher", ["description"] = "Defeat the final boss of Veteran Aetherian Archive with hard mode active.", ["points"] = 50, ["completed"] = true, ["category"] = "Trials", ["content"] = "Aetherian Archive" },
                    { ["id"] = 1003, ["name"] = "The Unchained", ["description"] = "Complete Veteran Aetherian Archive with hard mode active, without suffering a group member death, in under 30 minutes.", ["points"] = 50, ["completed"] = false, ["category"] = "Trials", ["content"] = "Aetherian Archive", ["title"] = "the Unchained" },

                    { ["id"] = 1010, ["name"] = "Cloudrest Conqueror", ["description"] = "Defeat Z'Maja in Cloudrest.", ["points"] = 50, ["completed"] = true, ["category"] = "Trials", ["content"] = "Cloudrest" },
                    { ["id"] = 1011, ["name"] = "Cloudrest Hard Mode", ["description"] = "Defeat Z'Maja in Veteran Cloudrest with all three Welkynars alive (hard mode).", ["points"] = 50, ["completed"] = true, ["category"] = "Trials", ["content"] = "Cloudrest" },
                    { ["id"] = 1012, ["name"] = "Immortal Redeemer", ["description"] = "Complete Veteran Cloudrest with hard mode active, without suffering a group member death, in under 30 minutes.", ["points"] = 50, ["completed"] = false, ["category"] = "Trials", ["content"] = "Cloudrest", ["title"] = "Immortal Redeemer" },

                    { ["id"] = 1020, ["name"] = "Rockgrove Conqueror", ["description"] = "Defeat Xalvakka in Rockgrove.", ["points"] = 50, ["completed"] = true, ["category"] = "Trials", ["content"] = "Rockgrove" },
                    { ["id"] = 1021, ["name"] = "Rockgrove Hard Mode", ["description"] = "Defeat Xalvakka in Veteran Rockgrove with hard mode active.", ["points"] = 50, ["completed"] = false, ["category"] = "Trials", ["content"] = "Rockgrove" },
                    { ["id"] = 1022, ["name"] = "Rockgrove Trifecta", ["description"] = "Complete Veteran Rockgrove with hard mode active, without suffering a group member death, in under 33 minutes.", ["points"] = 50, ["completed"] = false, ["category"] = "Trials", ["content"] = "Rockgrove", ["title"] = "Oxblood Reaper" },

                    { ["id"] = 1305, ["name"] = "Maelstrom Arena Conqueror", ["description"] = "Conquer all challengers in Veteran Maelstrom Arena.", ["points"] = 50, ["completed"] = true, ["category"] = "Solo Arenas", ["content"] = "Maelstrom Arena" },
                    { ["id"] = 1330, ["name"] = "Maelstrom Arena: Perfect Run", ["description"] = "Complete Veteran Maelstrom Arena in a single attempt, without dying or leaving the arena.", ["points"] = 50, ["completed"] = true, ["category"] = "Solo Arenas", ["content"] = "Maelstrom Arena", ["title"] = "The Flawless Conqueror" },
                    { ["id"] = 2003, ["name"] = "Spirit Slayer", ["description"] = "Complete Veteran Maelstrom Arena with hard mode active on every arena, without dying, in under 42 minutes.", ["points"] = 50, ["completed"] = false, ["category"] = "Solo Arenas", ["content"] = "Maelstrom Arena", ["title"] = "Spirit Slayer" },

                    { ["id"] = 3001, ["name"] = "Moongrave Fane Vanquisher", ["description"] = "Defeat the final boss of Veteran Moongrave Fane.", ["points"] = 50, ["completed"] = true, ["category"] = "Dungeons", ["content"] = "Moongrave Fane" },
                    { ["id"] = 3002, ["name"] = "Moongrave Fane Conqueror", ["description"] = "Defeat all bosses in Veteran Moongrave Fane with hard mode active.", ["points"] = 50, ["completed"] = true, ["category"] = "Dungeons", ["content"] = "Moongrave Fane" },
                    { ["id"] = 3003, ["name"] = "Moongrave Fane Survivor", ["description"] = "Complete Veteran Moongrave Fane without suffering a group member death.", ["points"] = 50, ["completed"] = false, ["category"] = "Dungeons", ["content"] = "Moongrave Fane" },
                    { ["id"] = 3004, ["name"] = "Moongrave Fane Speed Run", ["description"] = "Complete Veteran Moongrave Fane in under 20 minutes.", ["points"] = 50, ["completed"] = false, ["category"] = "Dungeons", ["content"] = "Moongrave Fane" },
                    { ["id"] = 3005, ["name"] = "Moongrave Fane Trifecta", ["description"] = "Complete Veteran Moongrave Fane with hard mode active, without a group member death, in under 20 minutes.", ["points"] = 50, ["completed"] = false, ["category"] = "Dungeons", ["content"] = "Moongrave Fane", ["title"] = "Bahsei's Bane" },

                    { ["id"] = 3101, ["name"] = "Fungal Grotto I Vanquisher", ["description"] = "Defeat the final boss of Veteran Fungal Grotto I.", ["points"] = 10, ["completed"] = true, ["category"] = "Dungeons", ["content"] = "Fungal Grotto I" },
                },
                -- Real Pithka achievement ids the sample account has completed, so the
                -- demo board lights up realistically (base clears + some HMs, a few
                -- trials, one full dungeon trifecta).
                ["completedAchievementIds"] =
                {
                    -- Base dungeon veteran clears (all)
                    1556, 343, 1549, 545, 1573, 459, 1597, 878, 1610, 876, 1581, 464, 1565, 421, 1589, 678,
                    1604, 1647, 1641, 1623, 1635, 1617, 1653, 1629, 1120, 880, 1505, 1523, 1699, 1691,
                    -- A handful of base dungeon hard modes
                    1561, 1554, 1578, 1615, 1570, 1594, 1609, 1658,
                    -- Trials: veterans + a few hard modes + one trifecta
                    1474, 1503, 1462, 1368, 1391, 1810, 1829, 2133, 2134, 2435, 2469, 2734,
                    1136, 1137, 1138, 2139,
                    -- Arenas (1305 veteran MSA, 1330 Perfect Run / Flawless Conqueror)
                    1305, 1330, 1140, 2363, 2364, 2366, 2365,
                    -- Trifecta dungeons: some vets/HM/SR/ND, one complete trifecta (Depths of Malatar)
                    1960, 1965, 1963, 1966, 2416, 2417,
                    2271, 2275, 2272, 2273, 2274, 2276,
                },
            },
        },
    },
}
