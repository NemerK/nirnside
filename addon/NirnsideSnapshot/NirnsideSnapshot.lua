--[[
  Nirnside Snapshot
  =================
  Writes your account + current character data to SavedVariables so the local
  Nirnside app can read it. Design rules (see .cursor/rules/nirnside.mdc):

    * NEVER run during combat.
    * Only snapshot on logout / ReloadUI / Quit, plus a manual /nirnside command
      or keybind. NEVER on zone or instance changes (PLAYER_ACTIVATED `initial`
      is true for those too — do not use it). No timers, no bag events in play.
    * NEVER throw a Lua error: every gather step is wrapped in pcall, so a bad
      API call degrades to empty data instead of erroring in your game.
    * Reads only. Never touches the game state. Never uploads anything — it just
      writes a file the Nirnside app reads from your own disk.
    * Says where the app is once for an account, in chat (0.9.64): players who
      get the addon from ESOUI or Minion may not know there is one.

  The written shape matches the AccountSnapshot contract in the app
  (src/lib/snapshot/schema.ts). Data lands under:
    NirnsideData.Default["@you"]["$AccountWide"]
]]--

local ADDON_NAME = "NirnsideSnapshot"
local sv -- ZO_SavedVars account-wide handle

-- Bindings.xml is loaded after this file; these names must exist at parse time.
ZO_CreateStringId("SI_KEYBINDINGS_CATEGORY_NIRNSIDE", "Nirnside")
ZO_CreateStringId("SI_BINDING_NAME_NIRNSIDE_SNAPSHOT", "Save Nirnside snapshot")

local function packReturns(...)
  return { n = select("#", ...), ... }
end

-- Wrap a gather step so it can never error the game; return fallback on failure.
-- `local ok, result = pcall(fn)` drops every return after the first. Set name,
-- set id, and enchant name are later returns, so a set piece was stored with
-- no set. Keep the full return list.
local function safe(fn, fallback)
  local packed = packReturns(pcall(fn))
  if not packed[1] then return fallback end
  return unpack(packed, 2, packed.n)
end

-- In-game .dds path as ESO returns it (e.g. /esoui/art/icons/ability_x.dds).
local function normIcon(path)
  if not path or path == "" then return nil end
  path = tostring(path):gsub("\\", "/")
  if path == "" then return nil end
  return path
end

local function abilityDescription(abilityId)
  if not abilityId or abilityId == 0 or not GetAbilityDescription then return nil end
  local desc = GetAbilityDescription(abilityId)
  if not desc or desc == "" then return nil end
  return zo_strformat("<<1>>", desc)
end

local function abilityIcon(abilityId)
  if not abilityId or abilityId == 0 or not GetAbilityIcon then return nil end
  return normIcon(GetAbilityIcon(abilityId))
end

----------------------------------------------------------------------
-- Value mappers
----------------------------------------------------------------------

-- Built at load time from a list of {constant, label} pairs. Any constant that
-- is missing in the current API (nil) is simply skipped, instead of being used
-- as a nil table key -- which would throw "table index is nil" and error the
-- game the instant the addon loads. Mythic is handled separately (display
-- quality), because it has no functional-quality constant.
local function buildLookup(pairs_)
  local t = {}
  for _, pair in ipairs(pairs_) do
    if pair[1] ~= nil then t[pair[1]] = pair[2] end
  end
  return t
end

local QUALITY = buildLookup({
  { ITEM_FUNCTIONAL_QUALITY_TRASH,     "trash" },
  { ITEM_FUNCTIONAL_QUALITY_NORMAL,    "normal" },
  { ITEM_FUNCTIONAL_QUALITY_MAGIC,     "fine" },
  { ITEM_FUNCTIONAL_QUALITY_ARCANE,    "superior" },
  { ITEM_FUNCTIONAL_QUALITY_ARTIFACT,  "epic" },
  { ITEM_FUNCTIONAL_QUALITY_LEGENDARY, "legendary" },
})

local ALLIANCE = buildLookup({
  { ALLIANCE_ALDMERI_DOMINION,    "Aldmeri Dominion" },
  { ALLIANCE_DAGGERFALL_COVENANT, "Daggerfall Covenant" },
  { ALLIANCE_EBONHEART_PACT,      "Ebonheart Pact" },
})

----------------------------------------------------------------------
-- Values: the numbers the game itself shows, read the way its own windows
-- read them. Source: ESOUI API 101051 (ESOUIDocumentation.txt) and the
-- game's UI code (esoui/esoui 12.1.7): ingame/stats/keyboard/
-- zo_stats_keyboard.lua and zo_statentry_keyboard.lua (Stats, Advanced
-- Stats, Mundus), ingame/champion/championdatamanager.lua (star bonus),
-- ingame/actionbar/actionbar.lua (bar slots), item tooltips (gear values).
----------------------------------------------------------------------

local STAT_FORMAT = buildLookup({
  { ADVANCED_STAT_DISPLAY_FORMAT_FLAT,             "flat" },
  { ADVANCED_STAT_DISPLAY_FORMAT_PERCENT,          "percent" },
  { ADVANCED_STAT_DISPLAY_FORMAT_FLAT_AND_PERCENT, "flatAndPercent" },
  { ADVANCED_STAT_DISPLAY_FORMAT_FLAT_OR_PERCENT,  "flatOrPercent" },
})

-- Every stat's constant name, from the API's DerivedStats and
-- AdvancedStatDisplayType lists (ESOUI API 101051). The game identifies a
-- stat by a number that can change between patches; the name does not, so
-- each stat is saved with its name as `key` ("critical_damage").
local DERIVED_STAT_NAMES = {
  "ARMOR_RATING", "ATTACK_POWER", "BLOCK", "CRITICAL_CHANCE", "CRITICAL_RESISTANCE",
  "CRITICAL_STRIKE", "DAMAGE_RESIST_BLEED", "DAMAGE_RESIST_COLD", "DAMAGE_RESIST_DISEASE",
  "DAMAGE_RESIST_DROWN", "DAMAGE_RESIST_EARTH", "DAMAGE_RESIST_FIRE", "DAMAGE_RESIST_GENERIC",
  "DAMAGE_RESIST_MAGIC", "DAMAGE_RESIST_OBLIVION", "DAMAGE_RESIST_PHYSICAL",
  "DAMAGE_RESIST_POISON", "DAMAGE_RESIST_SHOCK", "DODGE", "HEALING_DONE", "HEALING_TAKEN",
  "HEALTH_MAX", "HEALTH_REGEN_COMBAT", "HEALTH_REGEN_IDLE", "MAGICKA_MAX", "MAGICKA_REGEN_COMBAT",
  "MAGICKA_REGEN_IDLE", "MISS", "MITIGATION", "MOUNT_STAMINA_MAX", "MOUNT_STAMINA_REGEN_COMBAT",
  "MOUNT_STAMINA_REGEN_MOVING", "OFFENSIVE_PENETRATION", "PHYSICAL_PENETRATION", "PHYSICAL_RESIST",
  "POWER", "SPELL_CRITICAL", "SPELL_MITIGATION", "SPELL_PENETRATION", "SPELL_POWER",
  "SPELL_RESIST", "STAMINA_MAX", "STAMINA_REGEN_COMBAT", "STAMINA_REGEN_IDLE",
  "WEAPON_AND_SPELL_DAMAGE",
}
local ADVANCED_STAT_NAMES = {
  "ALLIANCE_POINTS_BONUS", "ALL_XP", "ARMOR", "ARMOR_CAP", "BASH_COST", "BASH_DAMAGE",
  "BLEED_DAMAGE", "BLEED_RESIST", "BLOCK_COST", "BLOCK_MITIGATION", "BLOCK_SPEED", "CC_BREAK_COST",
  "COIN_BONUS", "COLD_DAMAGE", "COLD_RESIST", "CRITICAL_CHANCE", "CRITICAL_DAMAGE",
  "CRITICAL_HEALING", "CRITICAL_PERCENT", "CRITICAL_PERCENT_CAP", "CRITICAL_RESIST",
  "DISEASE_DAMAGE", "DISEASE_RESIST", "DODGE_COST", "EARTH_DAMAGE", "EARTH_RESIST", "FIRE_DAMAGE",
  "FIRE_RESIST", "FROST_RESIST", "GENERIC_DAMAGE", "GENERIC_RESIST", "HEALING_DONE",
  "HEALING_DONE_BONUSES", "HEALING_TAKEN", "HEALING_TAKEN_BONUSES", "INSPIRATION_BONUS",
  "MAGIC_DAMAGE", "MAGIC_RESIST", "MONSTER_KILL_XP", "OBLIVION_DAMAGE", "OBLIVION_RESIST",
  "PHYSICAL_DAMAGE", "PHYSICAL_PENETRATION", "PHYSICAL_RESIST", "PLAYER_KILL_XP", "POISON_DAMAGE",
  "POISON_RESIST", "SHOCK_DAMAGE", "SHOCK_RESIST", "SNEAK_COST", "SNEAK_SPEED_REDUCTION",
  "SPELL_PENETRATION", "SPELL_RESIST", "SPRINT_COST", "SPRINT_SPEED",
  "SUBSCRIBER_ALLIANCE_POINTS_BONUS", "SUBSCRIBER_ALL_XP", "SUBSCRIBER_COIN_BONUS",
  "SUBSCRIBER_INSPIRATION_BONUS", "SUBSCRIBER_TELVAR_BONUS", "TELVAR_BONUS",
  "ULTIMATE_REGEN_COMBAT",
}
local function keysFor(prefix, names)
  local t = {}
  for _, n in ipairs(names) do
    local v = _G[prefix .. n]
    if type(v) == "number" then t[v] = n:lower() end
  end
  return t
end
local DERIVED_KEY = keysFor("STAT_", DERIVED_STAT_NAMES)
local ADVANCED_KEY = keysFor("ADVANCED_STAT_DISPLAY_TYPE_", ADVANCED_STAT_NAMES)

-- The Stats window's rows, in its order (zo_stats_keyboard.lua). Constants
-- are looked up by name, so one missing on some client only drops its row.
local MAIN_STATS = {
  "STAT_MAGICKA_MAX", "STAT_MAGICKA_REGEN_COMBAT",
  "STAT_HEALTH_MAX", "STAT_HEALTH_REGEN_COMBAT",
  "STAT_STAMINA_MAX", "STAT_STAMINA_REGEN_COMBAT",
  "STAT_SPELL_POWER", "STAT_POWER",
  "STAT_SPELL_CRITICAL", "STAT_CRITICAL_STRIKE",
  "STAT_SPELL_PENETRATION", "STAT_PHYSICAL_PENETRATION",
  "STAT_SPELL_RESIST", "STAT_PHYSICAL_RESIST",
  "STAT_CRITICAL_RESISTANCE",
}

-- The game's name for a derived stat ("Maximum Magicka").
local function statLabel(stat)
  local s = safe(function() return GetString("SI_DERIVEDSTATS", stat) end, "")
  if not s or s == "" then return nil end
  return zo_strformat("<<1>>", s)
end

-- Walk the Advanced Stats window's categories, as the game does.
local function eachAdvancedStat(fn)
  if not GetNumAdvancedStatCategories or not GetAdvancedStatsCategoryId
    or not GetAdvancedStatCategoryInfo or not GetAdvancedStatInfo then return end
  for ci = 1, (safe(GetNumAdvancedStatCategories, 0) or 0) do
    safe(function()
      local categoryId = GetAdvancedStatsCategoryId(ci)
      local categoryName, numStats = GetAdvancedStatCategoryInfo(categoryId)
      for si = 1, (numStats or 0) do
        local statType, displayName = GetAdvancedStatInfo(categoryId, si)
        fn(zo_strformat("<<1>>", categoryName or ""), statType, zo_strformat("<<1>>", displayName or ""))
      end
    end)
  end
end

local advancedNames = nil
local function advancedStatLabel(statType)
  if not advancedNames then
    advancedNames = {}
    eachAdvancedStat(function(_, statType_, name) advancedNames[statType_] = name end)
  end
  local name = advancedNames[statType]
  return name ~= "" and name or nil
end

-- The character sheet at the save: the Stats window's rows and every
-- Advanced Stat. These include whatever was active at that moment.
local function gatherStats()
  local main = {}
  if GetPlayerStat then
    for _, constName in ipairs(MAIN_STATS) do
      local stat = _G[constName]
      if type(stat) == "number" then
        local value = safe(function() return GetPlayerStat(stat, STAT_BONUS_OPTION_APPLY_BONUS) end, nil)
        if type(value) == "number" then
          main[#main + 1] = {
            key = (constName:gsub("^STAT_", ""):lower()),
            stat = stat,
            label = statLabel(stat),
            value = value,
          }
        end
      end
    end
  end
  local advanced = {}
  if GetAdvancedStatValue then
    eachAdvancedStat(function(category, statType, name)
      local format, flat, percent = safe(function() return GetAdvancedStatValue(statType) end, nil)
      advanced[#advanced + 1] = {
        category = category ~= "" and category or nil,
        key = ADVANCED_KEY[statType],
        stat = statType,
        label = name ~= "" and name or nil,
        format = STAT_FORMAT[format],
        flat = type(flat) == "number" and flat or nil,
        percent = type(percent) == "number" and percent or nil,
      }
    end)
  end
  return { main = main, advanced = advanced }
end

-- What an ability adds to the stat sheet: the game's own numbers (the Mundus
-- tooltip reads these). Empty for abilities that change no listed stat.
local function abilityStatEffects(abilityId)
  local out = {}
  if type(abilityId) ~= "number" or abilityId == 0 then return out end
  safe(function()
    if not GetAbilityNumDerivedStats then return end
    for i = 1, (GetAbilityNumDerivedStats(abilityId) or 0) do
      local stat, effect = GetAbilityDerivedStatAndEffectByIndex(abilityId, i)
      if type(effect) == "number" and effect ~= 0 then
        out[#out + 1] = { key = DERIVED_KEY[stat], stat = stat, label = statLabel(stat), value = effect }
      end
    end
  end)
  safe(function()
    if not GetAbilityNumAdvancedStats then return end
    for i = 1, (GetAbilityNumAdvancedStats(abilityId) or 0) do
      local stat, format, effect = GetAbilityAdvancedStatAndEffectByIndex(abilityId, i)
      if type(effect) == "number" and effect ~= 0 then
        out[#out + 1] = { advanced = true, key = ADVANCED_KEY[stat], stat = stat, label = advancedStatLabel(stat), format = STAT_FORMAT[format], value = effect }
      end
    end
  end)
  return out
end

-- An item's numbers, as its tooltip shows them. Only what the item has is
-- kept, so jewelry has no armor and a potion no weapon damage.
local function itemValues(link, item)
  local armor = safe(function() return GetItemLinkArmorRating(link, false) end, nil)
  if type(armor) == "number" and armor > 0 then item.armor = armor end
  local power = safe(function() return GetItemLinkWeaponPower(link) end, nil)
  if type(power) == "number" and power > 0 then item.weaponPower = power end
  local _, traitText = safe(function() return GetItemLinkTraitInfo(link) end, nil)
  if type(traitText) == "string" and traitText ~= "" then item.traitText = zo_strformat("<<1>>", traitText) end
  local _, _, enchantText = safe(function() return GetItemLinkEnchantInfo(link) end, nil)
  if type(enchantText) == "string" and enchantText ~= "" then item.enchant = zo_strformat("<<1>>", enchantText) end
  local maxCharges = safe(function() return GetItemLinkMaxEnchantCharges(link) end, nil)
  if type(maxCharges) == "number" and maxCharges > 0 then
    item.charges = safe(function() return GetItemLinkNumEnchantCharges(link) end, nil)
    item.maxCharges = maxCharges
  end
  local value = safe(function() return GetItemLinkValue(link, false) end, nil)
  if type(value) == "number" and value > 0 then item.value = value end
  -- What using it does: food, drink and set potions say it on the item;
  -- crafted potions and poisons say it per trait.
  local uses = {}
  local hasUse, _, useText = safe(function() return GetItemLinkOnUseAbilityInfo(link) end, nil)
  if hasUse and type(useText) == "string" and useText ~= "" then uses[#uses + 1] = zo_strformat("<<1>>", useText) end
  if GetItemLinkTraitOnUseAbilityInfo then
    for i = 1, 4 do
      local has, text = safe(function() return GetItemLinkTraitOnUseAbilityInfo(link, i) end, nil)
      if has and type(text) == "string" and text ~= "" then uses[#uses + 1] = zo_strformat("<<1>>", text) end
    end
  end
  if #uses > 0 then item.use = uses end
  return item
end

local function qualityString(link)
  local isMythic = safe(function()
    return ITEM_DISPLAY_QUALITY_MYTHIC_OVERRIDE ~= nil
      and GetItemLinkDisplayQuality
      and GetItemLinkDisplayQuality(link) == ITEM_DISPLAY_QUALITY_MYTHIC_OVERRIDE
  end, false)
  if isMythic then return "mythic" end
  local q = safe(function() return GetItemLinkFunctionalQuality(link) end, nil)
  return q and QUALITY[q] or "normal"
end

local function traitString(link)
  local t = safe(function() return GetItemLinkTraitInfo(link) end, nil)
  if not t or t == ITEM_TRAIT_TYPE_NONE then return nil end
  return safe(function() return GetString("SI_ITEMTRAITTYPE", t) end, nil)
end

-- Readable English labels for a stickerbook piece's item type. English-only by
-- design (see rules), so we keep an explicit map rather than relying on locale
-- strings. buildLookup skips any constant missing in the current API.
local WEAPON_NAME = buildLookup({
  { WEAPONTYPE_AXE,               "Axe" },
  { WEAPONTYPE_HAMMER,            "Mace" },
  { WEAPONTYPE_SWORD,             "Sword" },
  { WEAPONTYPE_DAGGER,            "Dagger" },
  { WEAPONTYPE_TWO_HANDED_SWORD,  "Greatsword" },
  { WEAPONTYPE_TWO_HANDED_AXE,    "Battle Axe" },
  { WEAPONTYPE_TWO_HANDED_HAMMER, "Maul" },
  { WEAPONTYPE_BOW,               "Bow" },
  { WEAPONTYPE_FIRE_STAFF,        "Inferno Staff" },
  { WEAPONTYPE_FROST_STAFF,       "Ice Staff" },
  { WEAPONTYPE_LIGHTNING_STAFF,   "Lightning Staff" },
  { WEAPONTYPE_HEALING_STAFF,     "Restoration Staff" },
  { WEAPONTYPE_SHIELD,            "Shield" },
})

local EQUIP_SLOT_NAME = buildLookup({
  { EQUIP_TYPE_HEAD,      "Head" },
  { EQUIP_TYPE_CHEST,     "Chest" },
  { EQUIP_TYPE_SHOULDERS, "Shoulders" },
  { EQUIP_TYPE_HAND,      "Hands" },
  { EQUIP_TYPE_WAIST,     "Waist" },
  { EQUIP_TYPE_LEGS,      "Legs" },
  { EQUIP_TYPE_FEET,      "Feet" },
  { EQUIP_TYPE_NECK,      "Necklace" },
  { EQUIP_TYPE_RING,      "Ring" },
})

local ARMOR_WEIGHT = buildLookup({
  { ARMORTYPE_LIGHT,  "Light" },
  { ARMORTYPE_MEDIUM, "Medium" },
  { ARMORTYPE_HEAVY,  "Heavy" },
})

-- Returns (typeLabel, weight) for the item behind a link, e.g.
-- ("Heavy Head", "Heavy"), ("One-Handed Sword" ->) "Sword", ("Necklace", nil).
local function pieceTypeInfo(link)
  -- Weapons/shields first (shields report as armor itemType but have a weapon type).
  local wt = safe(function() return GetItemLinkWeaponType(link) end, nil)
  if wt and wt ~= 0 and wt ~= WEAPONTYPE_NONE then
    return WEAPON_NAME[wt] or "Weapon", nil
  end
  local et = safe(function() return GetItemLinkEquipType(link) end, nil)
  local slot = et and EQUIP_SLOT_NAME[et] or nil
  if not slot then return nil, nil end
  if et == EQUIP_TYPE_NECK or et == EQUIP_TYPE_RING then
    return slot, nil -- jewelry has no weight
  end
  local at = safe(function() return GetItemLinkArmorType(link) end, nil)
  local weight = at and ARMOR_WEIGHT[at] or nil
  if weight then return weight .. " " .. slot, weight end
  return slot, nil
end

----------------------------------------------------------------------
-- Bags / items
----------------------------------------------------------------------

local BAGS = {
  { bag = BAG_WORN,            location = "worn",           accountWide = false },
  { bag = BAG_BACKPACK,        location = "backpack",       accountWide = false },
  { bag = BAG_BANK,            location = "bank",           accountWide = true  },
  { bag = BAG_SUBSCRIBER_BANK, location = "subscriberBank", accountWide = true  },
  { bag = BAG_VIRTUAL,         location = "craftBag",       accountWide = true  },
}

-- Backpack tabs, same buckets and order as esoui inventory.lua
-- (BACKPACK_FILTER_KEYS / BACKPACK_SEARCH_FILTER_KEYS). Matching goes through
-- ZO_ItemFilterUtils so a new item type lands in the tab the game uses.
-- If that helper is missing, the fields stay empty — we do not invent a type.
local BAG_FILTERS = {
  {
    id = "weapons",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_WEAPONS",
    any = "EQUIPMENT_FILTER_TYPE_NONE",
    subs = {
      { id = "one-handed", key = "EQUIPMENT_FILTER_TYPE_ONE_HANDED" },
      { id = "two-handed", key = "EQUIPMENT_FILTER_TYPE_TWO_HANDED" },
      { id = "bow", key = "EQUIPMENT_FILTER_TYPE_BOW" },
      { id = "destruction-staff", key = "EQUIPMENT_FILTER_TYPE_DESTRO_STAFF" },
      { id = "restoration-staff", key = "EQUIPMENT_FILTER_TYPE_RESTO_STAFF" },
    },
  },
  {
    id = "apparel",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_ARMOR",
    any = "EQUIPMENT_FILTER_TYPE_NONE",
    subs = {
      { id = "light", key = "EQUIPMENT_FILTER_TYPE_LIGHT" },
      { id = "medium", key = "EQUIPMENT_FILTER_TYPE_MEDIUM" },
      { id = "heavy", key = "EQUIPMENT_FILTER_TYPE_HEAVY" },
      { id = "shield", key = "EQUIPMENT_FILTER_TYPE_SHIELD" },
    },
  },
  {
    id = "jewelry",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_JEWELRY",
    any = "EQUIPMENT_FILTER_TYPE_NONE",
    subs = {
      { id = "neck", key = "EQUIPMENT_FILTER_TYPE_NECK" },
      { id = "ring", key = "EQUIPMENT_FILTER_TYPE_RING" },
    },
  },
  {
    id = "consumables",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_CONSUMABLE",
    any = "ITEM_TYPE_DISPLAY_CATEGORY_ALL",
    subs = {
      { id = "food", key = "ITEM_TYPE_DISPLAY_CATEGORY_FOOD" },
      { id = "drink", key = "ITEM_TYPE_DISPLAY_CATEGORY_DRINK" },
      { id = "recipe", key = "ITEM_TYPE_DISPLAY_CATEGORY_RECIPE" },
      { id = "potion", key = "ITEM_TYPE_DISPLAY_CATEGORY_POTION" },
      { id = "poison", key = "ITEM_TYPE_DISPLAY_CATEGORY_POISON" },
      { id = "style-motif", key = "ITEM_TYPE_DISPLAY_CATEGORY_STYLE_MOTIF" },
      { id = "master-writ", key = "ITEM_TYPE_DISPLAY_CATEGORY_MASTER_WRIT" },
      { id = "container", key = "ITEM_TYPE_DISPLAY_CATEGORY_CONTAINER" },
      { id = "repair", key = "ITEM_TYPE_DISPLAY_CATEGORY_REPAIR_ITEM" },
      { id = "crown", key = "ITEM_TYPE_DISPLAY_CATEGORY_CROWN_ITEM" },
      { id = "miscellaneous", key = "ITEM_TYPE_DISPLAY_CATEGORY_MISCELLANEOUS" },
    },
  },
  {
    id = "materials",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_CRAFTING",
    any = "ITEM_TYPE_DISPLAY_CATEGORY_ALL",
    subs = {
      { id = "blacksmithing", key = "ITEM_TYPE_DISPLAY_CATEGORY_BLACKSMITHING" },
      { id = "clothing", key = "ITEM_TYPE_DISPLAY_CATEGORY_CLOTHING" },
      { id = "woodworking", key = "ITEM_TYPE_DISPLAY_CATEGORY_WOODWORKING" },
      { id = "jewelry-crafting", key = "ITEM_TYPE_DISPLAY_CATEGORY_JEWELRYCRAFTING" },
      { id = "alchemy", key = "ITEM_TYPE_DISPLAY_CATEGORY_ALCHEMY" },
      { id = "enchanting", key = "ITEM_TYPE_DISPLAY_CATEGORY_ENCHANTING" },
      { id = "provisioning", key = "ITEM_TYPE_DISPLAY_CATEGORY_PROVISIONING" },
      { id = "style-material", key = "ITEM_TYPE_DISPLAY_CATEGORY_STYLE_MATERIAL" },
      { id = "trait", key = "ITEM_TYPE_DISPLAY_CATEGORY_TRAIT_ITEM" },
      { id = "furnishing-material", key = "ITEM_TYPE_DISPLAY_CATEGORY_FURNISHING_MATERIAL" },
    },
  },
  {
    id = "furnishings",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_FURNISHING",
    any = "SPECIALIZED_ITEMTYPE_NONE",
    subs = {
      { id = "crafting-station", key = "SPECIALIZED_ITEMTYPE_FURNISHING_CRAFTING_STATION" },
      { id = "target-dummy", key = "SPECIALIZED_ITEMTYPE_FURNISHING_TARGET_DUMMY" },
      { id = "lighting", key = "SPECIALIZED_ITEMTYPE_FURNISHING_LIGHT" },
      { id = "seating", key = "SPECIALIZED_ITEMTYPE_FURNISHING_SEATING" },
      { id = "ornamental", key = "SPECIALIZED_ITEMTYPE_FURNISHING_ORNAMENTAL" },
    },
  },
  {
    id = "companion",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_COMPANION",
    any = "ITEM_TYPE_DISPLAY_CATEGORY_ALL",
    subs = {
      { id = "weapons", key = "ITEM_TYPE_DISPLAY_CATEGORY_WEAPONS" },
      { id = "apparel", key = "ITEM_TYPE_DISPLAY_CATEGORY_ARMOR" },
      { id = "jewelry", key = "ITEM_TYPE_DISPLAY_CATEGORY_JEWELRY" },
    },
  },
  {
    id = "miscellaneous",
    cat = "ITEM_TYPE_DISPLAY_CATEGORY_MISCELLANEOUS",
    any = "ITEM_TYPE_DISPLAY_CATEGORY_ALL",
    subs = {
      { id = "appearance", key = "ITEM_TYPE_DISPLAY_CATEGORY_APPEARANCE" },
      { id = "glyph", key = "ITEM_TYPE_DISPLAY_CATEGORY_GLYPH" },
      { id = "soul-gem", key = "ITEM_TYPE_DISPLAY_CATEGORY_SOUL_GEM" },
      { id = "siege", key = "ITEM_TYPE_DISPLAY_CATEGORY_SIEGE" },
      { id = "tool", key = "ITEM_TYPE_DISPLAY_CATEGORY_TOOL" },
      { id = "trophy", key = "ITEM_TYPE_DISPLAY_CATEGORY_TROPHY" },
      { id = "lure", key = "ITEM_TYPE_DISPLAY_CATEGORY_LURE" },
      { id = "trash", key = "ITEM_TYPE_DISPLAY_CATEGORY_TRASH" },
      { id = "miscellaneous", key = "ITEM_TYPE_DISPLAY_CATEGORY_MISCELLANEOUS" },
    },
  },
}

local function filterString(info)
  if type(info) == "table" and type(info.filterString) == "string" and info.filterString ~= "" then
    return info.filterString
  end
  return nil
end

local function categoryLabel(catConst)
  if catConst == nil or type(ZO_ItemFilterUtils) ~= "table" then return nil end
  if type(ZO_ItemFilterUtils.GetItemTypeDisplayCategoryFilterDisplayInfo) ~= "function" then return nil end
  return filterString(safe(function()
    return ZO_ItemFilterUtils.GetItemTypeDisplayCategoryFilterDisplayInfo(catConst)
  end, nil))
end

local function subcategoryLabel(catConst, subConst)
  if catConst == nil or subConst == nil or type(ZO_ItemFilterUtils) ~= "table" then return nil end
  if type(ZO_ItemFilterUtils.GetSearchFilterData) ~= "function" then return nil end
  return filterString(safe(function()
    return ZO_ItemFilterUtils.GetSearchFilterData(catConst, subConst)
  end, nil))
end

local function slotMatches(slot, catConst, subConst)
  if catConst == nil or subConst == nil then return false end
  if type(ZO_ItemFilterUtils) ~= "table" then return false end
  if type(ZO_ItemFilterUtils.IsSlotInItemTypeDisplayCategoryAndSubcategory) ~= "function" then return false end
  return safe(function()
    return ZO_ItemFilterUtils.IsSlotInItemTypeDisplayCategoryAndSubcategory(slot, catConst, subConst) and true or false
  end, false)
end

local function classifyBagItem(bagId, slotIndex)
  if type(ZO_ItemFilterUtils) ~= "table" then return nil end
  -- The game's matcher does not look at the bag slot by itself. It reads
  -- filterData from GetItemFilterTypeInfo and isJunk, the same fields
  -- sharedinventory.lua stores on a slot. Without them every tab except
  -- Junk stays empty.
  local slot = {
    bagId = bagId,
    slotIndex = slotIndex,
    actorCategory = safe(function() return GetItemActorCategory(bagId, slotIndex) end, nil),
    isJunk = safe(function() return IsItemJunk(bagId, slotIndex) end, false),
    filterData = safe(function() return { GetItemFilterTypeInfo(bagId, slotIndex) } end, nil),
  }
  if slot.isJunk then
    local junk = _G["ITEM_TYPE_DISPLAY_CATEGORY_JUNK"]
    return {
      bagCategory = "junk",
      bagCategoryLabel = categoryLabel(junk),
    }
  end
  local companion = slot.actorCategory ~= nil and slot.actorCategory == GAMEPLAY_ACTOR_CATEGORY_COMPANION
  for _, entry in ipairs(BAG_FILTERS) do
    if entry.id == "companion" and not companion then
      -- player gear is never the companion tab
    elseif entry.id ~= "companion" and companion then
      -- companion gear stays on the companion tab, as in the inventory window
    else
      local catConst = _G[entry.cat]
      local anyConst = _G[entry.any]
      if slotMatches(slot, catConst, anyConst) then
        local found = {
          bagCategory = entry.id,
          bagCategoryLabel = categoryLabel(catConst),
        }
        for _, sub in ipairs(entry.subs) do
          local subConst = _G[sub.key]
          if slotMatches(slot, catConst, subConst) then
            found.bagSubtype = sub.id
            found.bagSubtypeLabel = subcategoryLabel(catConst, subConst)
            break
          end
        end
        return found
      end
    end
  end
  return nil
end

local function readItem(bagId, slotIndex, location, owner, ownerId)
  local link = safe(function() return GetItemLink(bagId, slotIndex) end, "")
  if not link or link == "" then return nil end

  local hasSet, setName, _, _, _, setId = safe(function()
    return GetItemLinkSetInfo(link, false)
  end, false)

  local item = {
    itemId    = safe(function() return GetItemLinkItemId(link) end, 0),
    itemLink  = link,
    name      = safe(function() return zo_strformat("<<1>>", GetItemLinkName(link)) end, "Unknown"),
    quality   = qualityString(link),
    count     = safe(function() return select(1, GetSlotStackSize(bagId, slotIndex)) end, 1),
    ownerCharacter = owner,
    ownerCharacterId = ownerId,
    location  = location,
    setName   = hasSet and setName ~= "" and setName or nil,
    setId     = hasSet and setId or nil,
    trait     = traitString(link),
    level     = safe(function() return GetItemLinkRequiredChampionPoints(link) end, 0),
    bound     = safe(function() return IsItemLinkBound(link) end, false),
    stolen    = safe(function() return IsItemLinkStolen(link) end, false),
    obtainable = true,
  }
  local bag = safe(function() return classifyBagItem(bagId, slotIndex) end, nil)
  if type(bag) == "table" then
    item.bagCategory = bag.bagCategory
    item.bagSubtype = bag.bagSubtype
    item.bagCategoryLabel = bag.bagCategoryLabel
    item.bagSubtypeLabel = bag.bagSubtypeLabel
  end
  if item.level == 0 then item.level = nil end
  if item.setName then item.setName = zo_strformat("<<1>>", item.setName) end
  -- The piece name is often just the set ("Slivers of the Null Arca") or a
  -- medium piece word the planner must not guess ("Guards"). The equip type
  -- is what says these are pants.
  local typeLabel = pieceTypeInfo(link)
  if typeLabel and typeLabel ~= "" then
    item.equipSlot = typeLabel
    -- 0.9.60: gear carries the game's unique id, so a Wizard's Wardrobe
    -- piece that is not on its character can be found on another one.
    local uid = safe(function()
      if type(GetItemUniqueId) ~= "function" or type(Id64ToString) ~= "function" then return nil end
      return Id64ToString(GetItemUniqueId(bagId, slotIndex))
    end, nil)
    if type(uid) == "string" and uid ~= "" and uid ~= "0" then item.uid = uid end
  end
  item.icon = safe(function() return normIcon(GetItemLinkIcon(link)) end, nil)
  -- The game's own item type ("Food", "Style Material", "Furnishing") and its
  -- finer kind, so Nirnside files every item where the game does.
  local itemType, specializedType = safe(function() return GetItemLinkItemType(link) end, nil)
  if type(itemType) == "number" and itemType > 0 then
    item.itemType = itemType
    item.itemTypeLabel = safe(function() return zo_strformat("<<1>>", GetString("SI_ITEMTYPE", itemType)) end, nil)
    if item.itemTypeLabel == "" then item.itemTypeLabel = nil end
  end
  if type(specializedType) == "number" and specializedType > 0 then
    item.specializedType = specializedType
    item.specializedTypeLabel = safe(function()
      return zo_strformat("<<1>>", GetString("SI_SPECIALIZEDITEMTYPE", specializedType))
    end, nil)
    if item.specializedTypeLabel == "" then item.specializedTypeLabel = nil end
  end
  safe(function() itemValues(link, item) end)
  return item
end

local function gatherItems(charName, charId)
  local items = {}
  for _, entry in ipairs(BAGS) do
    local bagId = entry.bag
    local size = safe(function() return GetBagSize(bagId) end, 0) or 0
    local owner = entry.accountWide and nil or charName
    local ownerId = entry.accountWide and nil or charId
    for slot = 0, size - 1 do
      local item = safe(function() return readItem(bagId, slot, entry.location, owner, ownerId) end, nil)
      if item then items[#items + 1] = item end
    end
  end
  return items
end

----------------------------------------------------------------------
-- Character: identity, vamp/werewolf, skills, CP, equipped
----------------------------------------------------------------------

-- Vampire / werewolf are detected from the World skill lines (persistent state,
-- not a buff). Stage is best-effort; see rule 2 about surfacing unverified data.
-- GetSkillLineInfo gives name, rank, available, id, ...: the third value is
-- whether the line is the character's to use now, which for these two lines
-- is whether the curse is on. (Until 0.9.73 this read the fourth, the line's
-- id, so neither flag was ever true; the app reads the lines instead.)
local function gatherCurse()
  local vampire = { isVampire = false, stage = 0 }
  local werewolf = { isWerewolf = false }
  safe(function()
    local worldType = SKILL_TYPE_WORLD
    local numLines = GetNumSkillLines(worldType)
    for i = 1, numLines do
      local name, _, available = GetSkillLineInfo(worldType, i)
      local lineName = zo_strformat("<<1>>", name)
      if lineName == "Vampire" then
        vampire.isVampire = available == true
      elseif lineName == "Werewolf" then
        werewolf.isWerewolf = available == true
      end
    end
  end)
  -- Vampire stage via the active stage buff, if available.
  vampire.stage = safe(function()
    local stage = GetVampireStage and GetVampireStage("player") or 0
    return stage or 0
  end, 0)
  return vampire, werewolf
end

-- Morph-slot constants (U46+ progression API). Numeric fallbacks match
-- MORPH_SLOT_BASE / MORPH_SLOT_MORPH_1 / MORPH_SLOT_MORPH_2 so a missing
-- global never becomes a nil table key.
local function morphSlotBegin()
  return MORPH_SLOT_ITERATION_BEGIN or MORPH_SLOT_BASE or 0
end

local function morphSlotEnd()
  return MORPH_SLOT_ITERATION_END or MORPH_SLOT_MORPH_2 or 2
end

-- One ability: passives keep their upgrade rank; actives/ultimates snapshot
-- ranks for base + both morphs via the live progression API.
-- Crafted/scribing skills crash GetSkillAbilityInfo — gather those separately.
--
-- A morph slot is "owned" only when it is the player's CURRENT form for this
-- ability: the base while unmorphed, or the chosen morph after morphing. ESO
-- shares one progression (and its XP) across the base and both morphs, so
-- GetProgressionSkillMorphSlotCurrentXP returns a number for EVERY slot — it is
-- not a per-slot ownership signal. Using it marked both morphs purchased at
-- once (impossible in game). Ownership follows the current morph slot, so
-- exactly one slot is owned per purchased ability.
local function morphSlotOwned(progressionId, slot, abilityOwned, currentMorph)
  if not abilityOwned then return false end
  local active = currentMorph
  if type(active) ~= "number" then active = MORPH_SLOT_BASE or 0 end
  return slot == active
end

local function craftedScriptName(scriptId)
  if not scriptId or scriptId == 0 then return nil end
  local name = safe(function()
    return GetCraftedAbilityScriptDisplayName and GetCraftedAbilityScriptDisplayName(scriptId) or nil
  end, nil)
  if not name or name == "" then return nil end
  return zo_strformat("<<1>>", name)
end

local function craftedAbilityIdToAbilityId(craftedId)
  local id = safe(function()
    return GetCraftedAbilityRepresentativeAbilityId and GetCraftedAbilityRepresentativeAbilityId(craftedId) or nil
  end, nil)
  if type(id) == "number" and id > 0 then return id end
  id = safe(function()
    return GetAbilityIdForCraftedAbilityId and GetAbilityIdForCraftedAbilityId(craftedId) or nil
  end, nil)
  if type(id) == "number" and id > 0 then return id end
  return safe(function()
    if not SCRIBING_DATA_MANAGER or not SCRIBING_DATA_MANAGER.GetCraftedAbilityData then return nil end
    local data = SCRIBING_DATA_MANAGER:GetCraftedAbilityData(craftedId)
    if not data then return nil end
    if data.GetAbilityId then return data:GetAbilityId() end
    if data.GetRepresentativeAbilityId then return data:GetRepresentativeAbilityId() end
    return nil
  end, nil)
end

-- Scribing grimoires. Never call GetSkillAbilityInfo here — it errors.
local function gatherCraftedAbility(skillType, lineIndex, skillIndex)
  local craftedId = safe(function()
    return GetCraftedAbilitySkillCraftedAbilityId
      and GetCraftedAbilitySkillCraftedAbilityId(skillType, lineIndex, skillIndex)
      or nil
  end, nil)
  if not craftedId or craftedId == 0 then return nil end

  local aName = safe(function()
    return GetCraftedAbilityDisplayName and GetCraftedAbilityDisplayName(craftedId) or nil
  end, nil)
  aName = aName and zo_strformat("<<1>>", aName) or nil
  if not aName or aName == "" then return nil end

  local unlocked = safe(function()
    return IsCraftedAbilityUnlocked and IsCraftedAbilityUnlocked(craftedId) == true
  end, false)
  local icon = safe(function()
    return GetCraftedAbilityIcon and normIcon(GetCraftedAbilityIcon(craftedId)) or nil
  end, nil)
  local abilityId = craftedAbilityIdToAbilityId(craftedId)
  if (not icon or icon == "") and abilityId then
    icon = abilityIcon(abilityId)
  end

  local description = safe(function()
    if not GetCraftedAbilityDescription then return nil end
    local desc = GetCraftedAbilityDescription(craftedId)
    if not desc or desc == "" then return nil end
    return zo_strformat("<<1>>", desc)
  end, nil)
  if not description then description = abilityDescription(abilityId) end

  local scripts = {}
  local scribed = false
  safe(function()
    if not GetCraftedAbilityActiveScriptIds then return end
    local primary, signature, affix = GetCraftedAbilityActiveScriptIds(craftedId)
    for _, sid in ipairs({ primary, signature, affix }) do
      local n = craftedScriptName(sid)
      if n then
        scripts[#scripts + 1] = n
        scribed = true
      end
    end
  end)
  if not scribed then
    scribed = safe(function()
      return IsCraftedAbilityScribed and IsCraftedAbilityScribed(craftedId) == true
    end, false)
  end

  return {
    name = aName,
    abilityId = abilityId,
    rank = unlocked and 1 or 0,
    morph = nil,
    purchased = unlocked == true,
    skillStyle = nil,
    passive = false,
    crafted = true,
    scribed = scribed == true,
    scripts = scripts,
    icon = icon,
    description = description,
    morphs = {},
  }
end

-- A script the scribing UI would list as collected. Disabled scripts are hidden
-- by the game; a missing unlock API must not be treated as "everything is known".
local function craftedScriptCollected(scriptId)
  if not scriptId or scriptId == 0 then return false end
  if IsCraftedAbilityScriptDisabled and IsCraftedAbilityScriptDisabled(scriptId) == true then
    return false
  end
  if not IsCraftedAbilityScriptUnlocked then return false end
  return IsCraftedAbilityScriptUnlocked(scriptId) == true
end

-- Every script this character has unlocked. The live API has no single
-- "all scripts" list: each grimoire owns three slots, and each slot lists
-- every script that can go there. GetCraftedAbilityActiveScriptIds is only
-- the three scripts currently scribed onto that grimoire, so it is not the
-- unlock list.
local function gatherScribingScripts()
  local out, seen = {}, {}
  local function add(name)
    if not name or name == "" then return end
    local key = zo_strlower(name)
    if seen[key] then return end
    seen[key] = true
    out[#out + 1] = name
  end
  safe(function()
    if not GetNumCraftedAbilities or not GetCraftedAbilityIdAtIndex then return end
    if not GetNumScriptsInSlotForCraftedAbility or not GetScriptIdAtSlotIndexForCraftedAbility then return end
    local slotBegin = SCRIBING_SLOT_ITERATION_BEGIN or SCRIBING_SLOT_PRIMARY or 1
    local slotEnd = SCRIBING_SLOT_ITERATION_END or SCRIBING_SLOT_TERTIARY or 3
    for i = 1, GetNumCraftedAbilities() do
      local craftedId = GetCraftedAbilityIdAtIndex(i)
      if craftedId and craftedId ~= 0 then
        for slot = slotBegin, slotEnd do
          local count = GetNumScriptsInSlotForCraftedAbility(craftedId, slot) or 0
          for index = 1, count do
            local scriptId = GetScriptIdAtSlotIndexForCraftedAbility(craftedId, slot, index)
            if craftedScriptCollected(scriptId) then add(craftedScriptName(scriptId)) end
          end
        end
      end
    end
  end)
  -- A script sitting on a grimoire is unlocked even if the slot walk missed it.
  safe(function()
    if not GetNumCraftedAbilities or not GetCraftedAbilityIdAtIndex or not GetCraftedAbilityActiveScriptIds then return end
    for i = 1, GetNumCraftedAbilities() do
      local craftedId = GetCraftedAbilityIdAtIndex(i)
      if craftedId and craftedId ~= 0 then
        local primary, signature, affix = GetCraftedAbilityActiveScriptIds(craftedId)
        add(craftedScriptName(primary))
        add(craftedScriptName(signature))
        add(craftedScriptName(affix))
      end
    end
  end)
  return out
end

-- The skills window's own purchase bit. Class Mastery spends Class Mastery
-- Points through the point allocator; GetSkillAbilityInfo's purchased flag
-- still follows regular skill points and can stay false on a bought passive.
local function skillDataPurchased(skillType, lineIndex, skillIndex)
  return safe(function()
    if not SKILLS_DATA_MANAGER or not SKILLS_DATA_MANAGER.GetSkillLineDataById then return false end
    local skillLineId = select(4, GetSkillLineInfo(skillType, lineIndex))
    if not skillLineId then return false end
    local lineData = SKILLS_DATA_MANAGER:GetSkillLineDataById(skillLineId)
    if not lineData then return false end
    local skillData = lineData.GetSkillDataByIndex and lineData:GetSkillDataByIndex(skillIndex) or nil
    if not skillData then return false end
    if skillData.GetPointAllocator then
      local alloc = skillData:GetPointAllocator()
      if alloc and alloc.IsPurchased and alloc:IsPurchased() then return true end
    end
    if skillData.IsPurchased and skillData:IsPurchased() then return true end
    return false
  end, false)
end

local function gatherOneAbility(skillType, lineIndex, skillIndex, classMasteryLine)
  if IsCraftedAbilitySkill and IsCraftedAbilitySkill(skillType, lineIndex, skillIndex) then
    return gatherCraftedAbility(skillType, lineIndex, skillIndex)
  end

  local aName, texture, earnedRank, passive, _, purchased, progressionIndex, currentRank =
    GetSkillAbilityInfo(skillType, lineIndex, skillIndex)
  aName = zo_strformat("<<1>>", aName)
  if not aName or aName == "" then return nil end

  -- earnedRank is 0 until a skill point is spent. `purchased` alone has been
  -- true for abilities the player has not bought. Class Mastery passives spend
  -- Class Mastery Points instead, so the game's purchased flag is the truth
  -- even when earnedRank stays 0.
  local abilityOwned = purchased == true and (earnedRank or 0) >= 1
  if classMasteryLine and (purchased == true or skillDataPurchased(skillType, lineIndex, skillIndex)) then
    abilityOwned = true
  end

  local entry = {
    name = aName,
    rank = currentRank or 0,
    morph = nil,
    purchased = abilityOwned,
    skillStyle = nil,
    passive = passive == true,
    icon = normIcon(texture),
    morphs = {},
  }

  -- GetSkillAbilityInfo's texture is often blank. The ability id's icon is the
  -- real portrait, purchased or not.
  local skillAbilityId = GetSkillAbilityId and GetSkillAbilityId(skillType, lineIndex, skillIndex, false)
  entry.icon = abilityIcon(skillAbilityId) or entry.icon

  if passive then
    local cur, maxUpgrade = GetSkillAbilityUpgradeInfo(skillType, lineIndex, skillIndex)
    if cur ~= nil then entry.rank = cur end
    if maxUpgrade ~= nil then entry.maxRank = maxUpgrade end
    entry.purchased = (cur or 0) >= 1 or abilityOwned
    if classMasteryLine and (purchased == true or abilityOwned) then
      entry.purchased = true
      if (entry.rank or 0) < 1 then entry.rank = 1 end
    end
    -- Keep the upgrade rank even when not purchased so the skill book can show
    -- which level every ability is at on this character.
    local abilityId = GetSkillAbilityId and GetSkillAbilityId(skillType, lineIndex, skillIndex, false)
    entry.icon = abilityIcon(abilityId) or entry.icon
    entry.description = abilityDescription(abilityId)
    return entry
  end

  if not GetProgressionSkillProgressionId then
    entry.purchased = abilityOwned and (currentRank or 0) >= 1
    return entry
  end

  local progressionId = GetProgressionSkillProgressionId(skillType, lineIndex, skillIndex)
  if not progressionId or progressionId == 0 then
    entry.purchased = abilityOwned and (currentRank or 0) >= 1
    return entry
  end

  local currentMorph = GetProgressionSkillCurrentMorphSlot
    and GetProgressionSkillCurrentMorphSlot(progressionId)
    or nil
  entry.morph = currentMorph

  -- The CURRENT form's morph + rank (the active morph, or the base while
  -- unmorphed). Per-morph remembered ranks are read separately, per slot, below
  -- — ESO remembers the rank the base and EACH morph reached even after a
  -- respec, so they can differ (base IV, morph 1 IV, morph 2 II). Never invent.
  local progMorph, progRank = nil, nil
  if type(progressionIndex) == "number" and progressionIndex > 0 and GetAbilityProgressionInfo then
    local _, m, r = GetAbilityProgressionInfo(progressionIndex)
    if type(m) == "number" then progMorph = m end
    if type(r) == "number" then progRank = r end
  end
  if type(currentRank) == "number" and currentRank > (progRank or 0) then
    progRank = currentRank
    if progMorph == nil then progMorph = currentMorph end
  end
  if type(progRank) == "number" then entry.rank = progRank end

  entry.skillStyle = safe(function()
    local id
    if GetProgressionSkillCurrentSkillStyleId then
      id = GetProgressionSkillCurrentSkillStyleId(progressionId)
    end
    if (not id or id == 0) and GetSkillAbilitySkillStyleId then
      id = GetSkillAbilitySkillStyleId(skillType, lineIndex, skillIndex)
    end
    if not id or id == 0 then return nil end
    local n = GetCollectibleName and GetCollectibleName(id)
    if n and n ~= "" then return zo_strformat("<<1>>", n) end
    return nil
  end, nil)

  local anyOwned = false
  for slot = morphSlotBegin(), morphSlotEnd() do
    local morph = safe(function()
      local abilityId = GetProgressionSkillMorphSlotAbilityId
        and GetProgressionSkillMorphSlotAbilityId(progressionId, slot)
      if not abilityId or abilityId == 0 then return nil end
      local slotName = zo_strformat("<<1>>", GetAbilityName(abilityId))
      -- Ownership follows the current form only: a slot is purchased when the
      -- ability currently has a skill point in it AND this is its active morph.
      -- We do NOT infer ownership from a remembered rank — a base or morph that
      -- was leveled and later respec'd out still carries its rank but is not
      -- purchased, so it must show greyed.
      local owned = morphSlotOwned(progressionId, slot, abilityOwned, currentMorph)
      local selected = (progMorph ~= nil and slot == progMorph) or (currentMorph ~= nil and slot == currentMorph)
      -- Per-slot remembered rank straight from the game: this is how the skills
      -- UI reads each morph node's level (ZO_ActiveSkillProgressionData
      -- currentRank = GetAbilityProgressionRankFromAbilityId(slot's abilityId)).
      -- nil = never owned (show as unranked); a number = the remembered rank,
      -- kept even when the slot is not currently purchased. Never propagated
      -- across slots — each morph keeps its own real value.
      local slotRank = nil
      if GetAbilityProgressionRankFromAbilityId then
        local r = GetAbilityProgressionRankFromAbilityId(abilityId)
        if type(r) == "number" then slotRank = r end
      end
      if selected and type(progRank) == "number" and progRank > (slotRank or -1) then
        slotRank = progRank
      end
      local row = {
        slot = slot,
        name = (slotName ~= "" and slotName) or aName,
        abilityId = abilityId,
        purchased = owned == true,
        icon = abilityIcon(abilityId),
        description = abilityDescription(abilityId),
      }
      if slotRank ~= nil then row.rank = slotRank end
      -- XP toward the next rank, only if the game reports extents. Never guess.
      if owned and GetProgressionSkillMorphSlotCurrentXP then
        local xp = GetProgressionSkillMorphSlotCurrentXP(progressionId, slot)
        if type(xp) == "number" then row.xp = xp end
        if slotRank and GetProgressionSkillMorphSlotRankXPExtents then
          local startXP, endXP = GetProgressionSkillMorphSlotRankXPExtents(progressionId, slot, slotRank)
          if type(startXP) == "number" then row.xpMin = startXP end
          if type(endXP) == "number" then row.xpMax = endXP end
        end
      end
      return row
    end, nil)
    if morph then
      entry.morphs[#entry.morphs + 1] = morph
      if morph.purchased then anyOwned = true end
      if currentMorph ~= nil and slot == currentMorph and morph.purchased then
        entry.name = morph.name
        if morph.rank ~= nil then entry.rank = morph.rank end
        entry.abilityId = morph.abilityId
        if morph.icon then entry.icon = morph.icon end
        if morph.description then entry.description = morph.description end
      end
    end
  end

  entry.purchased = anyOwned
  -- The ability's headline rank is the rank of its CURRENT form (the owned
  -- morph, or the base). entry.rank was already set from that above. We do NOT
  -- copy a rank onto the other morph slots: each slot keeps the real per-slot
  -- value the game reported, so a morph the player never chose never looks
  -- leveled when it isn't. If the current-morph rank is missing, fall back to
  -- the highest real slot rank so a known I–IV is never shown as 0.
  if type(entry.rank) ~= "number" or entry.rank <= 0 then
    for i = 1, #entry.morphs do
      local r = entry.morphs[i].rank
      if type(r) == "number" and r > (type(entry.rank) == "number" and entry.rank or 0) then
        entry.rank = r
      end
    end
  end
  if not entry.icon or entry.icon == "" then
    for i = 1, #entry.morphs do
      local ic = entry.morphs[i].icon
      if ic and ic ~= "" then
        entry.icon = ic
        break
      end
    end
  end

  return entry
end

local function isClassMasteryLineName(name)
  if type(name) ~= "string" then return false end
  return zo_strlower(name) == "class mastery"
end

-- Vengeance is a separate Cyrodiil ruleset. Those lines are not this account's skills.
local function isVengeanceLine(skillType, lineIndex, lineName)
  local n = zo_strlower(lineName or "")
  if n == "vengeance" or n:find("^vengeance ") == 1 then return true end
  local category = safe(function()
    return zo_strlower(zo_strformat("<<1>>", GetString("SI_SKILLTYPE", skillType)))
  end, "")
  if category == "vengeance" then return true end
  local flagged = safe(function()
    if type(IsSkillLineVengeance) == "function" then
      return IsSkillLineVengeance(skillType, lineIndex) == true
    end
    if not SKILLS_DATA_MANAGER or not SKILLS_DATA_MANAGER.GetSkillLineDataByIndices then return false end
    local data = SKILLS_DATA_MANAGER:GetSkillLineDataByIndices(skillType, lineIndex)
    if data and type(data.IsVengeanceSkillLine) == "function" then
      return data:IsVengeanceSkillLine() == true
    end
    return false
  end, false)
  return flagged == true
end

-- Subclassing (U46+): a class skill line active on this character that is not
-- one of the character's own class lines is "subclassed" (borrowed). A class
-- line leveled to 50 becomes "mastered" and unlocks account-wide. We read this
-- through SKILLS_DATA_MANAGER by the line's skillLineId; every call is guarded
-- so a client without these methods simply reports nothing extra.
-- The class a class skill line belongs to, as the game names it. Own lines are
-- the player's class; for another class's line the game is asked for the line's
-- class id. Nil when this client offers neither; the app then uses its catalog.
local function classOfSkillLine(data, skillLineId, isOwnClass, playerClass)
  if isOwnClass and playerClass and playerClass ~= "" then return playerClass end
  local classId = safe(function()
    if data and type(data.GetClassId) == "function" then return data:GetClassId() end
    if type(GetSkillLineClassId) == "function" then return GetSkillLineClassId(skillLineId) end
    return nil
  end, nil)
  if type(classId) ~= "number" or classId <= 0 or type(GetClassName) ~= "function" then return nil end
  local name = safe(function() return zo_strformat("<<1>>", GetClassName(GENDER_MALE, classId)) end, nil)
  return name ~= "" and name or nil
end

local function skillLineTraits(skillType, lineIndex, playerClass)
  return safe(function()
    local skillLineId = select(4, GetSkillLineInfo(skillType, lineIndex))
    if not skillLineId or not SKILLS_DATA_MANAGER then return nil end
    local data = SKILLS_DATA_MANAGER:GetSkillLineDataById(skillLineId)
    if not data then return nil end
    local isClass = data.IsClassSkillLine and data:IsClassSkillLine() or false
    local isOwnClass = data.IsPlayerClassSkillLine and data:IsPlayerClassSkillLine() or false
    local active = data.IsActive and data:IsActive() or false
    local mastered = data.HasMastery and data:HasMastery() or false
    return {
      isClass = isClass,
      isOwnClass = isOwnClass,
      subclassed = isClass and active and not isOwnClass,
      -- For the character's own class lines: false when subclassing swapped it out.
      classActive = isClass and active or nil,
      mastered = isClass and mastered,
      name = data.GetName and zo_strformat("<<1>>", data:GetName()) or nil,
      className = isClass and classOfSkillLine(data, skillLineId, isOwnClass, playerClass) or nil,
    }
  end, nil)
end

-- A skill line's last rank. GetSkillLineRankXPExtents answers for every rank
-- that has a next one and returns nil at the last rank (the skill XP bar has
-- nothing to fill there: playerprogressbar.lua, GetLevelSize). So the last
-- rank is one past the highest rank it answers for. Counting only the
-- answered ranks (0.9.47 to 0.9.49, saved as `maxRank`) came out one short.
local function skillLineLastRank(skillType, lineIndex)
  if not GetSkillLineRankXPExtents then return nil end
  local answered = nil
  for r = 1, 100 do
    local startXP = safe(function() return (GetSkillLineRankXPExtents(skillType, lineIndex, r)) end, nil)
    if startXP == nil then break end
    answered = r
  end
  return answered and (answered + 1) or nil
end

-- How far a skill line is into its current rank, as the skills window's bar
-- shows it. The game's own UI reads it this way (esoui/esoui 12.1.7):
--   playerskillsdata.lua, ZO_SkillLineData:RefreshDynamicData
--     lastRankXP, nextRankXP, currentXP = GetSkillLineXPInfo(skillType, skillLineIndex)
--   skillscomponents_shared.lua, ZO_SkillInfoXPBar_SetValue
--     maxed when nextRankXP == 0 or nextRankXP == lastRankXP;
--     else the bar is currentXP - lastRankXP of nextRankXP - lastRankXP.
-- At the last rank there is nothing to fill, so nothing is saved.
local function skillLineRankXP(skillType, lineIndex)
  if not GetSkillLineXPInfo then return nil end
  return safe(function()
    local lastXP, nextXP, currentXP = GetSkillLineXPInfo(skillType, lineIndex)
    if type(lastXP) ~= "number" or type(nextXP) ~= "number" or type(currentXP) ~= "number" then return nil end
    if nextXP == 0 or nextXP == lastXP then return nil end
    local of = nextXP - lastXP
    local into = currentXP - lastXP
    if of <= 0 or into < 0 then return nil end
    if into > of then into = of end
    return { into = into, of = of }
  end, nil)
end

local function gatherSkills(masteriesOut, classMasteryOut, playerClass)
  local lines = {}
  local seenMastery = {}
  safe(function()
    local numTypes = GetNumSkillTypes()
    for skillType = 1, numTypes do
      local numLines = GetNumSkillLines(skillType)
      for lineIndex = 1, numLines do
        local name, rank, discovered = GetSkillLineInfo(skillType, lineIndex)
        local lineName = zo_strformat("<<1>>", name)
        local classMasteryLine = isClassMasteryLineName(lineName)
        local traits = skillLineTraits(skillType, lineIndex, playerClass)
        -- Other classes' Class Mastery trees share the same display name.
        -- A character only has their own; skip the rest.
        local otherClassMastery = classMasteryLine and traits and traits.isClass and traits.isOwnClass == false
        -- A curse that is off (cured, or put away by an Armory build): the game
        -- hides the line and keeps its progress. Where the game still says the
        -- line was discovered (GetSkillLineInfo's eighth value), it is saved as
        -- it stands and marked, so the app can go on showing it.
        local curedCurse = false
        if not discovered and (lineName == "Vampire" or lineName == "Werewolf") then
          curedCurse = safe(function() return select(8, GetSkillLineInfo(skillType, lineIndex)) == true end, false) == true
        end
        -- Class Mastery is greyed-out (still listed) until unlocked, and hidden
        -- while subclassing. Dump this character's line when the game still
        -- lists it so purchased passives can show; skip only when omitted.
        if (discovered or classMasteryLine or curedCurse) and not otherClassMastery and not isVengeanceLine(skillType, lineIndex, lineName) then
          local abilities = {}
          local numAbilities = GetNumSkillAbilities(skillType, lineIndex)
          for a = 1, numAbilities do
            -- Per-ability pcall: one bad skill must not drop the rest of the line.
            local ability = safe(function()
              return gatherOneAbility(skillType, lineIndex, a, classMasteryLine)
            end, nil)
            if ability then abilities[#abilities + 1] = ability end
          end
          if masteriesOut and traits and traits.mastered then
            local mName = traits.name or lineName
            if not seenMastery[mName] then
              seenMastery[mName] = true
              masteriesOut[#masteriesOut + 1] = mName
            end
          end
          if classMasteryLine and classMasteryOut and discovered then
            classMasteryOut.unlocked = true
          end
          lines[#lines + 1] = {
            name = lineName,
            category = safe(function() return GetString("SI_SKILLTYPE", skillType) end, "Skill"),
            rank = rank or 0,
            lastRank = (not classMasteryLine) and skillLineLastRank(skillType, lineIndex) or nil,
            xp = (not classMasteryLine) and skillLineRankXP(skillType, lineIndex) or nil,
            subclassed = (traits and traits.subclassed) or false,
            active = traits and traits.isClass and (traits.classActive == true) or nil,
            ownClass = traits and traits.isClass and (traits.isOwnClass == true) or nil,
            classMastery = classMasteryLine,
            cured = curedCurse or nil,
            -- Every class line carries its class (Class Mastery is the character's own).
            className = (classMasteryLine and playerClass) or (traits and traits.className) or nil,
            abilities = abilities,
          }
        end
      end
    end
  end)
  return lines
end

-- The champion bar is its own hotbar. There is no IsChampionSkillSlotted
-- global, so asking for it stored every star as unslotted and the four
-- circles stayed empty. Read the bar the same way the champion UI does.
local function championBarSlots()
  local byId = {}
  if type(GetAssignableChampionBarStartAndEndSlots) ~= "function" then return byId end
  if type(GetSlotBoundId) ~= "function" or type(GetSlotType) ~= "function" then return byId end
  local category = HOTBAR_CATEGORY_CHAMPION
  local skillType = ACTION_TYPE_CHAMPION_SKILL
  if not category or not skillType then return byId end
  local startSlot, endSlot = GetAssignableChampionBarStartAndEndSlots()
  if type(startSlot) ~= "number" or type(endSlot) ~= "number" then return byId end
  local knowDiscipline = type(GetRequiredChampionDisciplineIdForSlot) == "function"
  local position = {}
  for slot = startSlot, endSlot do
    local pos = nil
    if knowDiscipline then
      local discId = GetRequiredChampionDisciplineIdForSlot(slot, category)
      local key = discId or 0
      pos = (position[key] or 0) + 1
      position[key] = pos
      if pos > 4 then pos = nil end
    end
    if GetSlotType(slot, category) == skillType then
      local id = GetSlotBoundId(slot, category)
      if type(id) == "number" and id ~= 0 then
        byId[id] = pos or true
      end
    end
  end
  return byId
end

local function championKind(skillId)
  if type(IsChampionSkillClusterRoot) == "function" and IsChampionSkillClusterRoot(skillId) then
    return "cluster"
  end
  if type(CanChampionSkillTypeBeSlotted) ~= "function" or type(GetChampionSkillType) ~= "function" then
    return nil
  end
  if CanChampionSkillTypeBeSlotted(GetChampionSkillType(skillId)) then
    return "slottable"
  end
  return "passive"
end

local function gatherChampion()
  local disciplines = {}
  safe(function()
    local slotted = safe(championBarSlots, {})
    local numDisc = GetNumChampionDisciplines()
    for d = 1, numDisc do
      local discId = GetChampionDisciplineId(d)
      local discName = GetChampionDisciplineName(discId)
      local stars = {}
      -- The name is looked up by discipline id. The stars are looked up by
      -- the 1-based index. Those numbers differ, and passing the id here
      -- files the blue tree under the green name and the green tree under
      -- the blue name.
      local numSkills = GetNumChampionDisciplineSkills(d)
      for s = 1, numSkills do
        local skillId = GetChampionSkillId(d, s)
        local spent = GetNumPointsSpentOnChampionSkill(skillId) or 0
        local slot = slotted[skillId]
        if spent > 0 or slot ~= nil then
          local star = {
            name = zo_strformat("<<1>>", GetChampionSkillName(skillId)),
            points = spent,
            slotted = slot ~= nil,
          }
          if type(slot) == "number" then star.slot = slot end
          -- What these points give right now, as the Champion window says it.
          local bonus = safe(function()
            return GetChampionSkillCurrentBonusText and GetChampionSkillCurrentBonusText(skillId, spent) or nil
          end, nil)
          if type(bonus) == "string" and bonus ~= "" then star.bonus = zo_strformat("<<1>>", bonus) end
          local kind = championKind(skillId)
          if kind then star.kind = kind end
          if type(GetChampionSkillIcon) == "function" then
            local icon = normIcon(GetChampionSkillIcon(skillId))
            if icon then star.icon = icon end
          end
          stars[#stars + 1] = star
        end
      end
      local spentTotal = safe(function() return GetNumSpentChampionPoints and GetNumSpentChampionPoints(discId) or nil end, nil)
      local unspent = safe(function() return GetNumUnspentChampionPoints and GetNumUnspentChampionPoints(discId) or nil end, nil)
      if #stars > 0 or (type(unspent) == "number" and unspent > 0) then
        disciplines[#disciplines + 1] = {
          name = zo_strformat("<<1>>", discName),
          stars = stars,
          -- The game's own counts for this constellation.
          spent = type(spentTotal) == "number" and spentTotal or nil,
          unspent = type(unspent) == "number" and unspent or nil,
        }
      end
    end
  end)
  return disciplines
end

local EQUIP_SLOTS = {
  { slot = EQUIP_SLOT_HEAD,        label = "Head",       bar = nil },
  { slot = EQUIP_SLOT_SHOULDERS,   label = "Shoulders",  bar = nil },
  { slot = EQUIP_SLOT_CHEST,       label = "Chest",      bar = nil },
  { slot = EQUIP_SLOT_HAND,        label = "Hands",      bar = nil },
  { slot = EQUIP_SLOT_WAIST,       label = "Waist",      bar = nil },
  { slot = EQUIP_SLOT_LEGS,        label = "Legs",       bar = nil },
  { slot = EQUIP_SLOT_FEET,        label = "Feet",       bar = nil },
  { slot = EQUIP_SLOT_NECK,        label = "Necklace",   bar = nil },
  { slot = EQUIP_SLOT_RING1,       label = "Ring 1",     bar = nil },
  { slot = EQUIP_SLOT_RING2,       label = "Ring 2",     bar = nil },
  { slot = EQUIP_SLOT_MAIN_HAND,   label = "Main Hand",  bar = "front" },
  { slot = EQUIP_SLOT_OFF_HAND,    label = "Off Hand",   bar = "front" },
  { slot = EQUIP_SLOT_BACKUP_MAIN, label = "Main Hand",  bar = "back" },
  { slot = EQUIP_SLOT_BACKUP_OFF,  label = "Off Hand",   bar = "back" },
}

local function gatherEquipped()
  local equipped = {}
  for _, e in ipairs(EQUIP_SLOTS) do
    local link = safe(function() return GetItemLink(BAG_WORN, e.slot) end, "")
    if link and link ~= "" then
      local hasSet, setName, _, _, _, setId = safe(function() return GetItemLinkSetInfo(link, false) end, false)
      -- The game's own count of this set's pieces worn (active bar), normal and perfected.
      -- Kept as the game reports them, so the app never has to guess how pieces combine.
      local _, _, _, wornCount, _, _, wornPerfected = safe(function() return GetItemLinkSetInfo(link, true) end, false)
      local _, _, enchantName = safe(function() return GetItemLinkEnchantInfo(link) end, nil)
      equipped[#equipped + 1] = {
        setCount = hasSet and type(wornCount) == "number" and wornCount or nil,
        setPerfectedCount = hasSet and type(wornPerfected) == "number" and wornPerfected or nil,
        slot = e.label,
        bar = e.bar,
        itemId = safe(function() return GetItemLinkItemId(link) end, 0),
        name = safe(function() return zo_strformat("<<1>>", GetItemLinkName(link)) end, "Unknown"),
        icon = safe(function() return normIcon(GetItemLinkIcon(link)) end, nil),
        quality = qualityString(link),
        setName = hasSet and setName ~= "" and zo_strformat("<<1>>", setName) or nil,
        setId = hasSet and setId or nil,
        trait = traitString(link),
        enchant = enchantName and enchantName ~= "" and zo_strformat("<<1>>", enchantName) or nil,
        -- What the piece is, from the game's own types ("Heavy Head", "Inferno Staff").
        type = safe(function() return (pieceTypeInfo(link)) end, nil),
        scribing = {},
      }
      safe(function() itemValues(link, equipped[#equipped]) end)
    end
  end
  return equipped
end

-- Wizard's Wardrobe integration ------------------------------------------
-- WW writes its own SavedVariables global `WizardsWardrobeSV`. Because we load
-- after it (## OptionalDependsOn), that table is in memory when we snapshot.
-- We only READ it, resolve item/skill names + icons with in-game APIs, and copy
-- a display-ready structure into our own snapshot. Nothing is written back to
-- WW, nothing is computed, and if WW is absent this is a silent no-op.

-- WW gear keys are EQUIP_SLOT_* constants; map to readable labels.
local WW_GEAR_SLOTS = {
  { slot = EQUIP_SLOT_HEAD,        label = "Head" },
  { slot = EQUIP_SLOT_SHOULDERS,   label = "Shoulders" },
  { slot = EQUIP_SLOT_CHEST,       label = "Chest" },
  { slot = EQUIP_SLOT_HAND,        label = "Hands" },
  { slot = EQUIP_SLOT_WAIST,       label = "Waist" },
  { slot = EQUIP_SLOT_LEGS,        label = "Legs" },
  { slot = EQUIP_SLOT_FEET,        label = "Feet" },
  { slot = EQUIP_SLOT_NECK,        label = "Necklace" },
  { slot = EQUIP_SLOT_RING1,       label = "Ring 1" },
  { slot = EQUIP_SLOT_RING2,       label = "Ring 2" },
  { slot = EQUIP_SLOT_MAIN_HAND,   label = "Main Hand" },
  { slot = EQUIP_SLOT_OFF_HAND,    label = "Off Hand" },
  { slot = EQUIP_SLOT_BACKUP_MAIN, label = "Backup Main" },
  { slot = EQUIP_SLOT_BACKUP_OFF,  label = "Backup Off" },
  { slot = EQUIP_SLOT_POISON,      label = "Poison" },
  { slot = EQUIP_SLOT_BACKUP_POISON, label = "Backup Poison" },
}

-- Readable zone names for WW's tags. Falls back to the tag if unknown.
local WW_ZONE_NAMES = {
  GEN = "General", PVP = "PvP", SUB = "Substitution",
  AA = "Aetherian Archive", HRC = "Hel Ra Citadel", SO = "Sanctum Ophidia",
  MOL = "Maw of Lorkhaj", HOF = "Halls of Fabrication", AS = "Asylum Sanctorium",
  CR = "Cloudrest", SS = "Sunspire", KA = "Kyne's Aegis", RG = "Rockgrove",
  DSR = "Dreadsail Reef", SE = "Sanity's Edge", LC = "Lucent Citadel",
  OC = "Ossein Cage", IA = "Infinite Archive", BRP = "Blackrose Prison",
}

-- `places` (Readers.gearPlaces) says where each item is right now, by the
-- unique id Wizard's Wardrobe saved the piece under: the same lookup WW does
-- before it equips a setup (WW.GetItemLocation, WWB.ScanBank).
local function wwResolveGear(gearTable, places)
  if type(gearTable) ~= "table" then return {} end
  local mythicSlot = gearTable.mythic
  local pieces = {}
  for _, entry in ipairs(WW_GEAR_SLOTS) do
    local g = gearTable[entry.slot]
    local link = type(g) == "table" and g.link or nil
    if link and link ~= "" and (g.id == nil or tostring(g.id) ~= "0") then
      local hasSet, setName, _, _, _, setId = safe(function() return GetItemLinkSetInfo(link, false) end, false)
      pieces[#pieces + 1] = {
        slot = entry.label,
        name = safe(function() return zo_strformat("<<1>>", GetItemLinkName(link)) end, entry.label),
        icon = safe(function() return normIcon(GetItemLinkIcon(link)) end, nil),
        setName = (hasSet and setName ~= "") and zo_strformat("<<1>>", setName) or nil,
        setId = hasSet and setId or nil,
        trait = traitString(link),
        quality = qualityString(link),
        mythic = (mythicSlot ~= nil and entry.slot == mythicSlot) or false,
      }
      -- 0.9.59: the item's unique id as WW keeps it, and whether that item
      -- is on the character saving, in the bank, or neither.
      if g.id ~= nil then
        pieces[#pieces].uid = tostring(g.id)
        if type(places) == "table" then
          pieces[#pieces].where = places[tostring(g.id)] or "elsewhere"
        end
      end
    end
  end
  return pieces
end

local function wwResolveBars(skillsTable)
  if type(skillsTable) ~= "table" then return {} end
  local bars = {}
  local map = { [0] = "front", [1] = "back" }
  for hotbar = 0, 1 do
    local slots = skillsTable[hotbar]
    if type(slots) == "table" then
      local skills = {}
      for slot = 3, 8 do
        local raw = slots[slot]
        local abilityId = type(raw) == "table" and raw.id or raw
        abilityId = tonumber(abilityId)
        if abilityId and abilityId > 0 then
          local skill = {
            name = safe(function() return zo_strformat("<<1>>", GetAbilityName(abilityId)) end, nil),
            icon = safe(function() return normIcon(GetAbilityIcon(abilityId)) end, nil),
          }
          local desc = abilityDescription(abilityId)
          if desc and desc ~= "" then skill.description = desc end
          skills[#skills + 1] = skill
        end
      end
      if #skills > 0 then bars[#bars + 1] = { bar = map[hotbar], skills = skills } end
    end
  end
  return bars
end

local function wwResolveCP(cpTable)
  local names = {}
  if type(cpTable) ~= "table" then return names end
  for _, starId in pairs(cpTable) do
    local id = tonumber(starId)
    if id and id > 0 and GetChampionSkillName then
      local n = safe(function() return zo_strformat("<<1>>", GetChampionSkillName(id)) end, nil)
      if n and n ~= "" then names[#names + 1] = n end
    end
  end
  return names
end

local function wwResolveFood(foodTable)
  if type(foodTable) ~= "table" then return nil end
  local link = foodTable.link
  if not link or link == "" then return nil end
  return {
    slot = "Food",
    name = safe(function() return zo_strformat("<<1>>", GetItemLinkName(link)) end, nil),
    icon = safe(function() return normIcon(GetItemLinkIcon(link)) end, nil),
  }
end

-- The name shown in WW's page dropdown. Custom names are stored as-is.
-- The addon's own default (en) is "Page N"; use that only when none was saved.
local function wwPageName(pageInfo, pageId)
  if type(pageInfo) == "table" and type(pageInfo.name) == "string" and pageInfo.name ~= "" then
    return pageInfo.name
  end
  return "Page " .. tostring(pageId)
end

local function wwPageInfo(pages, tag, pageId)
  if type(pages) ~= "table" or type(pages[tag]) ~= "table" then return nil end
  return pages[tag][pageId] or pages[tag][tostring(pageId)]
end

local function wwBuildZones(setups, pages, places)
  local zones = {}
  if type(setups) ~= "table" then return zones end
  for tag, pageMap in pairs(setups) do
    if type(pageMap) == "table" then
      local zone = { tag = tag, name = WW_ZONE_NAMES[tag] or tag, pages = {} }
      local seen = {}
      for rawId, setupList in pairs(pageMap) do
        -- pageId 0 is WW's "current page" pointer, not a real page.
        local pageId = tonumber(rawId)
        if pageId and pageId >= 1 and type(setupList) == "table" then
          local pageInfo = wwPageInfo(pages, tag, pageId)
          local page = {
            id = pageId,
            name = wwPageName(pageInfo, pageId),
            setups = {},
          }
          for index = 1, #setupList do
            local s = setupList[index]
            if type(s) == "table" then
              page.setups[#page.setups + 1] = {
                name = s.name or "",
                gear = wwResolveGear(s.gear, places),
                bars = wwResolveBars(s.skills),
                cp = wwResolveCP(s.cp),
                food = wwResolveFood(s.food),
              }
            end
          end
          seen[pageId] = true
          zone.pages[#zone.pages + 1] = page
        end
      end
      -- A renamed page can exist before any setup is written.
      if type(pages) == "table" and type(pages[tag]) == "table" then
        for rawId, pageInfo in pairs(pages[tag]) do
          local pageId = tonumber(rawId)
          if pageId and pageId >= 1 and not seen[pageId] and type(pageInfo) == "table" then
            local name = wwPageName(pageInfo, pageId)
            if type(pageInfo.name) == "string" and pageInfo.name ~= "" then
              zone.pages[#zone.pages + 1] = { id = pageId, name = name, setups = {} }
            end
          end
        end
      end
      table.sort(zone.pages, function(a, b) return (a.id or 0) < (b.id or 0) end)
      if #zone.pages > 0 then zones[#zones + 1] = zone end
    end
  end
  return zones
end

-- WW shows whichever storage the page dropdown is bound to: this character,
-- another character, or the account-wide wardrobe.
local function wwLookupStore(root, id)
  if id == nil then return nil, false end
  if id == "$AccountWide" or tostring(id) == "$AccountWide" then
    local acc = root["$AccountWide"]
    if type(acc) == "table" and type(acc.accountWideStorage) == "table" then
      return acc.accountWideStorage, true
    end
    return nil, true
  end
  local store = root[id] or root[tostring(id)]
  if type(store) == "table" and type(store.setups) == "table" then
    return store, false
  end
  return nil, false
end

-- Read the Wizard's Wardrobe the player currently has open.
local function gatherWardrobe(charId, places)
  return safe(function()
    if type(WizardsWardrobeSV) ~= "table" then return nil end
    local displayName = GetDisplayName()
    local root = WizardsWardrobeSV.Default and WizardsWardrobeSV.Default[displayName]
    if type(root) ~= "table" then return nil end

    local rawId = GetCurrentCharacterId and GetCurrentCharacterId() or charId
    local charStore = root[rawId] or root[tostring(rawId)] or root[charId]
    local selectedId = rawId
    if type(charStore) == "table" and charStore.selectedCharacterId ~= nil then
      selectedId = charStore.selectedCharacterId
    end

    local store, accountWide = wwLookupStore(root, selectedId)
    local from = selectedId
    if type(store) ~= "table" or type(store.setups) ~= "table" then
      store, accountWide = wwLookupStore(root, rawId or charId)
      from = rawId or charId
    end
    if type(store) ~= "table" or type(store.setups) ~= "table" then
      store, accountWide = wwLookupStore(root, "$AccountWide")
      from = "$AccountWide"
    end
    if type(store) ~= "table" or type(store.setups) ~= "table" then return nil end

    -- Where a piece is only means something for setups this character can
    -- wear: its own, or the account's. When WW is showing another
    -- character's setups, their gear is not called missing here.
    local mine = accountWide or tostring(from) == tostring(rawId) or tostring(from) == tostring(charId)
    local zones = wwBuildZones(store.setups, store.pages, mine and places or nil)
    if #zones == 0 then return nil end
    return { accountWide = accountWide, zones = zones }
  end, nil)
end

----------------------------------------------------------------------
-- Dailies: random dungeon rewards, crafting writs, Undaunted pledges
--
-- Journal + LFG APIs at logout, plus tiny quest-event flags so a turn-in
-- still counts after the quest leaves the journal. Flags live in
-- sv.dailyFlags (addon-internal) and expire at the megaserver daily reset
-- (EU 03:00 UTC, NA 10:00 UTC — same clock as pledges / writs / randoms).
-- Event handlers only write a flag — they never scan bags or take a snapshot.
-- Writs/pledges not in the journal and not flagged done are unknown, never
-- invented as available — the game does not say "already completed today".
----------------------------------------------------------------------

-- ZOS / ESO-Hub: EU 03:00 UTC, NA 10:00 UTC. Never a single 10:00 clock.
local function megaserverResetHourUtc()
  local world = safe(function()
    if GetWorldName then return GetWorldName() end
  end, "") or ""
  if tostring(world):find("NA", 1, true) then return 10 end
  return 3
end

local WRIT_DEFS = {
  { craft = "blacksmithing", name = "Blacksmith Writ", match = "blacksmith" },
  { craft = "clothing", name = "Clothier Writ", match = "clothier" },
  { craft = "woodworking", name = "Woodworker Writ", match = "woodworker" },
  { craft = "enchanting", name = "Enchanter Writ", match = "enchanter" },
  { craft = "alchemy", name = "Alchemist Writ", match = "alchemist" },
  { craft = "provisioning", name = "Provisioner Writ", match = "provisioner" },
  { craft = "jewelry", name = "Jewelry Crafting Writ", match = "jewelry" },
}

-- Same live NPC split the hub uses. English names only.
-- Maj = 12 original easier I/II. Glirion = 12 original harder (CoA + CoH).
-- Urgarlag = every DLC dungeon from Imperial City Prison onward.
local PLEDGE_GIVERS = {
  maj = {
    "Fungal Grotto I", "Fungal Grotto II",
    "Banished Cells I", "Banished Cells II",
    "Spindleclutch I", "Spindleclutch II",
    "Darkshade Caverns I", "Darkshade Caverns II",
    "Elden Hollow I", "Elden Hollow II",
    "Wayrest Sewers I", "Wayrest Sewers II",
  },
  glirion = {
    "Arx Corinium", "Blackheart Haven", "Blessed Crucible", "Direfrost Keep",
    "Selene's Web", "Tempest Island", "Vaults of Madness", "Volenfell",
    "Crypt of Hearts I", "Crypt of Hearts II",
    "City of Ash I", "City of Ash II",
  },
  urgarlag = {
    "Imperial City Prison", "White-Gold Tower", "White Gold Tower",
    "Cradle of Shadows", "Ruins of Mazzatun",
    "Bloodroot Forge", "Falkreath Hold",
    "Fang Lair", "Scalecaller Peak",
    "Moon Hunter Keep", "March of Sacrifices",
    "Frostvault", "Depths of Malatar",
    "Lair of Maarselok", "Moongrave Fane",
    "Icereach", "Unhallowed Grave",
    "Castle Thorn", "Stone Garden",
    "Black Drake Villa", "The Cauldron", "Cauldron",
    "Red Petal Bastion", "Dread Cellar", "The Dread Cellar",
    "Coral Aerie", "Shipwright's Regret",
    "Earthen Root Enclave", "Graven Deep",
    "Bal Sunnar", "Scrivener's Hall",
    "Oathsworn Pit", "Bedlam Veil",
    "Exiled Redoubt", "Lep Seclusa",
    "Naj-Caldeesh", "Black Gem Foundry",
  },
}

local PLEDGE_GIVER_NAMES = {
  maj = "Maj al-Ragath",
  glirion = "Glirion the Redbeard",
  urgarlag = "Urgarlag Chief-bane",
}

local PLEDGE_ORDER = { "maj", "glirion", "urgarlag" }

-- In-game pledge quest IDs (WPamA PID). Giver is this table, never the NPC
-- you happen to be standing next to at logout.
local PLEDGE_BY_ID = {
  [5244] = { giver = "maj", dungeon = "Banished Cells I" },
  [5246] = { giver = "maj", dungeon = "Banished Cells II" },
  [5247] = { giver = "maj", dungeon = "Fungal Grotto I" },
  [5248] = { giver = "maj", dungeon = "Fungal Grotto II" },
  [5260] = { giver = "maj", dungeon = "Spindleclutch I" },
  [5273] = { giver = "maj", dungeon = "Spindleclutch II" },
  [5274] = { giver = "maj", dungeon = "Darkshade Caverns I" },
  [5275] = { giver = "maj", dungeon = "Darkshade Caverns II" },
  [5276] = { giver = "maj", dungeon = "Elden Hollow I" },
  [5277] = { giver = "maj", dungeon = "Elden Hollow II" },
  [5278] = { giver = "maj", dungeon = "Wayrest Sewers I" },
  [5282] = { giver = "maj", dungeon = "Wayrest Sewers II" },
  [5283] = { giver = "glirion", dungeon = "Crypt of Hearts I" },
  [5284] = { giver = "glirion", dungeon = "Crypt of Hearts II" },
  [5288] = { giver = "glirion", dungeon = "Arx Corinium" },
  [5290] = { giver = "glirion", dungeon = "City of Ash I" },
  [5291] = { giver = "glirion", dungeon = "Direfrost Keep" },
  [5301] = { giver = "glirion", dungeon = "Tempest Island" },
  [5303] = { giver = "glirion", dungeon = "Volenfell" },
  [5305] = { giver = "glirion", dungeon = "Blackheart Haven" },
  [5306] = { giver = "glirion", dungeon = "Blessed Crucible" },
  [5307] = { giver = "glirion", dungeon = "Selene's Web" },
  [5309] = { giver = "glirion", dungeon = "Vaults of Madness" },
  [5381] = { giver = "glirion", dungeon = "City of Ash II" },
  [5382] = { giver = "urgarlag", dungeon = "Imperial City Prison" },
  [5431] = { giver = "urgarlag", dungeon = "White-Gold Tower" },
  [5636] = { giver = "urgarlag", dungeon = "Ruins of Mazzatun" },
  [5780] = { giver = "urgarlag", dungeon = "Cradle of Shadows" },
  [6053] = { giver = "urgarlag", dungeon = "Bloodroot Forge" },
  [6054] = { giver = "urgarlag", dungeon = "Falkreath Hold" },
  [6154] = { giver = "urgarlag", dungeon = "Scalecaller Peak" },
  [6155] = { giver = "urgarlag", dungeon = "Fang Lair" },
  [6187] = { giver = "urgarlag", dungeon = "Moon Hunter Keep" },
  [6189] = { giver = "urgarlag", dungeon = "March of Sacrifices" },
  [6250] = { giver = "urgarlag", dungeon = "Frostvault" },
  [6252] = { giver = "urgarlag", dungeon = "Depths of Malatar" },
  [6350] = { giver = "urgarlag", dungeon = "Moongrave Fane" },
  [6352] = { giver = "urgarlag", dungeon = "Lair of Maarselok" },
  [6415] = { giver = "urgarlag", dungeon = "Icereach" },
  [6417] = { giver = "urgarlag", dungeon = "Unhallowed Grave" },
  [6506] = { giver = "urgarlag", dungeon = "Stone Garden" },
  [6508] = { giver = "urgarlag", dungeon = "Castle Thorn" },
  [6577] = { giver = "urgarlag", dungeon = "Black Drake Villa" },
  [6579] = { giver = "urgarlag", dungeon = "The Cauldron" },
  [6684] = { giver = "urgarlag", dungeon = "Red Petal Bastion" },
  [6686] = { giver = "urgarlag", dungeon = "The Dread Cellar" },
  [6741] = { giver = "urgarlag", dungeon = "Coral Aerie" },
  [6743] = { giver = "urgarlag", dungeon = "Shipwright's Regret" },
  [6836] = { giver = "urgarlag", dungeon = "Earthen Root Enclave" },
  [6838] = { giver = "urgarlag", dungeon = "Graven Deep" },
  [6897] = { giver = "urgarlag", dungeon = "Bal Sunnar" },
  [7028] = { giver = "urgarlag", dungeon = "Scrivener's Hall" },
  [7106] = { giver = "urgarlag", dungeon = "Oathsworn Pit" },
  [7156] = { giver = "urgarlag", dungeon = "Bedlam Veil" },
  [7236] = { giver = "urgarlag", dungeon = "Exiled Redoubt" },
  [7238] = { giver = "urgarlag", dungeon = "Lep Seclusa" },
  [7321] = { giver = "urgarlag", dungeon = "Naj-Caldeesh" },
  [7324] = { giver = "urgarlag", dungeon = "Black Gem Foundry" },
}

local WRIT_BY_ID = {
  [5368] = "blacksmithing", [5377] = "blacksmithing", [5392] = "blacksmithing",
  [5374] = "clothing", [5388] = "clothing", [5389] = "clothing",
  [5394] = "woodworking", [5395] = "woodworking", [5396] = "woodworking",
  [5415] = "alchemy", [5416] = "alchemy", [5417] = "alchemy", [5418] = "alchemy",
  [6098] = "alchemy", [6099] = "alchemy", [6100] = "alchemy", [6101] = "alchemy",
  [6102] = "alchemy", [6103] = "alchemy", [6104] = "alchemy", [6105] = "alchemy",
  [5400] = "enchanting", [5406] = "enchanting", [5407] = "enchanting",
  [5409] = "provisioning", [5412] = "provisioning", [5413] = "provisioning", [5414] = "provisioning",
  [6218] = "jewelry", [6227] = "jewelry", [6228] = "jewelry",
}

-- WPamA world-boss daily quest IDs. One pick per zone per day.
local WORLD_BOSS_BY_ID = {
  [5522] = "wrothgar", [5523] = "wrothgar", [5524] = "wrothgar",
  [5519] = "wrothgar", [5518] = "wrothgar", [5521] = "wrothgar",
  [5865] = "vvardenfell", [5904] = "vvardenfell", [5866] = "vvardenfell",
  [5918] = "vvardenfell", [5916] = "vvardenfell", [5906] = "vvardenfell",
  [5606] = "gold-coast", [5605] = "gold-coast",
  [6082] = "summerset", [6087] = "summerset", [6083] = "summerset",
  [6084] = "summerset", [6086] = "summerset", [6085] = "summerset",
  [6380] = "northern-elsweyr", [6382] = "northern-elsweyr", [6381] = "northern-elsweyr",
  [6377] = "northern-elsweyr", [6378] = "northern-elsweyr", [6379] = "northern-elsweyr",
  [6509] = "western-skyrim", [6517] = "western-skyrim", [6518] = "western-skyrim", [6519] = "western-skyrim",
  [6526] = "blackreach", [6527] = "blackreach",
  [6651] = "blackwood", [6652] = "blackwood", [6650] = "blackwood",
  [6653] = "blackwood", [6645] = "blackwood", [6649] = "blackwood",
  [6816] = "high-isle", [6807] = "high-isle", [6821] = "high-isle",
  [6808] = "high-isle", [6803] = "high-isle", [6822] = "high-isle",
  [7040] = "telvanni", [7044] = "telvanni",
  [7039] = "apocrypha", [7041] = "apocrypha", [7042] = "apocrypha", [7043] = "apocrypha",
  [7109] = "gold-road", [7116] = "gold-road", [7117] = "gold-road",
  [7118] = "gold-road", [7119] = "gold-road", [7120] = "gold-road",
  [7266] = "solstice", [7264] = "solstice", [7265] = "solstice",
  [7271] = "solstice", [7272] = "solstice", [7270] = "solstice",
}

local function normDungeon(name)
  if not name then return "" end
  local s = tostring(name):lower()
  s = s:gsub("^pledge:%s*", "")
  s = s:gsub("^the%s+", "")
  s = s:gsub("%-", " ")
  s = s:gsub("%s+", " ")
  s = s:match("^%s*(.-)%s*$") or ""
  return s
end

local PLEDGE_BY_DUNGEON = {}
for giver, list in pairs(PLEDGE_GIVERS) do
  for _, name in ipairs(list) do
    PLEDGE_BY_DUNGEON[normDungeon(name)] = giver
  end
end

local function nextResetAt(ts)
  ts = ts or GetTimeStamp()
  local hour = megaserverResetHourUtc()
  local remain = safe(function()
    if GetTimeUntilNextDailyLoginRewardClaimS then
      return GetTimeUntilNextDailyLoginRewardClaimS()
    end
  end, nil)
  if type(remain) == "number" and remain > 0 and remain < 36 * 3600 then
    return ts + math.floor(remain)
  end
  local secs = ts % 86400
  local today = ts - secs + hour * 3600
  if ts < today then return today end
  return today + 86400
end

-- Civil date from a UTC unix timestamp. ESO's os.date is local and has no `!`.
local function utcYmd(ts)
  local z = math.floor(ts / 86400) + 719468
  local era = math.floor(z / 146097)
  if z < 0 then era = math.floor((z - 146096) / 146097) end
  local doe = z - era * 146097
  local yoe = math.floor((doe - math.floor(doe / 1460) + math.floor(doe / 36524) - math.floor(doe / 146096)) / 365)
  local y = yoe + era * 400
  local doy = doe - (365 * yoe + math.floor(yoe / 4) - math.floor(yoe / 100) + math.floor(yoe / 400))
  local mp = math.floor((5 * doy + 2) / 153)
  local d = doy - math.floor((153 * mp + 2) / 5) + 1
  local m = mp + (mp < 10 and 3 or -9)
  y = y + (m <= 2 and 1 or 0)
  return string.format("%04d-%02d-%02d", y, m, d)
end

local function esoDayKey(ts)
  ts = ts or GetTimeStamp()
  return utcYmd(ts - megaserverResetHourUtc() * 3600)
end

local function currentCharId()
  return safe(function() return zo_strformat("<<1>>", GetCurrentCharacterId()) end, nil)
end

local function cleanQuestName(name)
  if not name or name == "" then return "" end
  local formatted = safe(function() return zo_strformat("<<1>>", name) end, name)
  return tostring(formatted or name)
end

-- ZO_SavedVars may reload a character id as a number or a string. Try both.
local function dailyFlagKeys(charId)
  local keys = { tostring(charId) }
  local n = tonumber(charId)
  if n then keys[#keys + 1] = n end
  return keys
end

local function ensureDailyBucket(charId)
  if not sv or not charId then return nil end
  sv.dailyFlags = sv.dailyFlags or {}
  local today = esoDayKey()
  for _, k in ipairs(dailyFlagKeys(charId)) do
    local bucket = sv.dailyFlags[k]
    if type(bucket) == "table" and bucket.dayKey == today then
      bucket.writs = bucket.writs or {}
      bucket.pledges = bucket.pledges or {}
      bucket.worldBosses = bucket.worldBosses or {}
      return bucket
    end
  end
  local bucket = { dayKey = today, writs = {}, pledges = {}, worldBosses = {} }
  sv.dailyFlags[tostring(charId)] = bucket
  return bucket
end

local CRAFT_BY_TYPE = {}
if CRAFTING_TYPE_BLACKSMITHING then CRAFT_BY_TYPE[CRAFTING_TYPE_BLACKSMITHING] = "blacksmithing" end
if CRAFTING_TYPE_CLOTHIER then CRAFT_BY_TYPE[CRAFTING_TYPE_CLOTHIER] = "clothing" end
if CRAFTING_TYPE_WOODWORKING then CRAFT_BY_TYPE[CRAFTING_TYPE_WOODWORKING] = "woodworking" end
if CRAFTING_TYPE_ENCHANTING then CRAFT_BY_TYPE[CRAFTING_TYPE_ENCHANTING] = "enchanting" end
if CRAFTING_TYPE_ALCHEMY then CRAFT_BY_TYPE[CRAFTING_TYPE_ALCHEMY] = "alchemy" end
if CRAFTING_TYPE_PROVISIONING then CRAFT_BY_TYPE[CRAFTING_TYPE_PROVISIONING] = "provisioning" end
if CRAFTING_TYPE_JEWELRYCRAFTING then CRAFT_BY_TYPE[CRAFTING_TYPE_JEWELRYCRAFTING] = "jewelry" end

local function journalQuestId(journalIndex, fallbackId)
  if type(fallbackId) == "number" and fallbackId > 0 then return fallbackId end
  if not journalIndex or not GetJournalQuestId then return nil end
  local id = safe(function() return GetJournalQuestId(journalIndex) end, nil)
  if type(id) == "number" and id > 0 then return id end
  return nil
end

local function questNameFromId(id)
  if not id or not GetQuestName then return "" end
  return cleanQuestName(safe(function() return GetQuestName(id) end, ""))
end

local function matchWrit(questName, questId)
  if type(questId) == "number" and WRIT_BY_ID[questId] then
    local craft = WRIT_BY_ID[questId]
    for _, def in ipairs(WRIT_DEFS) do
      if def.craft == craft then return def end
    end
  end
  if not questName then return nil end
  local lower = tostring(questName):lower()
  if lower:find("masterful", 1, true) or lower:find("master writ", 1, true) then
    return nil
  end
  for _, def in ipairs(WRIT_DEFS) do
    if lower:find(def.match, 1, true) then return def end
  end
  return nil
end

local function giverFromNpcName(name)
  if not name or name == "" then return nil end
  local n = tostring(name):lower()
  if n:find("urgarlag", 1, true) then return "urgarlag" end
  if n:find("glirion", 1, true) then return "glirion" end
  if n:find("maj", 1, true) and n:find("ragath", 1, true) then return "maj" end
  if n:find("maj al", 1, true) then return "maj" end
  return nil
end

local function interactGiver()
  for _, tag in ipairs({ "interact", "reticleover" }) do
    local name = cleanQuestName(safe(function()
      if GetUnitName then return GetUnitName(tag) end
    end, ""))
    local giver = giverFromNpcName(name)
    if giver then return giver end
  end
  return nil
end

local function scanTextForGiver(text)
  return giverFromNpcName(text)
end

-- In-game giver from the journal text (who sent you), not a dungeon-name table.
local function giverFromJournal(journalIndex)
  if not journalIndex then return nil end
  if GetJournalQuestInfo then
    local packed = { pcall(GetJournalQuestInfo, journalIndex) }
    if packed[1] then
      for i = 2, #packed do
        if type(packed[i]) == "string" then
          local giver = scanTextForGiver(packed[i])
          if giver then return giver end
        end
      end
    end
  end
  if GetJournalQuestConditionInfo then
    local steps = safe(function()
      return GetJournalQuestNumSteps and GetJournalQuestNumSteps(journalIndex)
    end, 4) or 4
    for step = 1, math.max(1, steps) do
      for cond = 1, 8 do
        local packed = { pcall(GetJournalQuestConditionInfo, journalIndex, step, cond) }
        if packed[1] and type(packed[2]) == "string" then
          local giver = scanTextForGiver(packed[2])
          if giver then return giver end
        end
      end
    end
  end
  return nil
end

local PLEDGE_BY_NAME = nil
local function ensurePledgeNameMap()
  if PLEDGE_BY_NAME then return end
  PLEDGE_BY_NAME = {}
  for id, row in pairs(PLEDGE_BY_ID) do
    local n = questNameFromId(id)
    if n ~= "" then PLEDGE_BY_NAME[n:lower()] = row end
  end
end

-- WPamA: giver is dungeon → NPC from the pledge quest id, never the interact unit.
local function matchPledge(questName, journalIndex, questId)
  questId = journalQuestId(journalIndex, questId)
  if questId and PLEDGE_BY_ID[questId] then
    local row = PLEDGE_BY_ID[questId]
    return row.giver, row.dungeon, questId
  end
  ensurePledgeNameMap()
  local name = cleanQuestName(questName)
  if name ~= "" and PLEDGE_BY_NAME[name:lower()] then
    local row = PLEDGE_BY_NAME[name:lower()]
    return row.giver, row.dungeon, questId
  end
  if not name or name == "" then return nil, nil, questId end
  local dungeon = tostring(name):gsub("^Pledge:%s*", ""):gsub("^pledge:%s*", "")
  dungeon = dungeon:match("^%s*(.-)%s*$") or dungeon
  local giver = PLEDGE_BY_DUNGEON[normDungeon(dungeon)]
  if not giver then return nil, dungeon, questId end
  return giver, dungeon, questId
end

local function pledgeStepReady(journalIndex)
  if not journalIndex or not GetJournalQuestInfo then return false end
  local packed = { pcall(GetJournalQuestInfo, journalIndex) }
  if not packed[1] then return false end
  for i = 2, #packed do
    if type(packed[i]) == "string" and packed[i] ~= "" then
      local text = packed[i]
      if text:find("Return to", 1, true) or text:find("Talk to", 1, true)
        or text:find("return to", 1, true) or text:find("talk to", 1, true) then
        return true
      end
    end
  end
  return false
end

-- Undaunted pledges do not write "Hard Mode" on the Death Challenge. Live
-- journal shape (UESP / in-game): required "Kill <boss>", hidden "Enter
-- <dungeon> in Veteran Mode", optional Death Challenge (Scroll / altar / …)
-- which only appears after you enter Veteran. Incomplete optionals are not
-- unfinished combat — treating them as such left every Normal clear as a
-- blank check. Mirror of src/lib/game/pledge-objectives.ts.
local function journalPledgeObjectives(journalIndex)
  local difficulty, hardMode = nil, nil
  local requiredDone, requiredOpen = false, false
  local sawVeteran, veteranDone = false, false
  local sawHm, hmDone = false, false
  if not journalIndex or not GetJournalQuestConditionInfo then
    return difficulty, hardMode, false
  end
  local numSteps = safe(function()
    return GetJournalQuestNumSteps and GetJournalQuestNumSteps(journalIndex)
  end, 0) or 0
  if type(numSteps) ~= "number" or numSteps < 1 then numSteps = 4 end

  for step = 1, numSteps do
    local stepText, visibility, numCond = "", nil, nil
    if GetJournalQuestStepInfo then
      local packed = { pcall(GetJournalQuestStepInfo, journalIndex, step) }
      if packed[1] then
        if type(packed[2]) == "string" then stepText = packed[2] end
        visibility = packed[3]
        if type(packed[6]) == "number" then numCond = packed[6] end
      end
    end
    local stepLower = stepText:lower()
    local optionalStep = stepLower:find("optional", 1, true)
      or (QUEST_STEP_VISIBILITY_HINT ~= nil and visibility == QUEST_STEP_VISIBILITY_HINT)
    local hiddenStep = stepLower:find("hidden", 1, true)
      or stepLower:find("veteran mode", 1, true)
      or (QUEST_STEP_VISIBILITY_HIDDEN ~= nil and visibility == QUEST_STEP_VISIBILITY_HIDDEN)

    if type(numCond) ~= "number" or numCond < 1 then
      numCond = safe(function()
        return GetJournalQuestNumConditions and GetJournalQuestNumConditions(journalIndex, step)
      end, 8) or 8
    end
    if type(numCond) ~= "number" or numCond < 1 then numCond = 8 end

    for cond = 1, numCond do
      local packed = { pcall(GetJournalQuestConditionInfo, journalIndex, step, cond) }
      if packed[1] and type(packed[2]) == "string" and packed[2] ~= "" then
        local text = packed[2]:lower()
        local current, maxv, isComplete, isVisible = packed[3], packed[4], packed[6], packed[8]
        local done = isComplete == true
          or (type(current) == "number" and type(maxv) == "number" and maxv > 0 and current >= maxv)
        local turnIn = text:find("return", 1, true) or text:find("talk to", 1, true)
        local hidden = hiddenStep or isVisible == false
        local isVet = text:find("veteran", 1, true) or stepLower:find("veteran", 1, true)
        local isHm = (not isVet) and (
          text:find("hard mode", 1, true) or text:find("hardmode", 1, true)
          or text:find("glorious battle", 1, true)
          or optionalStep
        )
        if turnIn then
          -- Turn-in step. Not a mode signal.
        elseif isVet then
          sawVeteran = true
          if done then veteranDone = true end
        elseif isHm then
          sawHm = true
          if done then hmDone = true end
        elseif hidden then
          -- Other hidden rows are not required combat.
        elseif done then
          requiredDone = true
        else
          requiredOpen = true
        end
      end
    end
  end

  local questComplete = safe(function()
    return GetJournalQuestIsComplete and GetJournalQuestIsComplete(journalIndex)
  end, false)
  local ready = questComplete == true or (requiredDone and not requiredOpen)

  if hmDone then
    difficulty = "veteran"
    hardMode = true
  elseif veteranDone or sawHm then
    -- Death Challenge only appears after entering Veteran.
    difficulty = "veteran"
    hardMode = false
  elseif ready and not veteranDone and not sawHm and (sawVeteran or requiredDone) then
    difficulty = "normal"
    hardMode = false
  end
  return difficulty, hardMode, ready
end

-- Journal writs sometimes have a blank name / QUEST_TYPE_NONE. Craft type from
-- the condition is the in-game truth (same path Lazy Writ Crafter uses).
local function journalWritCraft(journalIndex)
  if GetQuestConditionItemInfo then
    for step = 1, 2 do
      for cond = 1, 6 do
        local packed = { pcall(GetQuestConditionItemInfo, journalIndex, step, cond) }
        if packed[1] then
          local craftType = packed[4] or packed[3]
          if type(craftType) == "number" and CRAFT_BY_TYPE[craftType] then
            return CRAFT_BY_TYPE[craftType]
          end
        end
      end
    end
  end
  return nil
end

local function flagWrit(questName, status, journalIndex, questId)
  questId = journalQuestId(journalIndex, questId)
  local craft = journalIndex and journalWritCraft(journalIndex) or nil
  if not craft then
    local def = matchWrit(questName, questId)
    craft = def and def.craft or nil
  end
  if not craft then return end
  local bucket = ensureDailyBucket(currentCharId())
  if not bucket then return end
  if status == "cleared" then
    if bucket.writs[craft] ~= "done" then bucket.writs[craft] = nil end
    return
  end
  if status == "done" or bucket.writs[craft] ~= "done" then
    bucket.writs[craft] = status
  end
end

local WORLD_BOSS_BY_NAME = nil
local function ensureWorldBossNameMap()
  if WORLD_BOSS_BY_NAME then return end
  WORLD_BOSS_BY_NAME = {}
  for id, zone in pairs(WORLD_BOSS_BY_ID) do
    local n = questNameFromId(id)
    if n ~= "" then WORLD_BOSS_BY_NAME[n:lower()] = { zone = zone, questId = id } end
  end
end

local function flagWorldBoss(questName, status, journalIndex, questId)
  questId = journalQuestId(journalIndex, questId)
  local zone = questId and WORLD_BOSS_BY_ID[questId] or nil
  if not zone then
    ensureWorldBossNameMap()
    local row = WORLD_BOSS_BY_NAME[tostring(cleanQuestName(questName) or ""):lower()]
    if row then
      zone = row.zone
      questId = row.questId
    end
  end
  if not zone or not questId then return end
  local bucket = ensureDailyBucket(currentCharId())
  if not bucket then return end
  bucket.worldBosses = bucket.worldBosses or {}
  local name = cleanQuestName(questName)
  if name == "" then name = questNameFromId(questId) end
  local prev = bucket.worldBosses[tostring(questId)]
  if status == "cleared" then
    if prev and prev.status ~= "done" then bucket.worldBosses[tostring(questId)] = nil end
    return
  end
  if prev and prev.status == "done" and status ~= "done" then return end
  bucket.worldBosses[tostring(questId)] = {
    zone = zone,
    questId = questId,
    name = name,
    status = status,
  }
end

-- Instance APIs only while the player is in a dungeon. Journal hidden /
-- optional steps are the source of truth in town; this is the in-dungeon backup.
local function instancePledgeMode()
  local difficulty = nil
  local hardMode = nil
  local zoneDiff = safe(function()
    if GetCurrentZoneDungeonDifficulty then return GetCurrentZoneDungeonDifficulty() end
  end, nil)
  if DUNGEON_DIFFICULTY_VETERAN and zoneDiff == DUNGEON_DIFFICULTY_VETERAN then
    difficulty = "veteran"
  elseif DUNGEON_DIFFICULTY_NORMAL and zoneDiff == DUNGEON_DIFFICULTY_NORMAL then
    difficulty = "normal"
  end

  -- Raid revive counters are a trial signal; only treat them as HM on Veteran.
  if difficulty == "veteran" then
    local starting = safe(function()
      if GetCurrentRaidStartingReviveCounters then return GetCurrentRaidStartingReviveCounters() end
    end, nil)
    if type(starting) == "number" and starting > 0 then hardMode = true end
  end

  if hardMode ~= true and difficulty == "veteran" then
    for _, tag in ipairs({ "boss1", "reticleover" }) do
      local d = safe(function()
        if GetUnitDifficulty then return GetUnitDifficulty(tag) end
      end, nil)
      if d ~= nil and MONSTER_DIFFICULTY_DEADLY ~= nil and d >= MONSTER_DIFFICULTY_DEADLY then
        hardMode = true
        break
      end
    end
  end

  if hardMode == nil and difficulty == "normal" then hardMode = false end
  if hardMode == true then difficulty = difficulty or "veteran" end
  return difficulty, hardMode
end

-- Never downgrade Veteran → Normal or HM → not-HM. A later town scan that
-- only sees "Return to …" must not erase the mode we stamped in the dungeon.
local function mergePledgeMode(prev, dungeon, status, difficulty, hardMode)
  local row = { status = status, dungeon = dungeon }
  if prev then
    if not dungeon or dungeon == "" then row.dungeon = prev.dungeon end
    row.difficulty = prev.difficulty
    row.hardMode = prev.hardMode
  end
  if difficulty == "veteran" then
    row.difficulty = "veteran"
  elseif difficulty == "normal" and row.difficulty ~= "veteran" then
    row.difficulty = "normal"
  end
  if hardMode == true then
    row.hardMode = true
    row.difficulty = "veteran"
  elseif hardMode == false and row.hardMode ~= true then
    row.hardMode = false
  end
  return row
end

local function zoneMatchesPledge(dungeon)
  if not dungeon or dungeon == "" then return false end
  local zone = cleanQuestName(safe(function()
    if GetUnitZone then return GetUnitZone("player") end
  end, ""))
  if zone == "" then
    zone = cleanQuestName(safe(function()
      if GetMapName then return GetMapName() end
    end, ""))
  end
  if zone == "" then return false end
  local a, b = normDungeon(zone), normDungeon(dungeon)
  if a == "" or b == "" then return false end
  if a == b or a:find(b, 1, true) or b:find(a, 1, true) then return true end
  -- "The Banished Cells" map vs "Banished Cells II" pledge.
  local function base(s)
    return (s:gsub("%s+iii$", ""):gsub("%s+ii$", ""):gsub("%s+iv$", ""):gsub("%s+i$", ""))
  end
  local ab, bb = base(a), base(b)
  return ab ~= "" and ab == bb
end

local function readPledgeMode(journalIndex, dungeon)
  local jDiff, jHM, ready = journalPledgeObjectives(journalIndex)
  local iDiff, iHM = nil, nil
  if zoneMatchesPledge(dungeon) then
    iDiff, iHM = instancePledgeMode()
  end
  local difficulty = jDiff or iDiff
  local hardMode = nil
  if jHM == true or iHM == true then
    hardMode = true
  elseif jHM == false or iHM == false then
    hardMode = false
  end
  if hardMode == true then difficulty = "veteran" end
  return difficulty, hardMode, ready
end

local function flagPledge(questName, status, journalIndex, questId)
  local giver, dungeon = matchPledge(questName, journalIndex, questId)
  if not giver then return end
  local bucket = ensureDailyBucket(currentCharId())
  if not bucket then return end
  local difficulty, hardMode, ready = readPledgeMode(journalIndex, dungeon)
  if (ready or pledgeStepReady(journalIndex)) and (status == "accepted" or status == nil) then
    status = "ready"
  end
  if status == "cleared" then
    local prev = bucket.pledges[giver]
    if prev and prev.status ~= "done" then bucket.pledges[giver] = nil end
    return
  end
  local prev = bucket.pledges[giver]
  if prev and prev.status == "ready" and status == "accepted" then status = "ready" end
  local row = mergePledgeMode(prev, dungeon, status, difficulty, hardMode)
  if status == "done" or not prev or prev.status ~= "done" then
    bucket.pledges[giver] = row
  elseif prev then
    -- Keep a later hard-mode stamp even after the quest already left as done.
    if row.hardMode == true or (row.difficulty and not prev.difficulty) then
      prev.dungeon = row.dungeon or prev.dungeon
      prev.difficulty = row.difficulty or prev.difficulty
      if row.hardMode == true then prev.hardMode = true end
      bucket.pledges[giver] = prev
    end
  end
end

-- Tiny flag writes only. Safe in combat so a turn-in mid-fight is not lost.
local function onQuestComplete(_, questName, _level, _prevXp, _xp, _cp, questType)
  safe(function()
    local name = cleanQuestName(questName)
    if name == "" then return end
    local isWrit = (QUEST_TYPE_CRAFTING ~= nil and questType == QUEST_TYPE_CRAFTING) or matchWrit(name)
    local isPledge = (QUEST_TYPE_UNDAUNTED_PLEDGE ~= nil and questType == QUEST_TYPE_UNDAUNTED_PLEDGE)
      or name:lower():find("pledge", 1, true)
    if isWrit then flagWrit(name, "done") end
    if isPledge then flagPledge(name, "done") end
    flagWorldBoss(name, "done")
  end)
end

-- WPamA: REMOVED + isCompleted = Done; REMOVED without complete = wipe ACT.
local function onQuestRemoved(_, isCompleted, journalIndex, questName, _zone, _poi, questId)
  safe(function()
    local name = cleanQuestName(questName)
    if name == "" and journalIndex then
      name = cleanQuestName(safe(function() return GetJournalQuestName(journalIndex) end, ""))
    end
    questId = journalQuestId(journalIndex, questId)
    if isCompleted then
      flagWrit(name, "done", journalIndex, questId)
      if name ~= "" then flagPledge(name, "done", journalIndex, questId) end
      flagWorldBoss(name, "done", journalIndex, questId)
    else
      flagWrit(name, "cleared", journalIndex, questId)
      if name ~= "" then flagPledge(name, "cleared", journalIndex, questId) end
      flagWorldBoss(name, "cleared", journalIndex, questId)
    end
  end)
end

local function onQuestAdded(_, journalIndex, questName, _objective, questId)
  safe(function()
    local name = cleanQuestName(questName)
    questId = journalQuestId(journalIndex, questId)
    flagWrit(name, "accepted", journalIndex, questId)
    if name ~= "" then flagPledge(name, "accepted", journalIndex, questId) end
    flagWorldBoss(name, "accepted", journalIndex, questId)
  end)
end

-- Stamp mode on every pledge condition change — not only when the quest is
-- "complete" (that stays false until the Undaunted turn-in).
local function onQuestCondition(_, journalIndex, questName)
  safe(function()
    if not journalIndex then return end
    local name = cleanQuestName(questName)
    if name == "" then
      name = cleanQuestName(safe(function() return GetJournalQuestName(journalIndex) end, ""))
    end
    if name == "" then return end
    local questId = journalQuestId(journalIndex)
    local qtype = safe(function() return GetJournalQuestType(journalIndex) end, nil)
    local isPledge = (QUEST_TYPE_UNDAUNTED_PLEDGE ~= nil and qtype == QUEST_TYPE_UNDAUNTED_PLEDGE)
      or (questId and PLEDGE_BY_ID[questId])
      or name:lower():find("pledge", 1, true)
    if not isPledge then return end
    local _, _, ready = journalPledgeObjectives(journalIndex)
    if pledgeStepReady(journalIndex) then ready = true end
    flagPledge(name, ready and "ready" or "accepted", journalIndex, questId)
  end)
end

local function onQuestAdvanced(_, journalIndex, questName)
  onQuestCondition(_, journalIndex, questName)
end

local function lfgRemaining()
  if not GetLFGCooldownTimeRemainingSeconds then return 0 end
  local types = {
    LFG_COOLDOWN_DUNGEON_REWARD_GRANTED,
    LFG_COOLDOWN_ACTIVITY_STARTED,
  }
  for _, t in ipairs(types) do
    if t ~= nil then
      local n = safe(function() return GetLFGCooldownTimeRemainingSeconds(t) end, 0)
      if type(n) == "number" and n > 0 then return math.floor(n) end
    end
  end
  return 0
end

local function randomStatus(activityType)
  if not activityType or not IsActivityEligibleForDailyReward then
    return { status = "unknown" }
  end
  local eligible = safe(function() return IsActivityEligibleForDailyReward(activityType) end, nil)
  if eligible == nil then return { status = "unknown" } end
  if eligible then return { status = "available" } end
  local remain = lfgRemaining()
  if remain > 0 then
    return { status = "cooldown", remainingSeconds = remain }
  end
  return { status = "done" }
end

local function gatherDailies(charId)
  local now = GetTimeStamp()
  local bucket = ensureDailyBucket(charId)
  local writStatus = {}
  local pledgeStatus = {}
  local pledgesInJournal = {}
  local worldBosses = {}
  local bossesInJournal = {}
  if bucket then
    for craft, status in pairs(bucket.writs or {}) do
      if status == "done" then writStatus[craft] = status end
    end
    -- WPamA FindUpdateQuests: wipe ACT unless Completed today. Rebuild from journal.
    for giver, info in pairs(bucket.pledges or {}) do
      if type(info) == "table" and info.status == "done" then
        pledgeStatus[giver] = info
      end
    end
    for key, info in pairs(bucket.worldBosses or {}) do
      if type(info) == "table" and info.status == "done" then
        worldBosses[key] = info
      end
    end
  end

  safe(function()
    local n = GetNumJournalQuests and GetNumJournalQuests() or 0
    for i = 1, n do
      local name = cleanQuestName(safe(function() return GetJournalQuestName(i) end, ""))
      local qtype = safe(function() return GetJournalQuestType(i) end, nil)
      local questId = journalQuestId(i)
      local repeatType = safe(function()
        return GetJournalQuestRepeatType and GetJournalQuestRepeatType(i)
      end, nil)
      local complete = safe(function()
        return GetJournalQuestIsComplete and GetJournalQuestIsComplete(i)
      end, false)
      local status = (complete or pledgeStepReady(i)) and "ready" or "accepted"
      local craft = journalWritCraft(i)
      local def = matchWrit(name, questId)
      local daily = (QUEST_REPEAT_DAILY == nil) or (repeatType == QUEST_REPEAT_DAILY) or (repeatType == nil)
      if daily and (craft or def or (QUEST_TYPE_CRAFTING ~= nil and qtype == QUEST_TYPE_CRAFTING)) then
        local key = craft or (def and def.craft)
        if key and writStatus[key] ~= "done" then
          writStatus[key] = status
        end
      end
      local isPledge = (questId and PLEDGE_BY_ID[questId])
        or (QUEST_TYPE_UNDAUNTED_PLEDGE ~= nil and qtype == QUEST_TYPE_UNDAUNTED_PLEDGE)
        or (name ~= "" and name:lower():find("pledge", 1, true))
      if isPledge then
        local giver, dungeon = matchPledge(name, i, questId)
        if giver then
          local difficulty, hardMode, ready = readPledgeMode(i, dungeon)
          if ready or pledgeStepReady(i) then status = "ready" end
          pledgesInJournal[giver] = true
          local prev = pledgeStatus[giver]
          if not prev or prev.status ~= "done" then
            pledgeStatus[giver] = mergePledgeMode(prev, dungeon, status, difficulty, hardMode)
          else
            pledgeStatus[giver] = mergePledgeMode(prev, prev.dungeon or dungeon, prev.status, difficulty, hardMode)
          end
          if bucket then bucket.pledges[giver] = pledgeStatus[giver] end
        end
      end
      if questId and WORLD_BOSS_BY_ID[questId] then
        local zone = WORLD_BOSS_BY_ID[questId]
        local key = tostring(questId)
        bossesInJournal[key] = true
        if not worldBosses[key] or worldBosses[key].status ~= "done" then
          worldBosses[key] = {
            zone = zone,
            questId = questId,
            name = name ~= "" and name or questNameFromId(questId),
            status = status,
          }
          if bucket then
            bucket.worldBosses = bucket.worldBosses or {}
            bucket.worldBosses[key] = worldBosses[key]
          end
        end
      end
    end
  end)

  if bucket then
    for giver, info in pairs(bucket.pledges or {}) do
      if type(info) == "table" and info.status ~= "done" and not pledgesInJournal[giver] then
        bucket.pledges[giver] = nil
      end
    end
    for key, info in pairs(bucket.worldBosses or {}) do
      if type(info) == "table" and info.status ~= "done" and not bossesInJournal[key] then
        bucket.worldBosses[key] = nil
      end
    end
  end

  -- Not in the journal and no turn-in flag ≠ available. The game does not
  -- expose "this daily was already completed today" after the quest leaves
  -- the journal — inventing available is how the board filled with dashes.
  local writs = {}
  for _, def in ipairs(WRIT_DEFS) do
    writs[#writs + 1] = {
      craft = def.craft,
      name = def.name,
      status = writStatus[def.craft] or "unknown",
    }
  end

  local pledges = {}
  for _, giver in ipairs(PLEDGE_ORDER) do
    local info = pledgeStatus[giver]
    local inJournal = pledgesInJournal[giver] == true
    local status = (info and info.status) or "unknown"
    if status == "accepted" and not inJournal then status = "unknown" end
    pledges[#pledges + 1] = {
      giver = giver,
      giverName = PLEDGE_GIVER_NAMES[giver],
      dungeon = info and info.dungeon or nil,
      status = status,
      difficulty = info and info.difficulty or nil,
      hardMode = info and info.hardMode,
      inJournal = inJournal,
    }
  end

  local worldBossList = {}
  for _, info in pairs(worldBosses) do
    worldBossList[#worldBossList + 1] = {
      zone = info.zone,
      questId = info.questId,
      name = info.name or "",
      status = info.status or "unknown",
    }
  end

  return {
    dayKey = esoDayKey(now),
    resetAt = nextResetAt(now),
    capturedAt = now,
    randomNormal = randomStatus(LFG_ACTIVITY_DUNGEON),
    randomVeteran = randomStatus(LFG_ACTIVITY_MASTER_DUNGEON),
    writs = writs,
    pledges = pledges,
    worldBosses = worldBossList,
  }
end

----------------------------------------------------------------------
-- Houses: unlocked house collectibles (ownership only — not house banks)
----------------------------------------------------------------------

local function houseLocation(collectibleId, houseId)
  local loc = safe(function()
    if houseId and houseId > 0 and GetHouseFoundInZoneId and GetZoneNameById then
      local zoneId = GetHouseFoundInZoneId(houseId)
      if zoneId and zoneId > 0 then
        local name = zo_strformat("<<1>>", GetZoneNameById(zoneId))
        if name and name ~= "" then return name end
      end
    end
    return nil
  end, nil)
  if loc then return loc end
  return safe(function()
    if GetCollectibleHint then
      local hint = GetCollectibleHint(collectibleId)
      if hint and hint ~= "" then
        local cleaned = zo_strformat("<<1>>", hint)
        if cleaned and #cleaned < 80 then return cleaned end
      end
    end
    return nil
  end, nil)
end

local function gatherHouses()
  local out = {}
  safe(function()
    if not COLLECTIBLE_CATEGORY_TYPE_HOUSE then return end
    if not GetTotalCollectiblesByCategoryType or not GetCollectibleIdFromType then return end
    local n = GetTotalCollectiblesByCategoryType(COLLECTIBLE_CATEGORY_TYPE_HOUSE)
    if type(n) ~= "number" or n < 1 then return end
    local primaryHouseId = safe(function()
      return GetHousingPrimaryHouse and GetHousingPrimaryHouse()
    end, nil)
    for i = 1, n do
      local id = safe(function() return GetCollectibleIdFromType(COLLECTIBLE_CATEGORY_TYPE_HOUSE, i) end, nil)
      if id and id > 0 then
        local unlocked = safe(function() return IsCollectibleUnlocked(id) end, false)
        if unlocked then
          local houseId = safe(function()
            return GetCollectibleReferenceId and GetCollectibleReferenceId(id)
          end, nil)
          out[#out + 1] = {
            collectibleId = id,
            houseId = houseId,
            name = safe(function() return zo_strformat("<<1>>", GetCollectibleName(id)) end, "House"),
            location = houseLocation(id, houseId),
            icon = safe(function() return normIcon(GetCollectibleIcon(id)) end, nil),
            primary = primaryHouseId ~= nil and houseId ~= nil and houseId == primaryHouseId,
          }
        end
      end
    end
  end)
  return out
end

----------------------------------------------------------------------
-- Character knowledge: 324-trait research, lore motifs, recipes / plans
-- Scribing is already gathered elsewhere — do not duplicate it here.
----------------------------------------------------------------------

local RESEARCH_CRAFTS = {}
do
  local pairs_ = {
    { CRAFTING_TYPE_BLACKSMITHING, "blacksmithing" },
    { CRAFTING_TYPE_CLOTHIER, "clothing" },
    { CRAFTING_TYPE_WOODWORKING, "woodworking" },
    { CRAFTING_TYPE_JEWELRYCRAFTING, "jewelry" },
  }
  for _, pair in ipairs(pairs_) do
    if pair[1] ~= nil then RESEARCH_CRAFTS[#RESEARCH_CRAFTS + 1] = { type = pair[1], key = pair[2] } end
  end
end

local function craftDisplayName(craftingType, fallback)
  local name = safe(function()
    if GetString then
      local n = GetString("SI_TRADESKILLTYPE", craftingType)
      if n and n ~= "" then return zo_strformat("<<1>>", n) end
    end
    return nil
  end, nil)
  return name or fallback
end

local function traitDisplayName(traitType)
  return safe(function()
    if not traitType or traitType == 0 then return nil end
    if ITEM_TRAIT_TYPE_NONE and traitType == ITEM_TRAIT_TYPE_NONE then return nil end
    local n
    if GetTraitName then n = GetTraitName(traitType) end
    if (not n or n == "") and GetString then n = GetString("SI_ITEMTRAITTYPE", traitType) end
    if n and n ~= "" then return zo_strformat("<<1>>", n) end
    return nil
  end, nil)
end

-- Research timers can be seconds or milliseconds depending on the API build.
local function normalizeSeconds(value)
  if type(value) ~= "number" or value <= 0 then return nil end
  if value > 365 * 24 * 3600 * 4 then
    value = math.floor(value / 1000)
  else
    value = math.floor(value)
  end
  if value <= 0 then return nil end
  return value
end

local function gatherResearch()
  local crafts = {}
  if not GetNumSmithingResearchLines or not GetSmithingResearchLineInfo then
    return { crafts = crafts }
  end
  for _, spec in ipairs(RESEARCH_CRAFTS) do
    local packedLines = { pcall(GetNumSmithingResearchLines, spec.type) }
    local nLines = packedLines[1] and packedLines[2] or 0
    if type(nLines) == "number" and nLines > 0 then
      local maxSlots = 0
      if GetMaxSimultaneousSmithingResearch then
        local packedSlots = { pcall(GetMaxSimultaneousSmithingResearch, spec.type) }
        if packedSlots[1] and type(packedSlots[2]) == "number" then maxSlots = packedSlots[2] end
      end
      local lines = {}
      for lineIndex = 1, nLines do
        local packed = { pcall(GetSmithingResearchLineInfo, spec.type, lineIndex) }
        if packed[1] then
          local lineName = packed[2] and zo_strformat("<<1>>", packed[2]) or nil
          local numTraits = packed[4]
          if lineName and lineName ~= "" then
            if type(numTraits) ~= "number" or numTraits < 1 then numTraits = 9 end
            local traits = {}
            for traitIndex = 1, numTraits do
              local tPacked = { pcall(GetSmithingResearchLineTraitInfo, spec.type, lineIndex, traitIndex) }
              if tPacked[1] then
                local tName = traitDisplayName(tPacked[2])
                if tName then
                  local remaining
                  if GetSmithingResearchLineTraitTimes then
                    local timePacked = { pcall(GetSmithingResearchLineTraitTimes, spec.type, lineIndex, traitIndex) }
                    if timePacked[1] then remaining = normalizeSeconds(timePacked[2]) end
                  end
                  traits[#traits + 1] = {
                    name = tName,
                    known = tPacked[4] == true,
                    researching = remaining ~= nil,
                    remainingSeconds = remaining,
                  }
                end
              end
            end
            if #traits > 0 then
              lines[#lines + 1] = { name = lineName, traits = traits }
            end
          end
        end
      end
      if #lines > 0 then
        crafts[#crafts + 1] = {
          craft = spec.key,
          name = craftDisplayName(spec.type, spec.key),
          maxSlots = maxSlots,
          lines = lines,
        }
      end
    end
  end
  return { crafts = crafts }
end

local function isMotifLoreCategory(name)
  if not name or name == "" then return false end
  local n = name:lower()
  return n:find("crafting motif", 1, true) ~= nil or n:find("craft motif", 1, true) ~= nil
end

-- Lore Library → Crafting Motifs. Per character. Not outfit styles.
local function gatherMotifs()
  local out = {}
  if not GetNumLoreCategories or not GetLoreCategoryInfo or not GetLoreCollectionInfo or not GetLoreBookInfo then
    return out
  end
  local nPacked = { pcall(GetNumLoreCategories) }
  local nCat = nPacked[1] and nPacked[2] or 0
  if type(nCat) ~= "number" then return out end
  for cat = 1, nCat do
    local catPacked = { pcall(GetLoreCategoryInfo, cat) }
    if catPacked[1] then
      local catName = catPacked[2] and zo_strformat("<<1>>", catPacked[2]) or nil
      local numCollections = catPacked[3]
      if isMotifLoreCategory(catName) and type(numCollections) == "number" then
        for col = 1, numCollections do
          local colPacked = { pcall(GetLoreCollectionInfo, cat, col) }
          if colPacked[1] then
            local name = colPacked[2] and zo_strformat("<<1>>", colPacked[2]) or nil
            local totalBooks = colPacked[5]
            if name and name ~= "" and type(totalBooks) == "number" and totalBooks > 0 then
              local chapters, knownCount = {}, 0
              for book = 1, totalBooks do
                local bookPacked = { pcall(GetLoreBookInfo, cat, col, book) }
                if bookPacked[1] then
                  local title = bookPacked[2] and zo_strformat("<<1>>", bookPacked[2]) or nil
                  if title and title ~= "" then
                    local known = bookPacked[4] == true
                    if known then knownCount = knownCount + 1 end
                    local bookId = bookPacked[5]
                    chapters[#chapters + 1] = {
                      name = title,
                      known = known,
                      bookId = (type(bookId) == "number" and bookId > 0) and bookId or nil,
                    }
                  end
                end
              end
              if #chapters > 0 then
                out[#out + 1] = {
                  name = name,
                  known = knownCount,
                  total = #chapters,
                  chapters = chapters,
                }
              end
            end
          end
        end
      end
    end
  end
  return out
end

local function recipeKind(specialType)
  if PROVISIONER_SPECIAL_INGREDIENT_TYPE_FURNISHING
    and specialType == PROVISIONER_SPECIAL_INGREDIENT_TYPE_FURNISHING then
    return "furnishing"
  end
  return "provisioning"
end

-- The character's level in each craft's level passive (Metalworking,
-- Engraver, …) and Recipe Quality, as the crafting station checks them
-- (provisioner.lua: GetNonCombatBonus(GetNonCombatBonusLevelTypeForTradeskillType)).
local CRAFT_LEVEL_KEYS = {
  { "CRAFTING_TYPE_BLACKSMITHING", "blacksmithing" },
  { "CRAFTING_TYPE_CLOTHIER", "clothing" },
  { "CRAFTING_TYPE_WOODWORKING", "woodworking" },
  { "CRAFTING_TYPE_JEWELRYCRAFTING", "jewelry" },
  { "CRAFTING_TYPE_ENCHANTING", "enchanting" },
  { "CRAFTING_TYPE_ALCHEMY", "alchemy" },
  { "CRAFTING_TYPE_PROVISIONING", "provisioning" },
}
local function gatherCraftLevels()
  local out = {}
  if not GetNonCombatBonus or not GetNonCombatBonusLevelTypeForTradeskillType then return out end
  for _, c in ipairs(CRAFT_LEVEL_KEYS) do
    local tradeskill = _G[c[1]]
    if type(tradeskill) == "number" then
      local level = safe(function() return GetNonCombatBonus(GetNonCombatBonusLevelTypeForTradeskillType(tradeskill)) end, nil)
      if type(level) == "number" then out[c[2]] = level end
    end
  end
  if NON_COMBAT_BONUS_PROVISIONING_RARITY_LEVEL then
    local q = safe(function() return GetNonCombatBonus(NON_COMBAT_BONUS_PROVISIONING_RARITY_LEVEL) end, nil)
    if type(q) == "number" then out.recipeQuality = q end
  end
  return out
end

local function gatherRecipeLists()
  local out = {}
  if not GetNumRecipeLists or not GetRecipeListInfo or not GetRecipeInfo then return out end
  local nPacked = { pcall(GetNumRecipeLists) }
  local n = nPacked[1] and nPacked[2] or 0
  if type(n) ~= "number" or n < 1 then return out end
  for listIndex = 1, n do
    local listPacked = { pcall(GetRecipeListInfo, listIndex) }
    if listPacked[1] then
      local listName = listPacked[2] and zo_strformat("<<1>>", listPacked[2]) or nil
      local numRecipes = listPacked[3]
      if listName and listName ~= "" and type(numRecipes) == "number" and numRecipes > 0 then
        local recipes, knownCount, kind = {}, 0, "provisioning"
        for recipeIndex = 1, numRecipes do
          local rPacked = { pcall(GetRecipeInfo, listIndex, recipeIndex) }
          if rPacked[1] then
            local recipeName = rPacked[3] and zo_strformat("<<1>>", rPacked[3]) or nil
            if recipeName and recipeName ~= "" then
              if recipeKind(rPacked[7]) == "furnishing" then kind = "furnishing" end
              local known = rPacked[2] == true
              if known then knownCount = knownCount + 1 end
              local quality = rPacked[6]
              local resultItemId = rPacked[9]
              -- The game names a recipe's ingredients only to a character who
              -- knows it, so each character's save fills in the catalog's.
              local ingredients = nil
              if known and GetRecipeIngredientItemInfo then
                ingredients = {}
                for i = 1, (tonumber(rPacked[4]) or 0) do
                  safe(function()
                    local iName, _, quantity, _, iQuality = GetRecipeIngredientItemInfo(listIndex, recipeIndex, i)
                    if not iName or iName == "" or not quantity or quantity == 0 then return end
                    local iLink = GetRecipeIngredientItemLink and GetRecipeIngredientItemLink(listIndex, recipeIndex, i, LINK_STYLE_DEFAULT) or nil
                    ingredients[#ingredients + 1] = {
                      itemId = iLink and iLink ~= "" and GetItemLinkItemId(iLink) or nil,
                      name = zo_strformat("<<1>>", iName),
                      quantity = quantity,
                      quality = iQuality,
                    }
                  end)
                end
                if #ingredients == 0 then ingredients = nil end
              end
              recipes[#recipes + 1] = {
                name = recipeName,
                known = known,
                quality = (type(quality) == "number" and quality >= 0) and quality or nil,
                -- Links this recipe to the catalog's full entry by the game's id.
                resultItemId = (type(resultItemId) == "number" and resultItemId > 0) and resultItemId or nil,
                ingredients = ingredients,
              }
            end
          end
        end
        if #recipes > 0 then
          out[#out + 1] = {
            name = listName,
            kind = kind,
            known = knownCount,
            total = #recipes,
            recipes = recipes,
          }
        end
      end
    end
  end
  return out
end

----------------------------------------------------------------------
-- Account-wide Collections → Outfit Styles (cosmetics, not motifs)
--
-- Live ESO (U50 / API 101046) no longer feeds this tree through
-- GetCollectibleCategoryInfo. The game walks:
--   GetNumCollectibleCategories
--   GetCollectibleCategorySpecialization
--   GetNumSubcategoriesInCollectibleCategory
--   GetNumCollectiblesInCollectibleCategory
--   GetCollectibleId(categoryIndex, subcategoryIndex, collectibleIndex)
-- Same path ZO_COLLECTIBLE_DATA_MANAGER uses. If that walk finds nothing,
-- fall back to GetTotalCollectiblesByCategoryType(OUTFIT_STYLE) — the
-- same type walk that already works for houses.
----------------------------------------------------------------------

local function collectibleCategoryName(categoryIndex, subIndex)
  if GetCollectibleCategoryId and GetCollectibleCategoryNameByCategoryId then
    local id = safe(function() return GetCollectibleCategoryId(categoryIndex, subIndex) end, nil)
    if id and id > 0 then
      local name = safe(function()
        return zo_strformat("<<1>>", GetCollectibleCategoryNameByCategoryId(id))
      end, nil)
      if name and name ~= "" then return name end
    end
  end
  -- Pre-U35 leftover, if a client still has it.
  local packed
  if subIndex and subIndex > 0 and GetCollectibleSubCategoryInfo then
    packed = { pcall(GetCollectibleSubCategoryInfo, categoryIndex, subIndex) }
  elseif GetCollectibleCategoryInfo then
    packed = { pcall(GetCollectibleCategoryInfo, categoryIndex) }
  end
  if packed and packed[1] and packed[2] and packed[2] ~= "" then
    return zo_strformat("<<1>>", packed[2])
  end
  return nil
end

local function numOutfitSubcategories(categoryIndex)
  if GetNumSubcategoriesInCollectibleCategory then
    local n = safe(function() return GetNumSubcategoriesInCollectibleCategory(categoryIndex) end, 0)
    if type(n) == "number" then return n end
  end
  return 0
end

local function numOutfitCollectibles(categoryIndex, subIndex)
  if GetNumCollectiblesInCollectibleCategory then
    local n = safe(function() return GetNumCollectiblesInCollectibleCategory(categoryIndex, subIndex) end, 0)
    if type(n) == "number" then return n end
  end
  return 0
end

local function collectibleReferenceId(id)
  if not GetCollectibleReferenceId then return nil end
  local ref = safe(function() return GetCollectibleReferenceId(id) end, nil)
  if type(ref) == "number" and ref > 0 then return ref end
  return nil
end

-- Readers added after the file reached Lua's limit of 200 locals live here.
local Readers = {}

-- Where every item this character can reach is, by unique id: worn, in the
-- bag, or in the bank (the player's own; never a guild or house bank). An id
-- found nowhere is on another character or no longer exists. Read at logout
-- for the Wizard's Wardrobe setups, so a raid can be called ready or not.
-- Returns nil when the ids cannot be read, so no piece is called missing by
-- mistake.
function Readers.gearPlaces()
  if type(GetItemUniqueId) ~= "function" or type(Id64ToString) ~= "function" or type(GetBagSize) ~= "function" then return nil end
  local at = {}
  local read = 0
  local function scan(bag, place)
    if bag == nil then return end
    local size = safe(function() return GetBagSize(bag) end, 0) or 0
    for slot = 0, size do
      local id = safe(function() return Id64ToString(GetItemUniqueId(bag, slot)) end, nil)
      if type(id) == "string" and id ~= "" and id ~= "0" then
        read = read + 1
        if not at[id] then at[id] = place end
      end
    end
  end
  scan(BAG_WORN, "worn")
  scan(BAG_BACKPACK, "bag")
  scan(BAG_BANK, "bank")
  scan(BAG_SUBSCRIBER_BANK, "bank")
  if read == 0 then return nil end
  return at
end

-- The item style an outfit style belongs to, only when the game names one.
-- (Before 0.9.55 this fell back to the outfit style's own id, which is not
-- an item style and filed styles under the wrong names.)
local function outfitStyleItemStyleId(id)
  local ref = collectibleReferenceId(id)
  if ref and GetOutfitStyleItemStyleId then
    local styleId = safe(function() return GetOutfitStyleItemStyleId(ref) end, nil)
    if type(styleId) == "number" and styleId > 0 then return styleId end
  end
  return nil
end

-- The heading the game's outfit window files a style under: its visual
-- armor type (Light, Medium, Heavy, Undaunted, Clothing, Signature) or its
-- weapon model type (Axe, Hammer, Sword, Dagger, Bow, Staff, Shield, Rune),
-- in the game's own words, with the type's number for the game's order
-- (outfitstylespanel_keyboard.lua walks both enumerations in order). A
-- style of no type has no word; the game shows it under every type.
function Readers.outfitGearType(id)
  local ref = collectibleReferenceId(id)
  if not ref then return nil, nil end
  local prefix, value
  if IsOutfitStyleArmor and GetOutfitStyleVisualArmorType and safe(function() return IsOutfitStyleArmor(ref) end, false) then
    prefix, value = "SI_VISUALARMORTYPE", safe(function() return GetOutfitStyleVisualArmorType(ref) end, nil)
  elseif IsOutfitStyleWeapon and GetOutfitStyleWeaponModelType and safe(function() return IsOutfitStyleWeapon(ref) end, false) then
    prefix, value = "SI_WEAPONMODELTYPE", safe(function() return GetOutfitStyleWeaponModelType(ref) end, nil)
  end
  if type(value) ~= "number" then return nil, nil end
  local word = safe(function() return GetString(prefix, value) end, nil)
  if type(word) ~= "string" or word == "" then return nil, value end
  return zo_strformat("<<1>>", word), value
end

local function itemStyleDisplayName(styleId)
  if not styleId or not GetItemStyleName then return nil end
  local packed = { pcall(GetItemStyleName, styleId) }
  if packed[1] and packed[2] and packed[2] ~= "" then return zo_strformat("<<1>>", packed[2]) end
  return nil
end

-- The weight the outfit station files a style under. Guarded per constant:
-- a client without one of these simply leaves the field out, and the app
-- reads the weight from the piece name instead.
local function outfitStyleWeight(id)
  local ref = collectibleReferenceId(id)
  if not ref or not GetOutfitStyleVisualArmorType then return nil end
  local t = safe(function() return GetOutfitStyleVisualArmorType(ref) end, nil)
  if t == nil then return nil end
  if VISUAL_ARMORTYPE_LIGHT and t == VISUAL_ARMORTYPE_LIGHT then return "light" end
  if VISUAL_ARMORTYPE_MEDIUM and t == VISUAL_ARMORTYPE_MEDIUM then return "medium" end
  if VISUAL_ARMORTYPE_HEAVY and t == VISUAL_ARMORTYPE_HEAVY then return "heavy" end
  if VISUAL_ARMORTYPE_SIGNATURE and t == VISUAL_ARMORTYPE_SIGNATURE then return "special" end
  return nil
end

local OUTFIT_SLOT_WORD = {}
local function addOutfitSlot(const, word)
  if const ~= nil then OUTFIT_SLOT_WORD[const] = word end
end
addOutfitSlot(OUTFIT_SLOT_HEAD, "head")
addOutfitSlot(OUTFIT_SLOT_SHOULDERS, "shoulders")
addOutfitSlot(OUTFIT_SLOT_CHEST, "chest")
addOutfitSlot(OUTFIT_SLOT_HANDS, "hands")
addOutfitSlot(OUTFIT_SLOT_WAIST, "waist")
addOutfitSlot(OUTFIT_SLOT_LEGS, "legs")
addOutfitSlot(OUTFIT_SLOT_FEET, "feet")
addOutfitSlot(OUTFIT_SLOT_WEAPON_MAIN_HAND, "weapon")
addOutfitSlot(OUTFIT_SLOT_WEAPON_OFF_HAND, "weapon")
addOutfitSlot(OUTFIT_SLOT_WEAPON_TWO_HANDED, "weapon")
addOutfitSlot(OUTFIT_SLOT_WEAPON_BOW, "weapon-bow")
addOutfitSlot(OUTFIT_SLOT_WEAPON_STAFF, "weapon")
addOutfitSlot(OUTFIT_SLOT_SHIELD, "weapon-shield")

local function outfitStyleSlot(id)
  if not GetEligibleOutfitSlotsForCollectible then return nil end
  local packed = { pcall(GetEligibleOutfitSlotsForCollectible, id) }
  if not packed[1] then return nil end
  for i = 2, #packed do
    local word = OUTFIT_SLOT_WORD[packed[i]]
    if word then return word end
  end
  return nil
end

local function readOutfitCollectible(id)
  if not id or id == 0 then return nil end
  local namePacked = { pcall(GetCollectibleName, id) }
  if not namePacked[1] or not namePacked[2] or namePacked[2] == "" then return nil end
  local gearType, gearTypeOrder = Readers.outfitGearType(id)
  local itemStyleId = outfitStyleItemStyleId(id)
  return {
    collectibleId = id,
    name = zo_strformat("<<1>>", namePacked[2]),
    icon = safe(function() return normIcon(GetCollectibleIcon(id)) end, nil),
    unlocked = safe(function() return IsCollectibleUnlocked(id) == true end, false),
    itemStyleId = itemStyleId,
    itemStyle = itemStyleDisplayName(itemStyleId),
    weight = outfitStyleWeight(id),
    slot = outfitStyleSlot(id),
    gearType = gearType,
    gearTypeOrder = gearTypeOrder,
    sortOrder = GetCollectibleSortOrder and safe(function() return GetCollectibleSortOrder(id) end, nil) or nil,
  }
end

local function groupOutfitStyles(styles)
  local groups, order, seen = {}, {}, {}
  for _, style in ipairs(styles) do
    local gName = itemStyleDisplayName(style.itemStyleId) or "Other"
    if not seen[gName] then
      seen[gName] = { name = gName, styles = {} }
      order[#order + 1] = gName
    end
    seen[gName].styles[#seen[gName].styles + 1] = style
  end
  for _, name in ipairs(order) do
    groups[#groups + 1] = seen[name]
  end
  return groups
end

local function collectOutfitCollectibles(categoryIndex, subIndex)
  local styles = {}
  if not GetCollectibleId then return styles end
  local numCol = numOutfitCollectibles(categoryIndex, subIndex)
  if numCol < 1 then return styles end
  for i = 1, numCol do
    local id = safe(function() return GetCollectibleId(categoryIndex, subIndex, i) end, nil)
    local style = readOutfitCollectible(id)
    if style then styles[#styles + 1] = style end
  end
  return styles
end

local function categoryIsOutfitStyles(categoryIndex)
  if GetCollectibleCategorySpecialization and COLLECTIBLE_CATEGORY_SPECIALIZATION_OUTFIT_STYLES then
    local spec = safe(function() return GetCollectibleCategorySpecialization(categoryIndex) end, nil)
    if spec == COLLECTIBLE_CATEGORY_SPECIALIZATION_OUTFIT_STYLES then return true end
  end
  local name = collectibleCategoryName(categoryIndex, nil) or ""
  local lower = name:lower()
  return lower == "outfit styles" or lower:find("outfit style", 1, true) ~= nil
end

local function outfitTypeBucket(id)
  local ref = collectibleReferenceId(id)
  if ref and IsOutfitStyleArmor and safe(function() return IsOutfitStyleArmor(ref) end, false) then
    return "Armor Styles"
  end
  if ref and IsOutfitStyleWeapon and safe(function() return IsOutfitStyleWeapon(ref) end, false) then
    return "Weapon Styles"
  end
  return "Outfit Styles"
end

local function gatherOutfitStylesByType()
  local buckets, order = {}, {}
  if not COLLECTIBLE_CATEGORY_TYPE_OUTFIT_STYLE then return {} end
  if not GetTotalCollectiblesByCategoryType or not GetCollectibleIdFromType then return {} end
  local n = safe(function() return GetTotalCollectiblesByCategoryType(COLLECTIBLE_CATEGORY_TYPE_OUTFIT_STYLE) end, 0)
  if type(n) ~= "number" or n < 1 then return {} end
  for i = 1, n do
    local id = safe(function() return GetCollectibleIdFromType(COLLECTIBLE_CATEGORY_TYPE_OUTFIT_STYLE, i) end, nil)
    local style = readOutfitCollectible(id)
    if style then
      local bucket = outfitTypeBucket(id)
      if not buckets[bucket] then
        buckets[bucket] = {}
        order[#order + 1] = bucket
      end
      buckets[bucket][#buckets[bucket] + 1] = style
    end
  end
  local categories = {}
  for _, name in ipairs(order) do
    categories[#categories + 1] = { name = name, groups = groupOutfitStyles(buckets[name]) }
  end
  return categories
end

local function gatherOutfitStyles()
  local categories = {}
  if GetNumCollectibleCategories and GetCollectibleId then
    local n = safe(function() return GetNumCollectibleCategories() end, 0)
    if type(n) == "number" then
      for cat = 1, n do
        if categoryIsOutfitStyles(cat) then
          local numSub = numOutfitSubcategories(cat)
          if numSub > 0 then
            for sub = 1, numSub do
              local styles = collectOutfitCollectibles(cat, sub)
              if #styles > 0 then
                categories[#categories + 1] = {
                  name = collectibleCategoryName(cat, sub) or "Outfit Styles",
                  -- "Armor Styles" or "Weapon Styles", the heading it sits under.
                  parent = collectibleCategoryName(cat, nil),
                  groups = groupOutfitStyles(styles),
                }
              end
            end
          end
          local topStyles = collectOutfitCollectibles(cat, nil)
          if #topStyles > 0 then
            categories[#categories + 1] = {
              name = collectibleCategoryName(cat, nil) or "Outfit Styles",
              groups = groupOutfitStyles(topStyles),
            }
          end
        end
      end
    end
  end
  if #categories == 0 then
    categories = gatherOutfitStylesByType()
  end
  return categories
end

-- Buffs on the character at the moment of the save: Mundus blessings, food
-- and drink, and other lasting effects. Short combat effects (under a minute)
-- are left out. Timers are kept as an end time, so the app counts down from
-- the save. Read only at logout or reload, like everything else here.
local MIN_BUFF_SECONDS = 60

local function gatherBuffs()
  local out = {}
  if not GetNumBuffs or not GetUnitBuffInfo then return out end
  local n = safe(function() return GetNumBuffs("player") end, 0) or 0
  local nowGame = safe(function() return GetFrameTimeSeconds() end, nil)
  local nowUnix = GetTimeStamp()
  for i = 1, n do
    local name, startedAt, endsAt, buffSlot, stacks, icon, _, _, _, _, abilityId = safe(function()
      return GetUnitBuffInfo("player", i)
    end, nil)
    if type(name) == "string" and name ~= "" then
      name = zo_strformat("<<1>>", name)
      local permanent = type(endsAt) ~= "number" or type(startedAt) ~= "number" or endsAt <= startedAt
      local remaining = nil
      if not permanent and nowGame then remaining = math.floor(endsAt - nowGame) end
      if permanent or (remaining and remaining >= MIN_BUFF_SECONDS) then
        local boon = name:match("^[Bb]oon:%s*(.+)$")
        out[#out + 1] = {
          name = name,
          abilityId = type(abilityId) == "number" and abilityId or nil,
          icon = normIcon(icon),
          stacks = type(stacks) == "number" and stacks > 1 and stacks or nil,
          endsAt = remaining and (nowUnix + remaining) or nil,
          mundus = boon ~= nil or nil,
        }
        local entry = out[#out]
        -- The effect's own text with this character's numbers, as the buff
        -- tooltip shows it; the ability's text when the game has none.
        local text = type(buffSlot) == "number" and GetAbilityEffectDescription
          and safe(function() return GetAbilityEffectDescription(buffSlot) end, nil) or nil
        if type(text) ~= "string" or text == "" then
          text = type(abilityId) == "number" and safe(function() return abilityDescription(abilityId) end, nil) or nil
        end
        if type(text) == "string" and text ~= "" then entry.description = zo_strformat("<<1>>", text) end
        -- What it adds to the stat sheet (a Mundus stone's amount).
        local effects = abilityStatEffects(abilityId)
        if #effects > 0 then entry.effects = effects end
      end
    end
  end
  return out
end

-- The blessing names from the buffs ("The Warrior"). Two with Twice-Born Star.
local function mundusFromBuffs(buffs)
  local names = {}
  for _, b in ipairs(buffs) do
    if b.mundus then
      local stone = b.name:match("^[Bb]oon:%s*(.+)$")
      if stone and stone ~= "" then names[#names + 1] = stone end
    end
  end
  return names
end

-- Riding lessons: each skill and its cap, and when the next lesson opens.
local function gatherRiding()
  if not GetRidingStats then return nil end
  local capacity, maxCapacity, stamina, maxStamina, speed, maxSpeed = safe(function() return GetRidingStats() end, nil)
  if type(speed) ~= "number" then return nil end
  local untilMs = safe(function() return GetTimeUntilCanBeTrained and GetTimeUntilCanBeTrained() end, nil)
  return {
    speed = speed, maxSpeed = maxSpeed,
    stamina = stamina, maxStamina = maxStamina,
    capacity = capacity, maxCapacity = maxCapacity,
    trainableAt = type(untilMs) == "number" and (GetTimeStamp() + math.floor(untilMs / 1000)) or nil,
  }
end

-- Free and used slots in one bag, as the game counts them.
local function bagSpace(bagId)
  local size = safe(function() return GetBagSize(bagId) end, nil)
  local used = safe(function() return GetNumBagUsedSlots(bagId) end, nil)
  if type(size) ~= "number" or type(used) ~= "number" then return nil end
  return { used = used, size = size }
end

-- One table for the newer readers (companions, collectibles, crates): the
-- file is at Lua's limit of 200 locals.

function Readers.companionText(raw)
  if type(raw) ~= "string" or raw == "" then return nil end
  local text = zo_strformat("<<1>>", raw)
  if type(text) ~= "string" or text == "" then return nil end
  return text
end

-- The companion that is out: its skill lines and every ability in them,
-- the way the companion skills window lists them
-- (companionskillsdatamanager.lua). Account-wide, like its level.
function Readers.activeCompanionSkillLines()
  local lines = {}
  if not GetNumCompanionSkillLines or not GetCompanionSkillLineId or not IsCompanionAbilityUnlocked then return lines end
  if type(SKILL_TYPE_ITERATION_BEGIN) ~= "number" or type(SKILL_TYPE_ITERATION_END) ~= "number" then return lines end
  if AreCompanionSkillsInitialized and not AreCompanionSkillsInitialized() then return lines end
  for skillType = SKILL_TYPE_ITERATION_BEGIN, SKILL_TYPE_ITERATION_END do
    for index = 1, (safe(function() return GetNumCompanionSkillLines(skillType) end, 0) or 0) do
      safe(function()
        local lineId = GetCompanionSkillLineId(skillType, index)
        if type(lineId) ~= "number" or lineId == 0 then return end
        local name = Readers.companionText(GetCompanionSkillLineNameById(lineId))
        if not name then return end
        local rank, active, discovered
        if GetCompanionSkillLineDynamicInfo then rank, active, discovered = GetCompanionSkillLineDynamicInfo(lineId) end
        local abilities = {}
        for a = 1, (GetNumAbilitiesInCompanionSkillLine and GetNumAbilitiesInCompanionSkillLine(lineId) or 0) do
          local abilityId = GetCompanionAbilityId(lineId, a)
          if type(abilityId) == "number" and abilityId > 0 then
            abilities[#abilities + 1] = {
              abilityId = abilityId,
              name = Readers.companionText(GetAbilityName(abilityId)),
              icon = abilityIcon(abilityId),
              description = abilityDescription(abilityId),
              unlocked = IsCompanionAbilityUnlocked(abilityId) and true or false,
              rankRequired = GetCompanionAbilityRankRequired and GetCompanionAbilityRankRequired(abilityId) or nil,
            }
          end
        end
        lines[#lines + 1] = {
          lineId = lineId,
          name = name,
          type = Readers.companionText(GetString("SI_SKILLTYPE", skillType)),
          rank = type(rank) == "number" and rank or nil,
          active = active and true or false,
          discovered = discovered and true or false,
          abilities = abilities,
        }
      end)
    end
  end
  return lines
end

-- The companion's own action bar (actionbar.lua reads it the same way).
function Readers.activeCompanionBar()
  local bar = {}
  if not GetSlotBoundId or type(HOTBAR_CATEGORY_COMPANION) ~= "number" then return bar end
  if type(ACTION_BAR_FIRST_NORMAL_SLOT_INDEX) ~= "number" or type(ACTION_BAR_ULTIMATE_SLOT_INDEX) ~= "number" then return bar end
  local first, last = ACTION_BAR_FIRST_NORMAL_SLOT_INDEX + 1, ACTION_BAR_ULTIMATE_SLOT_INDEX + 1
  for slot = first, last do
    safe(function()
      local id = GetSlotBoundId(slot, HOTBAR_CATEGORY_COMPANION)
      if type(id) ~= "number" or id == 0 then return end
      local name = GetSlotName and GetSlotName(slot, HOTBAR_CATEGORY_COMPANION) or nil
      bar[#bar + 1] = {
        slot = slot - first + 1,
        ultimate = slot == last or nil,
        abilityId = id,
        name = Readers.companionText(name) or Readers.companionText(GetAbilityName(id)),
        icon = GetSlotTexture and normIcon((GetSlotTexture(slot, HOTBAR_CATEGORY_COMPANION))) or abilityIcon(id),
      }
    end)
  end
  return bar
end

-- What the companion wears (the companion's own worn bag).
function Readers.activeCompanionGear()
  local gear = {}
  if type(BAG_COMPANION_WORN) ~= "number" then return gear end
  for _, e in ipairs(EQUIP_SLOTS) do
    if e.bar ~= "back" and type(e.slot) == "number" then
      safe(function()
        local link = GetItemLink(BAG_COMPANION_WORN, e.slot)
        if not link or link == "" then return end
        gear[#gear + 1] = {
          slot = e.label,
          itemId = GetItemLinkItemId(link),
          name = Readers.companionText(GetItemLinkName(link)) or "Unknown",
          icon = normIcon(GetItemLinkIcon(link)),
          quality = qualityString(link),
          trait = traitString(link),
        }
      end)
    end
  end
  return gear
end

-- Companions are account-wide: owned ones come from the collection, and the
-- one out at the save adds its level, skills, bar and gear (the game's help
-- text: "Your companion's level and combat selections carry across all
-- characters"). The others keep what an earlier save saw, with the time it
-- was seen. Rapport is each character's own; see Readers.characterCompanions.
local function gatherCompanions(previous)
  local byId = {}
  for _, c in ipairs(previous or {}) do
    if type(c) == "table" and c.collectibleId then byId[c.collectibleId] = c end
  end
  safe(function()
    local catType = COLLECTIBLE_CATEGORY_TYPE_COMPANION
    if type(catType) ~= "number" or not GetTotalCollectiblesByCategoryType then return end
    for i = 1, (GetTotalCollectiblesByCategoryType(catType) or 0) do
      local id = GetCollectibleIdFromType(catType, i)
      if id and id ~= 0 then
        local row = byId[id] or { collectibleId = id }
        row.name = zo_strformat("<<1>>", GetCollectibleName(id) or "")
        row.icon = normIcon(GetCollectibleIcon(id))
        row.owned = IsCollectibleUnlocked(id) and true or false
        local defId = GetCollectibleReferenceId and GetCollectibleReferenceId(id) or nil
        if type(defId) == "number" and defId > 0 then
          row.companionId = defId
          -- The perk is part of what the companion is, so it is known for
          -- every one of them, out or not; a keepsake names it.
          local perkId = GetCompanionPassivePerkAbilityId and GetCompanionPassivePerkAbilityId(defId) or nil
          if type(perkId) == "number" and perkId > 0 then
            row.perk = {
              abilityId = perkId,
              name = Readers.companionText(GetAbilityName(perkId)),
              description = abilityDescription(perkId),
              icon = abilityIcon(perkId),
            }
          end
        end
        byId[id] = row
      end
    end
  end)
  safe(function()
    if not HasActiveCompanion or not HasActiveCompanion() then return end
    local defId = GetActiveCompanionDefId()
    local id = GetCompanionCollectibleId and GetCompanionCollectibleId(defId) or nil
    if not id or id == 0 then return end
    local row = byId[id] or { collectibleId = id, owned = true }
    row.name = row.name or zo_strformat("<<1>>", GetCompanionName(defId) or "")
    row.companionId = defId
    local level, xp
    if GetActiveCompanionLevelInfo then level, xp = GetActiveCompanionLevelInfo() end
    if type(level) == "number" then row.level = level end
    if type(xp) == "number" then
      row.xp = xp
      row.xpForLevel = GetNumExperiencePointsInCompanionLevel
        and safe(function() return GetNumExperiencePointsInCompanionLevel(level + 1) end, nil) or nil
    end
    local rapport = GetActiveCompanionRapport and GetActiveCompanionRapport() or nil
    if type(rapport) == "number" then row.rapportValue = rapport end
    local rapportLevel = GetActiveCompanionRapportLevel and GetActiveCompanionRapportLevel() or nil
    if type(rapportLevel) == "number" then
      local label = GetString("SI_COMPANIONRAPPORTLEVEL", rapportLevel)
      row.rapport = label and label ~= "" and zo_strformat("<<1>>", label) or nil
    end
    local lines = safe(Readers.activeCompanionSkillLines, nil)
    if type(lines) == "table" and #lines > 0 then row.skillLines = lines end
    row.bar = safe(Readers.activeCompanionBar, row.bar)
    row.gear = safe(Readers.activeCompanionGear, row.gear)
    safe(function()
      if not GetEquippedOutfitIndex or type(GAMEPLAY_ACTOR_CATEGORY_COMPANION) ~= "number" then return end
      local outfitIndex = GetEquippedOutfitIndex(GAMEPLAY_ACTOR_CATEGORY_COMPANION)
      row.outfit = outfitIndex and GetOutfitName and Readers.companionText(GetOutfitName(GAMEPLAY_ACTOR_CATEGORY_COMPANION, outfitIndex)) or nil
    end)
    row.seenAt = GetTimeStamp()
    byId[id] = row
  end)
  local out = {}
  for _, row in pairs(byId) do
    if row.name and row.name ~= "" then out[#out + 1] = row end
  end
  table.sort(out, function(a, b) return a.name < b.name end)
  return out
end

-- What is this character's own about each companion (the game's help text:
-- "Quest completion, rapport, costume, and mount overrides are determined
-- separately for each player character"). The introductory quest is asked
-- for every companion; rapport and the overrides only of the one that is
-- out, so the others keep what an earlier save of this character saw.
function Readers.companionOverride(categoryType)
  if type(categoryType) ~= "number" or type(GAMEPLAY_ACTOR_CATEGORY_COMPANION) ~= "number" then return nil end
  if not GetActiveCollectibleByType then return nil end
  local id = GetActiveCollectibleByType(categoryType, GAMEPLAY_ACTOR_CATEGORY_COMPANION)
  if type(id) ~= "number" or id == 0 then return nil end
  return Readers.companionText(GetCollectibleName(id))
end

function Readers.characterCompanions(previous)
  local byId = {}
  for _, c in ipairs(previous or {}) do
    if type(c) == "table" and c.collectibleId then byId[c.collectibleId] = c end
  end
  safe(function()
    local catType = COLLECTIBLE_CATEGORY_TYPE_COMPANION
    if type(catType) ~= "number" or not GetTotalCollectiblesByCategoryType then return end
    for i = 1, (GetTotalCollectiblesByCategoryType(catType) or 0) do
      local id = GetCollectibleIdFromType(catType, i)
      if id and id ~= 0 then
        local row = byId[id] or { collectibleId = id }
        row.name = zo_strformat("<<1>>", GetCollectibleName(id) or "")
        local defId = GetCollectibleReferenceId and GetCollectibleReferenceId(id) or nil
        if type(defId) == "number" and defId > 0 and GetCompanionIntroQuestId and HasCompletedQuest then
          local questId = GetCompanionIntroQuestId(defId)
          if type(questId) == "number" and questId > 0 then
            row.introQuestDone = HasCompletedQuest(questId) and true or false
          end
        end
        byId[id] = row
      end
    end
  end)
  safe(function()
    if not HasActiveCompanion or not HasActiveCompanion() then return end
    local id = GetCompanionCollectibleId and GetCompanionCollectibleId(GetActiveCompanionDefId()) or nil
    if not id or id == 0 then return end
    local row = byId[id] or { collectibleId = id, name = zo_strformat("<<1>>", GetCollectibleName(id) or "") }
    local rapport = GetActiveCompanionRapport and GetActiveCompanionRapport() or nil
    if type(rapport) == "number" then row.rapportValue = rapport end
    local rapportLevel = GetActiveCompanionRapportLevel and GetActiveCompanionRapportLevel() or nil
    if type(rapportLevel) == "number" then
      row.rapport = Readers.companionText(GetString("SI_COMPANIONRAPPORTLEVEL", rapportLevel))
      row.rapportDescription = GetActiveCompanionRapportLevelDescription
        and Readers.companionText(GetActiveCompanionRapportLevelDescription(rapportLevel)) or nil
    end
    row.costume = Readers.companionOverride(COLLECTIBLE_CATEGORY_TYPE_COSTUME)
    row.mount = Readers.companionOverride(COLLECTIBLE_CATEGORY_TYPE_MOUNT)
    row.seenAt = GetTimeStamp()
    byId[id] = row
  end)
  local out = {}
  for _, row in pairs(byId) do
    if row.name and row.name ~= "" then out[#out + 1] = row end
  end
  table.sort(out, function(a, b) return a.name < b.name end)
  return out
end

-- Companion keepsakes (Collections, Upgrades): account-wide collectibles
-- the game marks with their own specialized type. Each says in its own
-- description what it grants and in its hint how it is earned.
function Readers.gatherKeepsakes()
  local out = {}
  if type(SPECIALIZED_COLLECTIBLE_TYPE_KEEPSAKE) ~= "number" or not GetSpecializedCollectibleType then return out end
  local seen = {}
  local function read(id)
    if type(id) ~= "number" or id == 0 or seen[id] then return end
    seen[id] = true
    if GetSpecializedCollectibleType(id) ~= SPECIALIZED_COLLECTIBLE_TYPE_KEEPSAKE then return end
    local name = Readers.companionText(GetCollectibleName(id))
    if not name then return end
    local achievementId = GetCollectibleLinkedAchievement and GetCollectibleLinkedAchievement(id) or nil
    if type(achievementId) ~= "number" or achievementId <= 0 then achievementId = nil end
    local referenceId = GetCollectibleReferenceId and GetCollectibleReferenceId(id) or nil
    if type(referenceId) ~= "number" or referenceId <= 0 then referenceId = nil end
    out[#out + 1] = {
      collectibleId = id,
      name = name,
      description = Readers.companionText(GetCollectibleDescription(id)),
      hint = GetCollectibleHint and Readers.companionText(GetCollectibleHint(id)) or nil,
      icon = normIcon(GetCollectibleIcon(id)),
      category = GetCollectibleCategoryNameByCollectibleId and Readers.companionText(GetCollectibleCategoryNameByCollectibleId(id)) or nil,
      unlocked = IsCollectibleUnlocked(id) and true or false,
      -- Whatever the game ties this collectible to; kept as the game gives it.
      referenceId = referenceId,
      achievementId = achievementId,
      achievement = achievementId and GetAchievementInfo and Readers.companionText((GetAchievementInfo(achievementId))) or nil,
    }
  end
  -- The Collections tree, the way ZO_COLLECTIBLE_DATA_MANAGER walks it.
  if GetNumCollectibleCategories and GetCollectibleId then
    for cat = 1, (safe(GetNumCollectibleCategories, 0) or 0) do
      for index = 1, numOutfitCollectibles(cat, nil) do
        safe(function() read(GetCollectibleId(cat, nil, index)) end)
      end
      for sub = 1, numOutfitSubcategories(cat) do
        for index = 1, numOutfitCollectibles(cat, sub) do
          safe(function() read(GetCollectibleId(cat, sub, index)) end)
        end
      end
    end
  end
  table.sort(out, function(a, b) return a.name < b.name end)
  return out
end

-- Which collectibles the account has unlocked: ids only, since what each
-- one is belongs to the catalog scan. Outfit styles are saved in full
-- above and left out here. Walked once at the save, like the styles.
function Readers.gatherCollectibles()
  local out = { unlocked = {}, total = 0 }
  if not GetNumCollectibleCategories or not GetCollectibleCategoryInfo or not GetCollectibleId then return out end
  local styles = COLLECTIBLE_CATEGORY_TYPE_OUTFIT_STYLE
  local seen = {}
  local function read(id)
    if type(id) ~= "number" or id <= 0 or seen[id] then return end
    seen[id] = true
    if type(styles) == "number" and GetCollectibleCategoryType and GetCollectibleCategoryType(id) == styles then return end
    out.total = out.total + 1
    if IsCollectibleUnlocked(id) then out.unlocked[#out.unlocked + 1] = id end
  end
  for cat = 1, (safe(GetNumCollectibleCategories, 0) or 0) do
    safe(function()
      local _, numSub, numTop = GetCollectibleCategoryInfo(cat)
      for index = 1, (numTop or 0) do
        safe(function() read(GetCollectibleId(cat, nil, index)) end)
      end
      for sub = 1, (numSub or 0) do
        local _, numInSub = GetCollectibleSubCategoryInfo(cat, sub)
        for index = 1, (numInSub or 0) do
          safe(function() read(GetCollectibleId(cat, sub, index)) end)
        end
      end
    end)
  end
  table.sort(out.unlocked)
  return out
end

-- The skills slotted on the front and back bars, slot 1 to 5 and the
-- ultimate, the way the action bar reads them (actionbar.lua).
local function gatherBars()
  local bars = {}
  if not GetSlotBoundId or type(ACTION_BAR_FIRST_NORMAL_SLOT_INDEX) ~= "number"
    or type(ACTION_BAR_ULTIMATE_SLOT_INDEX) ~= "number" then return bars end
  local first, last = ACTION_BAR_FIRST_NORMAL_SLOT_INDEX + 1, ACTION_BAR_ULTIMATE_SLOT_INDEX + 1
  for _, b in ipairs({ { HOTBAR_CATEGORY_PRIMARY, "front" }, { HOTBAR_CATEGORY_BACKUP, "back" } }) do
    local category, barName = b[1], b[2]
    if type(category) == "number" then
      local skills = {}
      for slot = first, last do
        safe(function()
          local id = GetSlotBoundId(slot, category)
          if type(id) ~= "number" or id == 0 then return end
          local slotType = GetSlotType and GetSlotType(slot, category) or nil
          local crafted = ACTION_TYPE_CRAFTED_ABILITY ~= nil and slotType == ACTION_TYPE_CRAFTED_ABILITY
          if not crafted and ACTION_TYPE_ABILITY ~= nil and slotType ~= nil and slotType ~= ACTION_TYPE_ABILITY then return end
          local abilityId = crafted and craftedAbilityIdToAbilityId(id) or id
          local description = nil
          if crafted and GetCraftedAbilityDescription then
            description = safe(function() return GetCraftedAbilityDescription(id) end, nil)
          end
          if type(description) ~= "string" or description == "" then description = abilityDescription(abilityId) end
          local name = GetSlotName and GetSlotName(slot, category) or nil
          skills[#skills + 1] = {
            slot = slot - first + 1,
            ultimate = slot == last or nil,
            abilityId = abilityId,
            craftedAbilityId = crafted and id or nil,
            name = name and name ~= "" and zo_strformat("<<1>>", name) or nil,
            icon = GetSlotTexture and normIcon((GetSlotTexture(slot, category))) or nil,
            description = description and description ~= "" and zo_strformat("<<1>>", description) or nil,
          }
        end)
      end
      bars[#bars + 1] = { bar = barName, skills = skills }
    end
  end
  return bars
end

local function gatherCharacter()
  -- The game's skyshard list is read once per save: the account keeps it
  -- (sv.skyshards) and this character's row says which of them it has.
  Readers.skyshardList = safe(Readers.skyshardIndex, nil)
  Readers.shardsAcquired, Readers.shardsSeen = Readers.characterSkyshards(Readers.skyshardList)
  local previousCompanions = nil
  safe(function()
    local myId = zo_strformat("<<1>>", GetCurrentCharacterId())
    for _, c in ipairs(sv.characters or {}) do
      if type(c) == "table" and tostring(c.id) == tostring(myId) then previousCompanions = c.companions end
    end
  end)
  local name = safe(function() return zo_strformat("<<1>>", GetUnitName("player")) end, "Unknown")
  local vampire, werewolf = gatherCurse()
  local level = safe(function() return GetUnitLevel("player") end, 1)
  local charId = safe(function() return zo_strformat("<<1>>", GetCurrentCharacterId()) end, name)
  local classMasteries = {}
  local classMasteryState = { unlocked = false }
  local class = safe(function() return zo_strformat("<<1>>", GetUnitClass("player")) end, "Unknown")
  local skillLines = gatherSkills(classMasteries, classMasteryState, class)
  local buffs = safe(function() return gatherBuffs() end, {})
  local boons = mundusFromBuffs(buffs)
  return {
    id = charId,
    name = name,
    class = class,
    race = safe(function() return zo_strformat("<<1>>", GetUnitRace("player")) end, "Unknown"),
    alliance = ALLIANCE[safe(function() return GetUnitAlliance("player") end, 0)] or "Aldmeri Dominion",
    gender = nil,
    level = level,
    championPoints = safe(function() return GetPlayerChampionPointsEarned() end, 0),
    mundus = boons[1],
    mundusBoons = boons,
    buffs = buffs,
    riding = safe(function() return gatherRiding() end, nil),
    skillPoints = safe(function() return GetAvailableSkillPoints() end, nil),
    skillPointsSpent = safe(Readers.skillPointsSpent, nil),
    skyshards = safe(function() return GetNumSkyShards() end, nil),
    skyshardsAcquired = Readers.shardsAcquired,
    skyshardsSeen = Readers.shardsSeen,
    completedQuests = safe(Readers.completedQuests, nil),
    avaRank = GetUnitAvARank and safe(function() return GetUnitAvARank("player") end, nil) or nil,
    backpack = safe(function() return bagSpace(BAG_BACKPACK) end, nil),
    stats = safe(function() return gatherStats() end, nil),
    bars = safe(function() return gatherBars() end, nil),
    attributes = {
      magicka = safe(function() return GetAttributeSpentPoints(ATTRIBUTE_MAGICKA) end, 0),
      health  = safe(function() return GetAttributeSpentPoints(ATTRIBUTE_HEALTH) end, 0),
      stamina = safe(function() return GetAttributeSpentPoints(ATTRIBUTE_STAMINA) end, 0),
    },
    vampire = vampire,
    werewolf = werewolf,
    classMastery = classMasteryState.unlocked == true,
    classMasteries = classMasteries,
    skillLines = skillLines,
    champion = gatherChampion(),
    equipped = gatherEquipped(),
    companions = safe(function() return Readers.characterCompanions(previousCompanions) end, previousCompanions or {}),
    scribingScripts = gatherScribingScripts(),
    research = safe(function() return gatherResearch() end, { crafts = {} }),
    motifs = safe(function() return gatherMotifs() end, {}),
    recipeLists = safe(function() return gatherRecipeLists() end, {}),
    craftLevels = safe(function() return gatherCraftLevels() end, nil),
    lastSeen = GetTimeStamp(),
    gold = safe(function() return GetCurrencyAmount(CURT_MONEY, CURRENCY_LOCATION_CHARACTER) end, 0),
    telVar = safe(function() return GetCurrencyAmount(CURT_TELVAR_STONES, CURRENCY_LOCATION_CHARACTER) end, 0),
    alliancePoints = safe(function() return GetCurrencyAmount(CURT_ALLIANCE_POINTS, CURRENCY_LOCATION_CHARACTER) end, 0),
    -- Everything this character carries, Writ Vouchers included (0.9.53+).
    wallet = safe(function() return Readers.carriedWallet() end, nil),
    dailies = safe(function() return gatherDailies(charId) end, nil),
    archivedAt = nil,
    wardrobe = gatherWardrobe(charId, safe(Readers.gearPlaces, nil)),
  }
end

----------------------------------------------------------------------
-- Account-wide: guilds, currencies, stickerbook
----------------------------------------------------------------------

local function gatherGuilds()
  local guilds = {}
  safe(function()
    for i = 1, GetNumGuilds() do
      local guildId = GetGuildId(i)
      guilds[#guilds + 1] = {
        name = zo_strformat("<<1>>", GetGuildName(guildId)),
        rank = nil,
        trader = safe(function() return GetGuildOwnedKioskInfo and select(1, GetGuildOwnedKioskInfo(guildId)) ~= nil end, false),
      }
    end
  end)
  return guilds
end

-- Strip color/grammar markers without zo_strformat("<<1>>"), which singularizes
-- "^pAlliance Points" into "Alliance Point" and used to write a second key.
local function cleanCurrencyName(raw)
  if not raw or raw == "" then return nil end
  local name = raw:gsub("|c%x%x%x%x%x%x%x%x", ""):gsub("|r", ""):gsub("%^%a", "")
  name = name:match("^%s*(.-)%s*$")
  if not name or name == "" then return nil end
  return name
end

local function currencyKeyFromName(name)
  if not name or name == "" then return nil end
  local lower = name:lower()
  local known = {
    ["alliance points"] = "alliancePoints",
    ["alliance point"] = "alliancePoints",
    ["archival fortunes"] = "archivalFortunes",
    ["archival fortune"] = "archivalFortunes",
    ["caches of tome points"] = "cachesOfTomePoints",
    ["cache of tome points"] = "cachesOfTomePoints",
    ["crown gems"] = "crownGems",
    ["crown gem"] = "crownGems",
    ["crowns"] = "crowns",
    ["crown"] = "crowns",
    ["imperial fragments"] = "imperialFragments",
    ["imperial fragment"] = "imperialFragments",
    ["outfit change tokens"] = "outfitChangeTokens",
    ["outfit change token"] = "outfitChangeTokens",
    ["style stones"] = "outfitChangeTokens",
    ["style stone"] = "outfitChangeTokens",
    ["premium tome tokens"] = "premiumTomeTokens",
    ["premium tome token"] = "premiumTomeTokens",
    ["seals"] = "seals",
    ["seal"] = "seals",
    ["seals of endeavor"] = "seals",
    ["seal of endeavor"] = "seals",
    ["tome points"] = "tomePoints",
    ["tome point"] = "tomePoints",
    ["trade bars"] = "tradeBars",
    ["trade bar"] = "tradeBars",
    ["transmute crystals"] = "transmuteCrystals",
    ["transmute crystal"] = "transmuteCrystals",
    ["chaotic creatia"] = "transmuteCrystals",
    ["undaunted keys"] = "undauntedKeys",
    ["undaunted key"] = "undauntedKeys",
    ["writ vouchers"] = "writVouchers",
    ["writ voucher"] = "writVouchers",
    ["event tickets"] = "eventTickets",
    ["event ticket"] = "eventTickets",
  }
  if known[lower] then return known[lower] end
  -- Skip character-bound / gold — those live on the character and gold table.
  if lower == "gold" or lower == "money" or lower == "tel var stones" or lower == "tel var"
    or lower == "alliance points" or lower == "alliance point" then
    return nil
  end
  local parts = {}
  for w in name:gmatch("%S+") do
    local clean = w:gsub("[^%w]", "")
    if clean ~= "" then parts[#parts + 1] = clean end
  end
  if #parts == 0 then return nil end
  local key = parts[1]:lower()
  for i = 2, #parts do
    local w = parts[i]
    key = key .. w:sub(1, 1):upper() .. w:sub(2):lower()
  end
  return key
end

-- AP (and gold / Tel Var) are character-bound. Never store them on the account
-- wallet as "whoever logged out last".
local CHARACTER_ONLY_CURRENCY_KEYS = {
  alliancePoints = true,
  alliancePoint = true,
  gold = true,
  telVar = true,
}

-- Where the game keeps a currency for the player (the account's wallet or
-- the character's own) is the game's to say: GetCurrencyPlayerStoredLocation,
-- as its own windows ask (interactwindow_shared.lua). A currency the
-- character carries (gold, Tel Var, Alliance Points, Writ Vouchers) is read
-- on the character and never here, where it would only ever be the amount of
-- whoever saved last.
local function accountCurrencyAmount(curt)
  if not curt then return 0 end
  local where = GetCurrencyPlayerStoredLocation and GetCurrencyPlayerStoredLocation(curt) or nil
  if type(where) == "number" and type(CURRENCY_LOCATION_CHARACTER) == "number" and where == CURRENCY_LOCATION_CHARACTER then
    return nil
  end
  return GetCurrencyAmount(curt, CURRENCY_LOCATION_ACCOUNT) or 0
end

-- Currency type per key, learned while reading the wallet; the caps use it.
local currencyTypeByKey = {}

local function gatherCurrencies()
  local out = {
    bankGold = safe(function() return GetCurrencyAmount(CURT_MONEY, CURRENCY_LOCATION_BANK) end, 0),
  }
  local seenTypes = {}

  local function put(key, amount)
    if not key or CHARACTER_ONLY_CURRENCY_KEYS[key] then return end
    amount = type(amount) == "number" and amount or 0
    -- Upgrade a named-constant 0 when the live iterator finds the real amount.
    if out[key] == nil or (out[key] == 0 and amount > 0) then
      out[key] = amount
    end
  end

  -- Named constants first so keys stay stable across patches.
  local named = {
    { "transmuteCrystals",  function() return CURT_CHAOTIC_CREATIA end },
    { "writVouchers",       function() return CURT_WRIT_VOUCHERS end },
    { "eventTickets",       function() return CURT_EVENT_TICKETS end },
    { "tradeBars",          function() return CURT_TRADE_BARS end },
    { "undauntedKeys",      function() return CURT_UNDAUNTED_KEYS end },
    { "crowns",             function() return CURT_CROWNS end },
    { "crownGems",          function() return CURT_CROWN_GEMS end },
    { "seals",              function() return CURT_ENDEAVOR_SEALS end },
    { "outfitChangeTokens", function() return CURT_STYLE_STONES end },
    { "archivalFortunes",   function() return CURT_ARCHIVAL_FORTUNES end },
    { "imperialFragments",  function() return CURT_IMPERIAL_FRAGMENTS end },
    { "tomePoints",         function() return CURT_TOME_POINTS end },
    { "premiumTomeTokens",  function() return CURT_PREMIUM_TOME_TOKENS end },
    { "cachesOfTomePoints", function() return CURT_TOME_POINT_CACHES or CURT_CACHES_OF_TOME_POINTS end },
  }
  for _, row in ipairs(named) do
    local key, curtFn = row[1], row[2]
    local curt = safe(curtFn, nil)
    if type(curt) == "number" then
      seenTypes[curt] = true
      currencyTypeByKey[key] = curt
      local amount = safe(function() return accountCurrencyAmount(curt) end, 0)
      if amount ~= nil then put(key, amount) end
    end
  end

  -- Catch anything the live patch added that we don't have a constant for.
  safe(function()
    local beginT = CURT_ITERATION_BEGIN or CURRENCY_TYPE_ITERATION_BEGIN or 1
    local endT = CURT_ITERATION_END or CURRENCY_TYPE_ITERATION_END or 40
    for t = beginT, endT do
      if t ~= (CURT_NONE or 0) and t ~= CURT_MONEY and t ~= CURT_TELVAR_STONES and t ~= CURT_ALLIANCE_POINTS then
        if not seenTypes[t] then
          local raw = safe(function()
            return GetCurrencyName and (GetCurrencyName(t, true) or GetCurrencyName(t, false)) or nil
          end, nil)
          local key = currencyKeyFromName(cleanCurrencyName(raw) or "")
          if key then
            if currencyTypeByKey[key] == nil then currencyTypeByKey[key] = t end
            local amount = safe(function() return accountCurrencyAmount(t) end, 0)
            if amount ~= nil then put(key, amount) end
          end
          seenTypes[t] = true
        end
      end
    end
  end)

  return out
end

-- The currencies a character carries and the ones the bank holds, each as
-- { key = amount }. Which those are is asked of the game, the way its bank
-- window does (inventory.lua: CanCurrencyBeStoredInLocation over every
-- currency type), so a currency made bankable by a patch is picked up.
function Readers.currencyKey(curt)
  if curt == CURT_MONEY then return "gold" end
  if curt == CURT_TELVAR_STONES then return "telVar" end
  if curt == CURT_ALLIANCE_POINTS then return "alliancePoints" end
  if curt == CURT_WRIT_VOUCHERS then return "writVouchers" end
  for key, known in pairs(currencyTypeByKey) do
    if known == curt then return key end
  end
  local raw = GetCurrencyName and (GetCurrencyName(curt, true) or GetCurrencyName(curt, false)) or nil
  return currencyKeyFromName(cleanCurrencyName(raw) or "")
end

function Readers.walletWhere(holds)
  local out = {}
  if not GetCurrencyAmount then return out end
  local first = CURT_ITERATION_BEGIN or CURRENCY_TYPE_ITERATION_BEGIN or 1
  local last = CURT_ITERATION_END or CURRENCY_TYPE_ITERATION_END or 40
  for curt = first, last do
    safe(function()
      if curt == (CURT_NONE or 0) then return end
      local location = holds(curt)
      if type(location) ~= "number" then return end
      local key = Readers.currencyKey(curt)
      local amount = GetCurrencyAmount(curt, location)
      if key and type(amount) == "number" then out[key] = amount end
    end)
  end
  return out
end

-- Skyshards. The game's own list: every zone that has skyshards, and each
-- one's hint, read the way the world map reads them (worldmap.lua:
-- GetNumSkyshardsInZone, GetZoneSkyshardId, GetSkyshardHint). A skyshard is
-- filed under its zone's story zone (GetZoneStoryZoneIdForZoneId), the zone
-- the map and the Zone Guide count it for. Same for every character.
function Readers.skyshardIndex()
  if not (GetNumZones and GetZoneId and GetNumSkyshardsInZone and GetZoneSkyshardId) then return nil end
  local zones, byZone, seen = {}, {}, {}
  local numZones = safe(function() return GetNumZones() end, 0) or 0
  for zoneIndex = 1, numZones do
    local zoneId = safe(function() return GetZoneId(zoneIndex) end, nil)
    local count = type(zoneId) == "number" and zoneId > 0 and safe(function() return GetNumSkyshardsInZone(zoneId) end, 0) or 0
    if type(count) == "number" and count > 0 then
      local storyId = GetZoneStoryZoneIdForZoneId and safe(function() return GetZoneStoryZoneIdForZoneId(zoneId) end, nil) or nil
      local key = (type(storyId) == "number" and storyId > 0) and storyId or zoneId
      for i = 1, count do
        local id = safe(function() return GetZoneSkyshardId(zoneId, i) end, nil)
        if type(id) == "number" and id > 0 and not seen[id] then
          seen[id] = true
          local zone = byZone[key]
          if not zone then
            local name = GetZoneNameById and safe(function() return GetZoneNameById(key) end, nil) or nil
            zone = { zoneId = key, zone = (type(name) == "string" and name ~= "") and zo_strformat("<<1>>", name) or nil, shards = {} }
            byZone[key] = zone
            zones[#zones + 1] = zone
          end
          local hint = GetSkyshardHint and safe(function() return GetSkyshardHint(id) end, nil) or nil
          zone.shards[#zone.shards + 1] = { id = id, hint = (type(hint) == "string" and hint ~= "") and zo_strformat("<<1>>", hint) or nil }
        end
      end
    end
  end
  return zones
end

-- Which of those this character has absorbed, and which it has only seen
-- (GetSkyshardDiscoveryStatus). Nil when the game's list could not be read,
-- so the app shows "not read" rather than "none".
function Readers.characterSkyshards(index)
  if type(index) ~= "table" or not GetSkyshardDiscoveryStatus or type(SKYSHARD_DISCOVERY_STATUS_ACQUIRED) ~= "number" then return nil, nil end
  local acquired, found = {}, {}
  for _, zone in ipairs(index) do
    for _, shard in ipairs(zone.shards) do
      local status = safe(function() return GetSkyshardDiscoveryStatus(shard.id) end, nil)
      if status == SKYSHARD_DISCOVERY_STATUS_ACQUIRED then
        acquired[#acquired + 1] = shard.id
      elseif type(SKYSHARD_DISCOVERY_STATUS_DISCOVERED) == "number" and status == SKYSHARD_DISCOVERY_STATUS_DISCOVERED then
        found[#found + 1] = shard.id
      end
    end
  end
  return acquired, found
end

-- The ids of every quest this character has completed (GetNextCompletedQuestId).
-- Skill points from quests are the character's own, and this is the game's
-- only record of them.
function Readers.completedQuests()
  if not GetNextCompletedQuestId then return nil end
  local ids, id, guard = {}, nil, 0
  repeat
    id = safe(function() return GetNextCompletedQuestId(id) end, nil)
    if type(id) == "number" then ids[#ids + 1] = id end
    guard = guard + 1
  until type(id) ~= "number" or guard > 20000
  return ids
end

-- Skill points this character has spent, counted by the game's own skills
-- data the way its skills window counts them (playerskillsdata.lua:
-- ZO_SkillLineData:GetNumPointsAllocated, which leaves out abilities the game
-- grants for free). Class Mastery lines spend their own points, not skill
-- points, so they are left out. Spent plus unspent is every skill point the
-- character has earned.
function Readers.skillPointsSpent()
  local manager = SKILLS_DATA_MANAGER
  if type(manager) ~= "table" or type(manager.SkillTypeIterator) ~= "function" then return nil end
  if type(manager.IsDataReady) == "function" and not manager:IsDataReady() then return nil end
  local spent = 0
  for _, skillType in manager:SkillTypeIterator() do
    for _, line in skillType:SkillLineIterator() do
      local mastery = type(line.IsClassMastery) == "function" and line:IsClassMastery()
      if not mastery and type(line.GetNumPointsAllocated) == "function" then
        local points = line:GetNumPointsAllocated()
        if type(points) == "number" then spent = spent + points end
      end
    end
  end
  return spent
end

-- What this character carries.
function Readers.carriedWallet()
  if not GetCurrencyPlayerStoredLocation or type(CURRENCY_LOCATION_CHARACTER) ~= "number" then return nil end
  return Readers.walletWhere(function(curt)
    return GetCurrencyPlayerStoredLocation(curt) == CURRENCY_LOCATION_CHARACTER and CURRENCY_LOCATION_CHARACTER or nil
  end)
end

-- What the bank holds, for the whole account.
function Readers.bankWallet()
  if not CanCurrencyBeStoredInLocation or type(CURRENCY_LOCATION_BANK) ~= "number" then return nil end
  return Readers.walletWhere(function(curt)
    return CanCurrencyBeStoredInLocation(curt, CURRENCY_LOCATION_BANK) and CURRENCY_LOCATION_BANK or nil
  end)
end

-- The game's own numbers for its caps, timers and costs, read where the
-- game's UI reads them (ESOUI API 101051, esoui/esoui 12.1.7). The app keeps
-- reference values only for a save that predates these.
local function gatherRules(before)
  local r = {}
  before = type(before) == "table" and before or {}
  local function num(fn)
    local v = safe(fn, nil)
    return type(v) == "number" and v or nil
  end
  r.maxLevel = num(function() return GetMaxLevel() end)
  -- What can be earned is this cap for each constellation. (Up to 0.9.65
  -- GetChampionPointsPlayerProgressionCap was saved as the Champion cap; it
  -- is the rank the game's level filters stop at, 160, and is not read now.)
  r.championPerConstellation = num(function() return GetMaxSpendableChampionPointsInAttribute() end)
  r.maxAbilityRank = type(MAX_RANKS_PER_ABILITY) == "number" and MAX_RANKS_PER_ABILITY or nil
  r.skyshardsPerPoint = type(NUM_PARTIAL_SKILL_POINTS_FOR_FULL) == "number" and NUM_PARTIAL_SKILL_POINTS_FOR_FULL or nil
  -- Skill points the game awards on reaching each level.
  if GetSkillPointsAwardedForLevel and type(r.maxLevel) == "number" then
    local perLevel = {}
    for level = 1, r.maxLevel do
      perLevel[level] = num(function() return GetSkillPointsAwardedForLevel(level) end) or 0
    end
    r.skillPointsByLevel = perLevel
  end
  r.rapportMin = num(function() return GetMinimumRapport() end)
  r.rapportMax = num(function() return GetMaximumRapport() end)

  -- Champion bar slots per constellation (championassignableactionbar.lua).
  safe(function()
    if not GetAssignableChampionBarStartAndEndSlots or not GetRequiredChampionDisciplineIdForSlot then return end
    local first, last = GetAssignableChampionBarStartAndEndSlots()
    local counts, names = {}, {}
    for slot = first, last do
      local discId = GetRequiredChampionDisciplineIdForSlot(slot, HOTBAR_CATEGORY_CHAMPION)
      if type(discId) == "number" then
        counts[discId] = (counts[discId] or 0) + 1
        names[discId] = names[discId] or zo_strformat("<<1>>", GetChampionDisciplineName(discId) or "")
      end
    end
    local out = {}
    for discId, n in pairs(counts) do out[#out + 1] = { disciplineId = discId, name = names[discId], slots = n } end
    if #out > 0 then r.championSlots = out end
  end)

  -- Companion levels: the last level that still takes experience
  -- (companion_manager.lua), and the skill slots each level opens.
  safe(function()
    if not GetNumExperiencePointsInCompanionLevel then return end
    local maxLevel = 1
    for level = 2, 200 do
      local xp = GetNumExperiencePointsInCompanionLevel(level)
      if not xp or xp == 0 then break end
      maxLevel = level
    end
    -- The game answers for the companion that is out, and at some saves
    -- for none (two real saves read "level 1"). No answer is left out, and
    -- a cap read at an earlier save is kept.
    if maxLevel < 2 then return end
    r.companionMaxLevel = maxLevel
    if GetCompanionNumSlotsUnlockedForLevel then
      local slots = {}
      for level = 1, maxLevel do
        slots[#slots + 1] = num(function() return GetCompanionNumSlotsUnlockedForLevel(level) end) or 0
      end
      r.companionSlotsByLevel = slots
    end
  end)
  if not r.companionMaxLevel and type(before.companionMaxLevel) == "number" and before.companionMaxLevel > 1 then
    r.companionMaxLevel = before.companionMaxLevel
    r.companionSlotsByLevel = before.companionSlotsByLevel
  end

  -- Trait change at the transmute station (zo_retraitstation_retrait_base.lua).
  safe(function()
    local cost = GetItemRetraitCost()
    if type(cost) == "number" then r.retraitCost = cost end
  end)

  -- When the daily and weekly activities reset, as Endeavors count down to
  -- (timedactivities_manager.lua): absolute unix seconds.
  safe(function()
    -- A kind the game has no reset for answers 0 (the daily kind, on API
    -- 101051), which is left out.
    local function resetAt(kind)
      local at = num(function() return GetTimedActivityTypeResetTimeS(kind) end)
      return at and at > 0 and at or nil
    end
    if TIMED_ACTIVITY_TYPE_DAILY then r.dailyResetAt = resetAt(TIMED_ACTIVITY_TYPE_DAILY) end
    if TIMED_ACTIVITY_TYPE_WEEKLY then r.weeklyResetAt = resetAt(TIMED_ACTIVITY_TYPE_WEEKLY) end
  end)

  -- How much of each currency can be held where the game keeps it.
  safe(function()
    if not GetMaxPossibleCurrency or not GetCurrencyPlayerStoredLocation then return end
    local caps = {}
    local function cap(key, curt)
      if type(curt) ~= "number" then return end
      local where = GetCurrencyPlayerStoredLocation(curt)
      local max = num(function() return GetMaxPossibleCurrency(curt, where) end)
      if max and max > 0 then caps[key] = max end
    end
    cap("gold", CURT_MONEY)
    cap("telVar", CURT_TELVAR_STONES)
    cap("alliancePoints", CURT_ALLIANCE_POINTS)
    for key, curt in pairs(currencyTypeByKey) do cap(key, curt) end
    r.currencyCaps = caps
  end)
  return r
end

-- Item Set Collections (stickerbook). Iterated out of combat only; changes
-- rarely. Uses the real ESO collections API: walk every set id with
-- GetNextItemSetCollectionId, then read each piece's unlock state through
-- ITEM_SET_COLLECTIONS_DATA_MANAGER. (The old GetNumItemSetCollections /
-- GetItemSetCollectionInfo names never existed, so this silently returned
-- nothing -- that was the "stickerbook doesn't work" bug.)
local function stickerNormIcon(path)
  if not path or path == "" then return nil end
  return (path:gsub("\\", "/"))
end

local function stickerSlotLabel(slot)
  local name = safe(function() return zo_strformat("<<1>>", GetString("SI_ITEMSETCOLLECTIONSLOT", slot)) end, nil)
  if name and name ~= "" then return name end
  return "Slot " .. tostring(slot)
end

-- Resolve the item link for a collection piece. Some clients want a link style
-- argument, some don't — try both so we always get a link (and therefore the
-- real item name + icon) when the game can provide one.
local function pieceItemLink(pieceId)
  if not GetItemSetCollectionPieceItemLink then return nil end
  local link = safe(function() return GetItemSetCollectionPieceItemLink(pieceId, LINK_STYLE_DEFAULT) end, nil)
  if not link or link == "" then
    link = safe(function() return GetItemSetCollectionPieceItemLink(pieceId) end, nil)
  end
  if link == "" then link = nil end
  return link
end

-- Read one stickerbook piece into the rich shape the app expects. Name comes
-- from the game (authoritative): the item link's name first, the collections
-- manager's formatted name second, so labels are always the correct item name.
local function readStickerPiece(setId, i)
  local ok, pieceId, slot = pcall(GetItemSetCollectionPieceInfo, setId, i)
  if not ok or not pieceId then return nil end

  local pd = safe(function()
    local mgr = ITEM_SET_COLLECTIONS_DATA_MANAGER
    return mgr and mgr:GetOrCreateItemSetCollectionPieceData(pieceId, slot) or nil
  end, nil)
  local collected = pd and safe(function() return pd:IsUnlocked() == true end, false) or false
  local pdName = pd and safe(function() return zo_strformat("<<1>>", pd:GetFormattedName()) end, nil) or nil

  local link = pieceItemLink(pieceId)
  local linkName = link and safe(function() return zo_strformat("<<1>>", GetItemLinkName(link)) end, nil) or nil
  local pieceItemId = link and safe(function() return GetItemLinkItemId(link) end, nil) or nil
  local icon = link and safe(function() return stickerNormIcon(GetItemLinkIcon(link)) end, nil) or nil
  local typeLabel, weight
  if link then typeLabel, weight = pieceTypeInfo(link) end

  local fallback = stickerSlotLabel(slot)
  local name
  if linkName and linkName ~= "" then
    name = linkName
  elseif pdName and pdName ~= "" then
    name = pdName
  else
    name = typeLabel or fallback
  end

  return {
    slot = fallback,
    type = (typeLabel and typeLabel ~= "") and typeLabel or fallback,
    weight = weight,
    name = name,
    itemId = pieceItemId,
    icon = icon,
    collected = collected,
  }
end

-- Written bonus lines for one set, from a single collection piece link.
-- GetItemLinkSetBonusInfo returns the piece count and the game's own text.
-- One link per set is enough: every piece of a set carries the same lines.
local function bonusesForSet(setId)
  if not GetItemLinkSetBonusInfo or not GetItemSetCollectionPieceInfo then return nil, nil end
  local pieceId = safe(function() return GetItemSetCollectionPieceInfo(setId, 1) end, nil)
  local link = pieceId and pieceItemLink(pieceId) or nil
  if not link or link == "" then return nil, nil end
  local hasSet, _, numBonuses, _, maxEquipped = safe(function()
    return GetItemLinkSetInfo(link, false)
  end, false)
  if not hasSet then return nil, nil end
  local bonuses = {}
  local count = tonumber(numBonuses) or 0
  for i = 1, count do
    -- The third return marks the perfected line, which only perfected pieces count toward.
    local numRequired, description, isPerfected = safe(function()
      return GetItemLinkSetBonusInfo(link, false, i)
    end, nil)
    if type(description) == "string" and description ~= "" then
      description = zo_strformat("<<1>>", description)
      local pieces = tonumber(numRequired) or i
      if description ~= "" and pieces >= 1 then
        bonuses[#bonuses + 1] = { pieces = pieces, text = description, perfected = isPerfected == true or nil }
      end
    end
  end
  local maxEquip = tonumber(maxEquipped)
  if not maxEquip or maxEquip < 1 then maxEquip = nil end
  if #bonuses == 0 then bonuses = nil end
  return bonuses, maxEquip
end

-- Rich per-piece data so the app can show the real item icon + name for each
-- slot (like the in-game stickerbook), collected or not.
local function gatherStickerbook()
  local sets = {}
  safe(function()
    if not GetNextItemSetCollectionId then return end
    local setId = GetNextItemSetCollectionId(nil)
    local guard = 0
    while setId and setId ~= 0 and guard < 10000 do
      guard = guard + 1
      local numPieces = safe(function() return GetNumItemSetCollectionPieces(setId) end, 0) or 0
      local name = safe(function() return zo_strformat("<<1>>", GetItemSetName(setId)) end, nil)
      if name and name ~= "" and numPieces > 0 then
        -- Mirror the in-game two-level tree: a top-level category (Overland,
        -- Dungeons, Trials, …) with a specific subcategory (the zone/dungeon/
        -- trial). Capture the game's own ordering so the UI can match it.
        local subId = safe(function() return GetItemSetCollectionCategoryId(setId) end, nil)
        local subName = subId
          and safe(function() return zo_strformat("<<1>>", GetItemSetCollectionCategoryName(subId)) end, nil)
          or nil
        local parentId = subId
          and safe(function() return GetItemSetCollectionCategoryParentId(subId) end, nil)
          or nil
        if parentId == 0 then parentId = nil end
        local parentName = parentId
          and safe(function() return zo_strformat("<<1>>", GetItemSetCollectionCategoryName(parentId)) end, nil)
          or nil
        local category, subcategory, catOrder, subOrder
        if parentName and parentName ~= "" then
          category = parentName
          subcategory = subName
          catOrder = safe(function() return GetItemSetCollectionCategoryOrder(parentId) end, 0) or 0
          subOrder = safe(function() return GetItemSetCollectionCategoryOrder(subId) end, 0) or 0
        else
          category = subName or "Unknown"
          subcategory = nil
          catOrder = safe(function() return GetItemSetCollectionCategoryOrder(subId) end, 0) or 0
          subOrder = 0
        end
        local pieces = {}
        for i = 1, numPieces do
          local piece = readStickerPiece(setId, i)
          if piece then pieces[#pieces + 1] = piece end
        end
        local bonuses, maxEquip = bonusesForSet(setId)
        local entry = {
          setId = setId,
          name = name,
          category = (category and category ~= "") and category or "Unknown",
          subcategory = subcategory,
          categoryOrder = catOrder,
          subOrder = subOrder,
          pieces = pieces,
        }
        if bonuses then entry.bonuses = bonuses end
        if maxEquip then entry.maxEquip = maxEquip end
        -- What the transmute station charges to reconstruct a piece of this
        -- set, in crystals (itemsetcollectionsdata.lua). Nil until collected.
        local cost = CURT_CHAOTIC_CREATIA and GetItemReconstructionCurrencyOptionCost
          and safe(function() return GetItemReconstructionCurrencyOptionCost(setId, CURT_CHAOTIC_CREATIA) end, nil) or nil
        if type(cost) == "number" then entry.reconstructCost = cost end
        sets[#sets + 1] = entry
      end
      setId = safe(function() return GetNextItemSetCollectionId(setId) end, nil)
    end
  end)
  return sets
end

-- Account-wide achievements (Pithka-style). ESO achievements are account-wide.
-- We export the FULL structured record (name, description, points, completion,
-- category, content) for every Trial / Dungeon / Arena achievement — earned or
-- not — so the app's board is driven entirely by real game data and never has
-- to guess names. Iterated out of combat on logout/ReloadUI only; read-only.

-- Map ESO's localized category name to our coarse content type. We match on
-- keywords so it works regardless of exact wording ("Group Arenas", etc.).
local function classifyCategory(name)
  local n = name and name:lower() or ""
  if n:find("trial") then return "Trial" end
  if n:find("arena") then return "Arena" end
  if n:find("dungeon") then return "Dungeon" end
  return nil
end

-- Record one achievement id (deduped) into `out` with full detail.
local function recordAchievement(out, seen, id, category, content)
  if not id or id == 0 or seen[id] then return end
  seen[id] = true
  local name, description, points, completed, date = safe(function()
    local n, d, p, _, c, dt = GetAchievementInfo(id)
    return n, d, p, c, dt
  end, nil, nil, 0, false, nil)
  if not name or name == "" then return end
  -- Cross-check completion with the dedicated getter when present.
  completed = safe(function()
    if IsAchievementComplete then return IsAchievementComplete(id) == true end
    return completed == true
  end, completed == true)
  if date == "" then date = nil end
  -- GetAchievementRewardTitle returns hasRewardOfType, titleName (ESOUI API
  -- documentation). Until 0.9.65 the first return was taken for the title, so
  -- every title came out empty.
  local title = safe(function()
    if not GetAchievementRewardTitle then return nil end
    local has, t = GetAchievementRewardTitle(id)
    if type(has) == "string" then t = has end
    if has and type(t) == "string" and t ~= "" then return zo_strformat("<<1>>", t) end
    return nil
  end, nil)
  -- Whose the achievement is, in the game's own word: the account's (earned
  -- once, true on every character) or each character's own (a Maelstrom Arena
  -- clear). Nirnside must not guess this: it decides whether "done" means the
  -- account or names characters. Absent when the client cannot say.
  local persistence = safe(function()
    if not GetAchievementPersistenceLevel then return nil end
    local level = GetAchievementPersistenceLevel(id)
    if level == nil then return nil end
    if ACHIEVEMENT_PERSISTENCE_CHARACTER ~= nil and level == ACHIEVEMENT_PERSISTENCE_CHARACTER then return "character" end
    if ACHIEVEMENT_PERSISTENCE_ACCOUNT ~= nil and level == ACHIEVEMENT_PERSISTENCE_ACCOUNT then return "account" end
    return nil
  end, nil)
  out[#out + 1] = {
    id = id,
    name = zo_strformat("<<1>>", name),
    description = description and zo_strformat("<<1>>", description) or "",
    points = points or 0,
    completed = completed,
    category = category,
    content = content,
    title = title,
    date = date,
    persistence = persistence,
  }
end

-- The category listing returns only the "current" achievement in a chain (e.g.
-- the next uncompleted tier). Walk the whole line so we capture every tier
-- (base clear -> hard mode -> trifecta) with its own completion state.
local function recordLine(out, seen, listedId, category, content)
  if not listedId or listedId == 0 then return end
  local first = safe(function() return GetFirstAchievementInLine(listedId) end, 0)
  local id = (first and first ~= 0) and first or listedId
  local guard = 0
  while id and id ~= 0 and guard < 50 do
    recordAchievement(out, seen, id, category, content)
    id = safe(function() return GetNextAchievementInLine(id) end, 0)
    guard = guard + 1
  end
end

-- Pithka-tracked achievement ids (keep in sync with src/lib/game/pithka.ts).
-- Querying these directly with IsAchievementComplete is how the in-game tracker
-- works. Some achievements are each character's own: an alt that has not earned
-- one reports false. In two real saves (December 2026) the Maelstrom Arena
-- clears 1304 and 1305 are like that, and the Perfect Run 1330 is the
-- account's (true on all twenty characters of one account, on none of the
-- other's). Which is which is the game's to say: each record carries
-- GetAchievementPersistenceLevel since 0.9.65. We remember each character's
-- completions, so one that only they report is not lost when an alt logs in.
local TRACKED_ACHIEVEMENT_IDS = {
  340, 342, 343, 421, 446, 448, 449, 451, 459, 461, 463, 464,
  465, 467, 545, 678, 679, 681, 876, 878, 880, 941, 942, 1084,
  1107, 1108, 1114, 1120, 1128, 1129, 1136, 1137, 1138, 1140, 1275, 1276,
  1279, 1303, 1305, 1330, 1344, 1368, 1391, 1462, 1474, 1503, 1505, 1506,
  1507, 1508, 1523, 1524, 1525, 1526, 1549, 1552, 1553, 1554, 1556, 1559,
  1560, 1561, 1563, 1564, 1565, 1568, 1569, 1570, 1572, 1573, 1576, 1577,
  1578, 1580, 1581, 1584, 1585, 1586, 1588, 1589, 1592, 1593, 1594, 1596,
  1597, 1600, 1601, 1602, 1604, 1607, 1608, 1609, 1610, 1613, 1614, 1615,
  1617, 1620, 1621, 1622, 1623, 1626, 1627, 1628, 1629, 1632, 1633, 1634,
  1635, 1638, 1639, 1640, 1641, 1644, 1645, 1646, 1647, 1650, 1651, 1652,
  1653, 1656, 1657, 1658, 1691, 1694, 1695, 1696, 1699, 1702, 1703, 1704,
  1810, 1829, 1836, 1838, 1960, 1963, 1964, 1965, 1966, 1967, 1976, 1979,
  1980, 1981, 1982, 1983, 1991, 2075, 2077, 2079, 2085, 2086, 2087, 2102,
  2133, 2134, 2135, 2136, 2139, 2140, 2153, 2154, 2155, 2156, 2158, 2159,
  2163, 2164, 2165, 2166, 2167, 2168, 2261, 2262, 2263, 2264, 2266, 2267,
  2271, 2272, 2273, 2274, 2275, 2276, 2301, 2305, 2363, 2364, 2365, 2366,
  2368, 2372, 2384, 2395, 2416, 2417, 2418, 2419, 2421, 2422, 2426, 2427,
  2428, 2429, 2430, 2431, 2435, 2466, 2467, 2468, 2469, 2470, 2540, 2541,
  2542, 2543, 2545, 2546, 2550, 2551, 2552, 2553, 2554, 2555, 2575, 2581,
  2677, 2679, 2695, 2697, 2698, 2700, 2701, 2705, 2706, 2707, 2708, 2709,
  2710, 2734, 2736, 2737, 2739, 2740, 2746, 2755, 2824, 2828, 2832, 2833,
  2834, 2835, 2837, 2838, 2842, 2843, 2844, 2845, 2846, 2847, 2883, 2886,
  2908, 2912, 2913, 2987, 3003, 3004, 3005, 3006, 3007, 3017, 3018, 3019,
  3020, 3022, 3023, 3027, 3028, 3029, 3030, 3031, 3032, 3035, 3042, 3105,
  3107, 3108, 3110, 3111, 3115, 3117, 3118, 3119, 3120, 3153, 3154, 3224,
  3226, 3244, 3248, 3249, 3250, 3251, 3252, 3376, 3377, 3378, 3379, 3380,
  3381, 3391, 3395, 3396, 3397, 3398, 3399, 3400, 3410, 3469, 3470, 3471,
  3472, 3473, 3474, 3484, 3530, 3531, 3532, 3533, 3534, 3535, 3538, 3560,
  3564, 3565, 3566, 3567, 3568, 3811, 3812, 3813, 3814, 3815, 3816, 3826,
  3852, 3853, 3854, 3855, 3856, 3857, 3867, 4015, 4019, 4020, 4021, 4022,
  4023, 4110, 4111, 4112, 4113, 4114, 4115, 4120, 4129, 4130, 4131, 4132,
  4133, 4134, 4139, 4268, 4272, 4273, 4274, 4275, 4276, 4312, 4313, 4314,
  4315, 4316, 4317, 4327, 4335, 4336, 4337, 4338, 4339, 4340, 4350, 4485,
  4517
}

-- An achievement that is each character's own (the Maelstrom Arena clears
-- 1304 and 1305; see the note above) is false on a character that has not
-- earned it, even if another on the account has. We keep an id list for each
-- character and union them, so the account's list still holds it when an alt
-- logs in.
local function collectIdsFromTable(t, done)
  if type(t) ~= "table" then return end
  for k, v in pairs(t) do
    if type(v) == "number" and v > 0 then
      done[v] = true
    elseif (v == true or v == 1) and type(k) == "number" and k > 0 then
      done[k] = true
    elseif type(v) == "string" then
      local n = tonumber(v)
      if n and n > 0 then done[n] = true end
    elseif type(k) == "string" then
      local n = tonumber(k)
      if n and n > 0 and (v == true or v == 1) then done[n] = true end
    end
  end
end

local function idsToSet(done)
  local set = {}
  for id, v in pairs(done) do
    if type(id) == "number" and id > 0 and v then set[id] = true end
  end
  return set
end

local function gatherLiveCompletedIds()
  local mine = {}
  safe(function()
    if not IsAchievementComplete then return end
    for i = 1, #TRACKED_ACHIEVEMENT_IDS do
      local id = TRACKED_ACHIEVEMENT_IDS[i]
      if safe(function() return IsAchievementComplete(id) end, false) then mine[id] = true end
    end
    if not GetNumAchievementCategories then return end
    local function scanId(id)
      if not id or id == 0 then return end
      local first = safe(function() return GetFirstAchievementInLine(id) end, 0)
      local cur = (first and first ~= 0) and first or id
      local guard = 0
      while cur and cur ~= 0 and guard < 60 do
        if safe(function() return IsAchievementComplete(cur) end, false) then mine[cur] = true end
        cur = safe(function() return GetNextAchievementInLine(cur) end, 0)
        guard = guard + 1
      end
    end
    local numCats = GetNumAchievementCategories()
    for c = 1, numCats do
      local _, numSub, numAch = GetAchievementCategoryInfo(c)
      for a = 1, (numAch or 0) do
        scanId(safe(function() return GetAchievementId(c, nil, a) end, 0))
      end
      for s = 1, (numSub or 0) do
        local _, subNumAch = GetAchievementSubCategoryInfo(c, s)
        for a = 1, (subNumAch or 0) do
          scanId(safe(function() return GetAchievementId(c, s, a) end, 0))
        end
      end
    end
  end)
  return mine
end

local function gatherCompletedAchievementIds(charId, records)
  local live = gatherLiveCompletedIds()
  sv.characterCompletedIds = sv.characterCompletedIds or {}
  if charId and charId ~= "" then
    -- Never shrink this toon's list. MSA is character-bound; if we once saw
    -- 1305 here, keep it even if this pass misses it.
    local mine = {}
    collectIdsFromTable(sv.characterCompletedIds[charId], mine)
    collectIdsFromTable(live, mine)
    sv.characterCompletedIds[charId] = idsToSet(mine)
  end
  local done = {}
  -- Keep previously written account ids (pairs, not ipairs: ZO_SavedVars
  -- proxies often skip ipairs).
  collectIdsFromTable(sv.completedAchievementIds, done)
  collectIdsFromTable(live, done)
  if type(sv.characterCompletedIds) == "table" then
    for _, set in pairs(sv.characterCompletedIds) do
      collectIdsFromTable(set, done)
    end
  end
  if type(records) == "table" then
    for _, rec in pairs(records) do
      if type(rec) == "table" and rec.completed and type(rec.id) == "number" and rec.id > 0 then
        done[rec.id] = true
      end
    end
  end
  return idsToSet(done)
end

local function gatherAchievements()
  local out = {}
  local seen = {}
  safe(function()
    local numCats = GetNumAchievementCategories()
    for c = 1, numCats do
      local catName, numSubCats, numAch = GetAchievementCategoryInfo(c)
      local category = classifyCategory(catName and zo_strformat("<<1>>", catName) or "")
      if category then
        local catLabel = zo_strformat("<<1>>", catName)
        -- Top-level achievements (no subcategory).
        for a = 1, (numAch or 0) do
          local id = safe(function() return GetAchievementId(c, nil, a) end, 0)
          recordLine(out, seen, id, category, catLabel)
        end
        -- Subcategories are the individual dungeons / trials / arenas.
        for s = 1, (numSubCats or 0) do
          local subName, subNumAch = GetAchievementSubCategoryInfo(c, s)
          local content = (subName and subName ~= "") and zo_strformat("<<1>>", subName) or catLabel
          for a = 1, (subNumAch or 0) do
            local id = safe(function() return GetAchievementId(c, s, a) end, 0)
            recordLine(out, seen, id, category, content)
          end
        end
      end
    end
  end)
  -- Legacy earned-names list, derived so older importers still work.
  local names = {}
  for _, r in ipairs(out) do
    if r.completed then names[#names + 1] = r.name end
  end
  return out, names
end

----------------------------------------------------------------------
-- One book for the account
----------------------------------------------------------------------
-- Every character used to carry the game's whole recipe book (some 4,000
-- recipes) and every motif chapter, each with a "known" flag: twenty
-- characters made about 50 of a save's 88 MB, nearly all of it the same
-- names twenty times. A save that large takes seconds to write at logout,
-- and a game closed in those seconds leaves the file cut short.
--
-- Now the account keeps each book once (sv.recipeBook, sv.motifBook), and
-- a character keeps only what it knows: the result item ids of its
-- recipes, the names of the motif styles its Lore Library lists (a
-- character can list a collection others do not), and the book ids of the
-- chapters it has read. The app puts the two back together.
--
-- Nothing is dropped on trust. A character's lists are given up only after
-- they have been checked, entry by entry, against the book; a character
-- saved on another patch, whose lists do not match, keeps them as they are
-- until its next login.

-- The recipe book as the game lists it now, from one character's full
-- lists. Ingredients are named only to a character who knows the recipe,
-- so those already learned are carried over.
function Readers.recipeBookFrom(lists, before)
  local had = {}
  for _, list in ipairs(type(before) == "table" and before or {}) do
    for _, r in ipairs(type(list) == "table" and type(list.recipes) == "table" and list.recipes or {}) do
      if type(r) == "table" and r.resultItemId and r.ingredients then had[r.resultItemId] = r.ingredients end
    end
  end
  local book = {}
  for _, list in ipairs(lists) do
    local recipes = {}
    for _, r in ipairs(list.recipes or {}) do
      recipes[#recipes + 1] = {
        name = r.name,
        quality = r.quality,
        resultItemId = r.resultItemId,
        ingredients = r.ingredients or (r.resultItemId and had[r.resultItemId]) or nil,
      }
    end
    book[#book + 1] = { name = list.name, kind = list.kind, recipes = recipes }
  end
  return book
end

-- Give up a character's full recipe lists for the ids it knows, if the
-- lists are the book's: the same lists, the same recipes in the same order.
function Readers.compactRecipes(c, book)
  local lists = c.recipeLists
  if type(lists) ~= "table" or #lists == 0 or type(book) ~= "table" or #lists ~= #book then return end
  local known = {}
  for i, list in ipairs(lists) do
    local b = book[i]
    if type(list) ~= "table" or type(list.recipes) ~= "table" or type(b) ~= "table" or type(b.recipes) ~= "table" then return end
    if list.name ~= b.name or #list.recipes ~= #b.recipes then return end
    for j, r in ipairs(list.recipes) do
      local br = b.recipes[j]
      if type(r) ~= "table" or type(br) ~= "table" or type(r.resultItemId) ~= "number" or r.resultItemId ~= br.resultItemId then return end
      if r.known then known[#known + 1] = r.resultItemId end
    end
  end
  -- They match. What this character was told about ingredients goes to the book.
  for i, list in ipairs(lists) do
    for j, r in ipairs(list.recipes) do
      local br = book[i].recipes[j]
      if r.ingredients and not br.ingredients then br.ingredients = r.ingredients end
    end
  end
  c.recipesKnown = known
  c.recipeLists = nil
end

-- Add a character's motif styles to the book, by name. `replace`: the
-- styles were just read from the game, so they stand in for the book's.
function Readers.motifBookWith(book, styles, replace)
  book = type(book) == "table" and book or {}
  local at = {}
  for i, s in ipairs(book) do if type(s) == "table" and s.name then at[s.name] = i end end
  for _, m in ipairs(styles) do
    if type(m) == "table" and type(m.name) == "string" and type(m.chapters) == "table" and (replace or not at[m.name]) then
      local chapters = {}
      for _, ch in ipairs(m.chapters) do chapters[#chapters + 1] = { name = ch.name, bookId = ch.bookId } end
      local entry = { name = m.name, chapters = chapters }
      if at[m.name] then book[at[m.name]] = entry else book[#book + 1] = entry; at[m.name] = #book end
    end
  end
  return book
end

-- Give up a character's full motif list for the styles it lists and the
-- chapters it has read, if the book holds each style as this character has it.
function Readers.compactMotifs(c)
  local styles = c.motifs
  if type(styles) ~= "table" or #styles == 0 then return end
  for _, m in ipairs(styles) do
    if type(m) ~= "table" or type(m.name) ~= "string" or type(m.chapters) ~= "table" then return end
    for _, ch in ipairs(m.chapters) do
      if type(ch) ~= "table" or type(ch.bookId) ~= "number" then return end
    end
  end
  sv.motifBook = Readers.motifBookWith(sv.motifBook, styles, false)
  local at = {}
  for i, s in ipairs(sv.motifBook) do at[s.name] = i end
  local names, known, listed = {}, {}, {}
  for _, m in ipairs(styles) do
    local b = sv.motifBook[at[m.name]]
    if not b or listed[m.name] or #b.chapters ~= #m.chapters then return end
    listed[m.name] = true
    for j, ch in ipairs(m.chapters) do
      if b.chapters[j].bookId ~= ch.bookId then return end
      if ch.known then known[#known + 1] = ch.bookId end
    end
    names[#names + 1] = m.name
  end
  c.motifStyles = names
  c.motifsKnown = known
  c.motifs = nil
end

-- After the character logged in has been read in full: bring the books up
-- to date from it, then compact every character that matches them. Only
-- tables in memory are walked; the game is not asked anything.
function Readers.shareBooks(currentId)
  if type(sv.characters) ~= "table" then return end
  for _, c in ipairs(sv.characters) do
    if type(c) == "table" and tostring(c.id) == tostring(currentId) then
      if type(c.recipeLists) == "table" and #c.recipeLists > 0 then
        sv.recipeBook = Readers.recipeBookFrom(c.recipeLists, sv.recipeBook)
      end
      if type(c.motifs) == "table" and #c.motifs > 0 then
        sv.motifBook = Readers.motifBookWith(sv.motifBook, c.motifs, true)
      end
    end
  end
  for _, c in ipairs(sv.characters) do
    if type(c) == "table" then
      safe(function() Readers.compactRecipes(c, sv.recipeBook) end)
      safe(function() Readers.compactMotifs(c) end)
    end
  end
end

----------------------------------------------------------------------
-- Snapshot orchestration
----------------------------------------------------------------------

local function upsertById(list, char)
  for i, existing in ipairs(list) do
    if existing.id == char.id then
      list[i] = char
      return
    end
  end
  list[#list + 1] = char
end

local function upsertCharacter(char)
  sv.characters = sv.characters or {}
  upsertById(sv.characters, char)
end

-- Live account roster from the game. Returns nil if the API looks unusable, so
-- we never archive everyone by accident.
local function collectLiveRoster()
  local okN, n = pcall(GetNumCharacters)
  if not okN or type(n) ~= "number" or n < 1 then return nil end

  local byId = {}
  local rows = {}
  for i = 1, n do
    local packed = { pcall(GetCharacterInfo, i) }
    if packed[1] then
      local name = packed[2]
      local formattedName = name and zo_strformat("<<1>>", name) or name
      local ids = {}
      for k = 3, #packed do
        local v = packed[k]
        if type(v) == "string" and v ~= "" then
          ids[v] = true
          local formatted = zo_strformat("<<1>>", v)
          if formatted then ids[formatted] = true end
        elseif type(v) == "number" and v > 1000 then
          ids[tostring(v)] = true
        end
      end
      local row = { name = formattedName, ids = ids, raw = packed }
      rows[#rows + 1] = row
      for id in pairs(ids) do byId[id] = row end
      if formattedName then byId["name:" .. formattedName] = row end
    end
  end

  local me = safe(function() return zo_strformat("<<1>>", GetCurrentCharacterId()) end, nil)
  if me and not byId[me] then
    return nil
  end
  return { rows = rows, byId = byId }
end

local function pickLiveId(row)
  local best = nil
  for id in pairs(row.ids) do
    if id ~= row.name and #tostring(id) >= 6 then
      if not best or #tostring(id) > #tostring(best) then best = id end
    end
  end
  return best or row.name
end

local function stubFromLive(row)
  local packed = row.raw
  local gender, f4, f5, f6 = packed[3], packed[5], packed[6], packed[7]
  local class, race = "Unknown", "Unknown"
  local allianceVal = f6
  if type(f4) == "number" and type(f5) == "number" then
    class = safe(function() return zo_strformat("<<1>>", GetClassName(gender, f4)) end, "Unknown")
    race = safe(function() return zo_strformat("<<1>>", GetRaceName(gender, f5)) end, "Unknown")
  elseif type(packed[5]) == "number" and type(packed[6]) == "string" then
    -- Character-select shape: name, gender, level, championPoints, class, race, alliance, id
    class = zo_strformat("<<1>>", packed[6])
    race = type(packed[7]) == "string" and zo_strformat("<<1>>", packed[7]) or "Unknown"
    allianceVal = packed[8]
  end
  local level = type(packed[4]) == "number" and packed[4] or 1
  return {
    id = pickLiveId(row),
    name = row.name,
    class = class ~= "" and class or "Unknown",
    race = race ~= "" and race or "Unknown",
    alliance = ALLIANCE[allianceVal] or "Aldmeri Dominion",
    gender = nil,
    level = level,
    championPoints = 0,
    mundus = nil,
    attributes = {},
    vampire = { isVampire = false, stage = 0 },
    werewolf = { isWerewolf = false },
    classMastery = false,
    skillLines = {},
    champion = {},
    equipped = {},
    companions = {},
    scribingScripts = {},
    research = { crafts = {} },
    motifs = {},
    recipeLists = {},
    lastSeen = nil,
    gold = 0,
    telVar = 0,
    archivedAt = nil,
  }
end

-- The game's own character id: a long run of digits. Entries from very old
-- saves have the name there instead.
local function hasGameId(id)
  return type(id) == "string" and id:match("^%d%d%d%d%d%d+$") ~= nil
end

-- Is this saved character still on the account? By the game's id when the
-- entry has one. A name is no proof: delete a character, make a new one with
-- the same name, and the name is on the list again while the old character is
-- gone. So the name stands in only for old entries that have no id.
local function isLiveCharacter(char, live)
  local id = char.id ~= nil and tostring(char.id) or nil
  if id and live.byId[id] then return true end
  if hasGameId(id) then return false end
  if char.name and live.byId["name:" .. char.name] then return true end
  return false
end

-- Move deleted toons to archive; add never-logged stubs so the roster matches ESO.
local function syncRosterWithGame()
  local live = collectLiveRoster()
  if not live then return end

  sv.characters = sv.characters or {}
  sv.archivedCharacters = sv.archivedCharacters or {}

  local roster = {}
  for _, char in ipairs(sv.characters) do
    if isLiveCharacter(char, live) then
      char.archivedAt = nil
      roster[#roster + 1] = char
    else
      char.archivedAt = char.archivedAt or GetTimeStamp()
      upsertById(sv.archivedCharacters, char)
    end
  end

  -- A deleted toon that was already archived stays archived.
  -- If they somehow exist again (same id), pull them back.
  local stillArchived = {}
  for _, char in ipairs(sv.archivedCharacters) do
    if isLiveCharacter(char, live) then
      char.archivedAt = nil
      upsertById(roster, char)
    else
      stillArchived[#stillArchived + 1] = char
    end
  end
  sv.archivedCharacters = stillArchived

  local onRoster = {}
  for _, char in ipairs(roster) do
    onRoster[char.id] = true
    if char.name then onRoster["name:" .. char.name] = true end
  end
  for _, row in ipairs(live.rows) do
    local id = pickLiveId(row)
    if not onRoster[id] and not (row.name and onRoster["name:" .. row.name]) then
      roster[#roster + 1] = stubFromLive(row)
    end
  end

  sv.characters = roster

  -- A deleted character's bags are gone from the game too. Items are kept per
  -- owner between logouts, so drop the ones whose owner is no longer on the
  -- game's list: by the owner's id when the item has one (a new character may
  -- carry a deleted one's name), by name only for old items without an id.
  local keptItems = {}
  for _, it in ipairs(sv.items or {}) do
    local live_
    if it.ownerCharacterId ~= nil then
      live_ = live.byId[tostring(it.ownerCharacterId)] ~= nil or onRoster[it.ownerCharacterId] == true
    elseif it.ownerCharacter then
      live_ = onRoster["name:" .. it.ownerCharacter] == true
    else
      live_ = true
    end
    if live_ then keptItems[#keptItems + 1] = it end
  end
  sv.items = keptItems
end

local function totalLiveGold()
  local total = 0
  for _, c in ipairs(sv.characters or {}) do
    total = total + (c.gold or 0)
  end
  local bank = (sv.currencies and sv.currencies.bankGold) or 0
  return total + bank
end

local function totalLiveTelVar()
  local total = 0
  for _, c in ipairs(sv.characters or {}) do
    total = total + (c.telVar or 0)
  end
  return total
end

-- Mythic antiquity sets. Each mythic is a set of leads (five, in the live
-- game). Names, recovered state, and the scrying zone come from the client
-- API, so a new mythic appears after the patch and the next logout.
-- The drop-site sentence the codex never shows is not invented here.
local function gatherMythics()
  if type(GetNextAntiquityId) ~= "function" or type(GetAntiquitySetId) ~= "function" then
    return {}
  end
  local mythicQuality = ITEM_DISPLAY_QUALITY_MYTHIC_OVERRIDE
  if type(mythicQuality) ~= "number" then return {} end

  local sets = {}
  local id = GetNextAntiquityId()
  local guard = 0
  while id and guard < 20000 do
    guard = guard + 1
    local current = id
    id = GetNextAntiquityId(id)
    safe(function()
    local setId = GetAntiquitySetId(current)
    if setId and setId ~= 0 and GetAntiquitySetQuality(setId) == mythicQuality then
      local set = sets[setId]
      if not set then
        set = {
          setId = setId,
          name = zo_strformat("<<1>>", GetAntiquitySetName(setId) or ""),
          icon = normIcon(GetAntiquitySetIcon(setId)),
          collected = false,
          leads = {},
        }
        sets[setId] = set
      end
      local recovered = (GetNumAntiquitiesRecovered(current) or 0) > 0
      local hasLead = DoesAntiquityHaveLead(current) and true or false
      local zone = nil
      if hasLead then
        local zoneId = GetAntiquityZoneId(current)
        if zoneId and zoneId ~= 0 then
          zone = zo_strformat("<<1>>", GetZoneNameById(zoneId) or "")
          if zone == "" then zone = nil end
        end
      end
      set.leads[#set.leads + 1] = {
        antiquityId = current,
        name = zo_strformat("<<1>>", GetAntiquityName(current) or ""),
        icon = normIcon(GetAntiquityIcon(current)),
        recovered = recovered,
        hasLead = hasLead,
        zone = zone,
      }
    end
    end)
  end

  local out = {}
  for _, set in pairs(sets) do
    local all = #set.leads > 0
    for _, lead in ipairs(set.leads) do
      if not lead.recovered then all = false end
    end
    set.collected = all
    table.sort(set.leads, function(a, b) return (a.name or "") < (b.name or "") end)
    out[#out + 1] = set
  end
  table.sort(out, function(a, b) return (a.name or "") < (b.name or "") end)
  return out
end

local function takeSnapshot(reason)
  if not sv then return end
  if IsUnitInCombat("player") then
    d("[Nirnside] In combat — snapshot skipped.")
    return
  end

  local charName = safe(function() return zo_strformat("<<1>>", GetUnitName("player")) end, "Unknown")
  local charId = safe(function() return zo_strformat("<<1>>", GetCurrentCharacterId()) end, charName)

  sv.displayName = safe(function() return GetDisplayName() end, "@unknown")
  sv.region      = safe(function() return (GetWorldName() == "NA Megaserver") and "NA" or "EU" end, "EU")
  sv.apiVersion  = safe(function() return GetAPIVersion() end, 0)
  sv.esoPlus     = safe(function() return IsESOPlusSubscriber() end, false)
  sv.lastSnapshot = GetTimeStamp()
  sv.currencies  = gatherCurrencies()
  -- After the wallet: the currency caps use the types it found.
  sv.rules = safe(function() return gatherRules(sv.rules) end, sv.rules)
  sv.guilds      = gatherGuilds()

  -- Account-wide bags + this character's bags in one pass.
  sv.items = sv.items or {}
  -- Rebuild: drop account bags + this character's items, then re-add fresh.
  local kept = {}
  for _, it in ipairs(sv.items) do
    local isAccountBag = it.location == "bank" or it.location == "subscriberBank" or it.location == "craftBag"
    local mine = (it.ownerCharacterId and it.ownerCharacterId == charId)
      or (not it.ownerCharacterId and it.ownerCharacter == charName)
    if not isAccountBag and not mine then
      kept[#kept + 1] = it
    end
  end
  local fresh = gatherItems(charName, charId)
  for _, it in ipairs(fresh) do kept[#kept + 1] = it end
  sv.items = kept

  sv.stickerbook = gatherStickerbook()
  local achRecords, achNames = gatherAchievements()
  sv.achievementRecords = achRecords
  sv.achievements = achNames
  sv.completedAchievementIds = gatherCompletedAchievementIds(charId, achRecords)
  sv.houses = gatherHouses()
  sv.mythics = safe(function() return gatherMythics() end, {})
  sv.outfitStyles = safe(function() return gatherOutfitStyles() end, {})
  sv.companions = safe(function() return gatherCompanions(sv.companions) end, sv.companions or {})
  sv.keepsakes = safe(Readers.gatherKeepsakes, sv.keepsakes or {})
  sv.collectibles = safe(Readers.gatherCollectibles, sv.collectibles)
  -- 0.9.52 and 0.9.53 saved Crown Crates here. The game names no real season
  -- to an addon (a placeholder came back), so the read is gone; drop what it left.
  sv.crownCrates = nil
  sv.bankCurrencies = safe(function() return Readers.bankWallet() end, sv.bankCurrencies)
  sv.bankSpace = safe(function()
    local bank, plus = bagSpace(BAG_BANK), bagSpace(BAG_SUBSCRIBER_BANK)
    if not bank then return nil end
    return { used = bank.used + (plus and plus.used or 0), size = bank.size + (plus and plus.size or 0) }
  end, nil)

  upsertCharacter(gatherCharacter())
  -- The game's skyshard list, read while building the character's row.
  if type(Readers.skyshardList) == "table" and #Readers.skyshardList > 0 then sv.skyshards = Readers.skyshardList end
  syncRosterWithGame()
  -- Recipes and motifs: one book for the account, each character its own knowledge.
  safe(function() Readers.shareBooks(charId) end)
  -- Account gold / Tel Var are live wallets (+ bank for gold), never last logout.
  sv.gold = totalLiveGold()
  sv.currencies = sv.currencies or {}
  sv.currencies.telVar = totalLiveTelVar()

  -- Logout / ReloadUI / Quit hooks run *before* the game writes SavedVariables,
  -- so those captures land on disk in the same action. A manual/keybind capture
  -- stays in memory until the next logout or ReloadUI.
  if reason == "manual" or reason == "keybind" then
    d("[Nirnside] Snapshot saved. Log out or /reloadui to write it to disk, then open the Nirnside app (github.com/NemerK/nirnside).")
  end
end

----------------------------------------------------------------------
-- Lifecycle
----------------------------------------------------------------------

-- Called from Bindings.xml (must be global).
function Nirnside_TakeSnapshot()
  safe(function() takeSnapshot("keybind") end)
end

local function hookUnload(fnName, reason)
  if type(ZO_PreHook) ~= "function" then return end
  ZO_PreHook(fnName, function()
    safe(function() takeSnapshot(reason) end)
  end)
end

-- Where the app is, for a player who got this addon by itself (ESOUI, Minion)
-- and does not know there is one. Said once for an account, in chat, the first
-- time a character is in the world after installing; never again.
--
-- EVENT_PLAYER_ACTIVATED is used for this one thing only: chat is ready by
-- then. It reads nothing and takes no snapshot (see the rule in onAddOnLoaded),
-- and the handler takes itself off the event the first time it runs.
-- (Hung on the global the keybind already needs: this file's main chunk is at
-- Lua's limit of 200 locals.)
function Nirnside_OfferAppOnce()
  if not sv or sv.appHintShown then return end
  local event = ADDON_NAME .. "AppHint"
  EVENT_MANAGER:RegisterForEvent(event, EVENT_PLAYER_ACTIVATED, function()
    EVENT_MANAGER:UnregisterForEvent(event, EVENT_PLAYER_ACTIVATED)
    safe(function()
      if sv.appHintShown then return end
      sv.appHintShown = true
      local text = "[Nirnside] Snapshot saves your account when you log out, for the Nirnside app to show outside the game. The app is free: github.com/NemerK/nirnside (Windows: Nirnside.exe). This is said once."
      if CHAT_ROUTER and type(CHAT_ROUTER.AddSystemMessage) == "function" then
        CHAT_ROUTER:AddSystemMessage(text)
      elseif type(d) == "function" then
        d(text)
      end
    end)
  end)
end

-- Whether the plan is drawn in the Skills window (PlanMarks.lua): kept with
-- the account's data, off until the player turns it on with /nirnplan.
-- Called with true or false it sets the answer; it always returns it.
function Nirnside_PlanSetting(value)
  if not sv then return false end
  if value ~= nil then sv.planMarks = (value == true) end
  return sv.planMarks == true
end

local function onAddOnLoaded(_, name)
  if name ~= ADDON_NAME then return end
  EVENT_MANAGER:UnregisterForEvent(ADDON_NAME, EVENT_ADD_ON_LOADED)

  -- Account-wide store. Defaults are empty; snapshots fill them in.
  sv = ZO_SavedVars:NewAccountWide("NirnsideData", 1, nil, {
    displayName = "@unknown",
    region = "EU",
    apiVersion = 0,
    esoPlus = false,
    lastSnapshot = 0,
    gold = 0,
    currencies = {},
    guilds = {},
    items = {},
    characters = {},
    archivedCharacters = {},
    stickerbook = {},
    achievements = {},
    achievementRecords = {},
    completedAchievementIds = {},
    characterCompletedIds = {},
    houses = {},
    mythics = {},
    outfitStyles = {},
    dailyFlags = {},
  })

  safe(Nirnside_OfferAppOnce)

  -- Do not use EVENT_PLAYER_ACTIVATED for a snapshot: its `initial` flag is true
  -- on login *and* on every zone/instance load screen, which is exactly the
  -- hitch we must avoid.
  hookUnload("ReloadUI", "reloadui")
  hookUnload("Logout", "logout")
  hookUnload("Quit", "quit")

  -- Flag-only: a completed writ/pledge must survive leaving the journal.
  -- Writes a table entry; never scans bags or snapshots. Allowed in combat.
  EVENT_MANAGER:RegisterForEvent(ADDON_NAME, EVENT_QUEST_COMPLETE, onQuestComplete)
  EVENT_MANAGER:RegisterForEvent(ADDON_NAME, EVENT_QUEST_REMOVED, onQuestRemoved)
  EVENT_MANAGER:RegisterForEvent(ADDON_NAME, EVENT_QUEST_ADDED, onQuestAdded)
  if EVENT_QUEST_CONDITION_COUNTER_CHANGED then
    EVENT_MANAGER:RegisterForEvent(ADDON_NAME, EVENT_QUEST_CONDITION_COUNTER_CHANGED, onQuestCondition)
  end
  if EVENT_QUEST_ADVANCED then
    EVENT_MANAGER:RegisterForEvent(ADDON_NAME, EVENT_QUEST_ADVANCED, onQuestAdvanced)
  end

  SLASH_COMMANDS["/nirnside"] = function() safe(function() takeSnapshot("manual") end) end
end

EVENT_MANAGER:RegisterForEvent(ADDON_NAME, EVENT_ADD_ON_LOADED, onAddOnLoaded)
