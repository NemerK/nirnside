--[[
  Nirnside Catalog
  ================
  OPT-IN scanner that exports the live, in-game catalog (the authoritative,
  in-game-verified source) for the Nirnside encyclopedia. Design rules
  (see .cursor/rules/nirnside.mdc):

    * OPT-IN ONLY. Runs solely via the manual /nirncatalog command. There is no
      automatic trigger, no login hook, no timer.
    * NEVER during combat, and intended to be run while AFK (it walks large game
      tables). Refuses to run in combat.
    * NEVER throws: every step is pcall-guarded, so a bad API degrades to empty.
    * Reads only. Writes NirnsideCatalog SavedVariables, which the app imports
      and treats as source = "ingame" (overrides bundled reference data field by
      field; fields it cannot fill keep the reference values).

  Output shape matches CatalogBundle in src/lib/catalog/schema.ts.
]]--

local ADDON_NAME = "NirnsideCatalog"
local sv

local function packReturns(...)
  return { n = select("#", ...), ... }
end

-- Keep every return. Set info and bonus lines are later returns; a single
-- `local ok, result = pcall(fn)` would drop them.
local function safe(fn, fallback)
  local packed = packReturns(pcall(fn))
  if not packed[1] then return fallback end
  return unpack(packed, 2, packed.n)
end

-- The game's own bonus lines for one set, from its first collection piece.
local function setBonusesFromId(setId)
  if not GetItemLinkSetBonusInfo or not GetItemSetCollectionPieceInfo then return nil, nil end
  if not GetItemSetCollectionPieceItemLink then return nil, nil end
  local pieceId = safe(function() return GetItemSetCollectionPieceInfo(setId, 1) end, nil)
  if not pieceId then return nil, nil end
  local link = safe(function() return GetItemSetCollectionPieceItemLink(pieceId, LINK_STYLE_DEFAULT) end, nil)
  if not link or link == "" then
    link = safe(function() return GetItemSetCollectionPieceItemLink(pieceId) end, nil)
  end
  if not link or link == "" then return nil, nil end
  local hasSet, _, numBonuses, _, maxEquipped = safe(function()
    return GetItemLinkSetInfo(link, false)
  end, false)
  if not hasSet then return nil, nil end
  local bonuses = {}
  for i = 1, (tonumber(numBonuses) or 0) do
    -- The third return marks the perfected line, which only perfected pieces count toward.
    local numRequired, description, isPerfected = safe(function()
      return GetItemLinkSetBonusInfo(link, false, i)
    end, nil)
    if type(description) == "string" and description ~= "" then
      description = zo_strformat("<<1>>", description)
      local pieces = tonumber(numRequired) or i
      if pieces < 1 then pieces = i end
      if pieces > 12 then pieces = 12 end
      if description ~= "" then
        bonuses[#bonuses + 1] = { pieces = pieces, text = description, perfected = isPerfected == true or nil }
      end
    end
  end
  local maxEquip = tonumber(maxEquipped)
  if not maxEquip or maxEquip < 1 or maxEquip > 12 then maxEquip = nil end
  if #bonuses == 0 then bonuses = nil end
  return bonuses, maxEquip
end

-- Ids: lowercase, apostrophes dropped, other runs of non-letters a hyphen.
-- The app files every row by the same rule (src/lib/game/catalog-ids.ts).
local function slug(s)
  s = zo_strformat("<<1>>", s or "")
  s = s:gsub("'", ""):gsub("\226\128\153", "")
  s = s:lower():gsub("[^%w]+", "-"):gsub("^-+", ""):gsub("-+$", "")
  return s
end

-- Skill-line ids in the seed drop apostrophes (line-dawns-wrath). The general
-- slug keeps them as hyphens, which would file a second copy with no class.
local function lineSlug(s)
  return slug(s)
end

-- Normalize an in-game .dds texture path to the plain path the app resolves
-- against the icon CDN (e.g. "/esoui/art/icons/ability_x.dds").
local function normIcon(path)
  if not path or path == "" then return nil end
  path = path:gsub("\\", "/")
  return path
end

----------------------------------------------------------------------
-- Champion Points (accurate: names, descriptions, type, max points)
----------------------------------------------------------------------
local function gatherCP()
  local out = {}
  safe(function()
    local numDisc = GetNumChampionDisciplines()
    for d = 1, numDisc do
      -- The game names a constellation by its id but lists its stars by its
      -- position. Passing the id to both filed every star under another
      -- constellation (before 0.2.7); the snapshot addon always used the position.
      local discId = GetChampionDisciplineId(d)
      local discName = zo_strformat("<<1>>", GetChampionDisciplineName(discId))
      local numSkills = GetNumChampionDisciplineSkills(d)
      for s = 1, numSkills do
        local skillId = GetChampionSkillId(d, s)
        local name = safe(function() return zo_strformat("<<1>>", GetChampionSkillName(skillId)) end, nil)
        if name and name ~= "" then
          -- Ask the game whether the star's type can be slotted, as the snapshot
          -- addon does. Before 0.2.7 this compared against a constant ESO doesn't
          -- define, so every star was stored as passive.
          local kind = safe(function()
            if type(IsChampionSkillClusterRoot) == "function" and IsChampionSkillClusterRoot(skillId) then
              return "cluster"
            end
            if type(CanChampionSkillTypeBeSlotted) == "function"
              and CanChampionSkillTypeBeSlotted(GetChampionSkillType(skillId)) then
              return "slottable"
            end
            return "passive"
          end, "passive")
          out[#out + 1] = {
            -- A star's name is unique in the game; its constellation is a fact about it.
            id = "cp-" .. slug(name),
            name = name,
            category = discName,
            type = kind,
            description = safe(function() return zo_strformat("<<1>>", GetChampionSkillDescription(skillId)) end, ""),
            maxPoints = safe(function() return GetChampionSkillMaxPoints(skillId) end, 50) or 50,
            icon = safe(function()
              return GetChampionSkillIcon and normIcon(GetChampionSkillIcon(skillId)) or nil
            end, nil),
            source = "ingame",
          }
        end
      end
    end
  end)
  return out
end

----------------------------------------------------------------------
-- Skill lines + abilities (names, descriptions, morphs)
----------------------------------------------------------------------
-- Vengeance is a separate Cyrodiil ruleset. Those lines are not the live catalog.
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

-- The class a class skill line belongs to, as the game names it: the player's
-- class for their own lines, else the class id the game gives the line. Nil
-- when this client offers neither; the app then keeps the class it already knows.
local function classOfSkillLine(skillType, lineIndex)
  local data = safe(function()
    if not SKILLS_DATA_MANAGER or not SKILLS_DATA_MANAGER.GetSkillLineDataByIndices then return nil end
    return SKILLS_DATA_MANAGER:GetSkillLineDataByIndices(skillType, lineIndex)
  end, nil)
  if not data or type(data.IsClassSkillLine) ~= "function" or not data:IsClassSkillLine() then return nil end
  if type(data.IsPlayerClassSkillLine) == "function" and data:IsPlayerClassSkillLine() then
    local own = safe(function() return zo_strformat("<<1>>", GetUnitClass("player")) end, nil)
    if own and own ~= "" then return own end
  end
  local classId = safe(function()
    if type(data.GetClassId) == "function" then return data:GetClassId() end
    local skillLineId = select(4, GetSkillLineInfo(skillType, lineIndex))
    if type(GetSkillLineClassId) == "function" and skillLineId then return GetSkillLineClassId(skillLineId) end
    return nil
  end, nil)
  if type(classId) ~= "number" or classId <= 0 or type(GetClassName) ~= "function" then return nil end
  local name = safe(function() return zo_strformat("<<1>>", GetClassName(GENDER_MALE, classId)) end, nil)
  return name ~= "" and name or nil
end

local function gatherSkills()
  local lines, skills = {}, {}
  -- A line's last rank. GetSkillLineRankXPExtents answers for every rank
  -- that has a next one and returns nil at the last rank (the skill XP bar
  -- has nothing to fill there: playerprogressbar.lua, GetLevelSize). So the
  -- last rank is one past the highest rank it answers for. Counting only
  -- the answered ranks (0.2.10 to 0.2.12) came out one short: 49, not 50.
  local function lineLastRank(skillType, lineIndex)
    if not GetSkillLineRankXPExtents then return nil end
    local answered = nil
    for r = 1, 100 do
      local startXP = safe(function() return (GetSkillLineRankXPExtents(skillType, lineIndex, r)) end, nil)
      if startXP == nil then break end
      answered = r
    end
    return answered and (answered + 1) or nil
  end
  safe(function()
    local numTypes = GetNumSkillTypes()
    for skillType = 1, numTypes do
      local numLines = GetNumSkillLines(skillType)
      for lineIndex = 1, numLines do
        local lineName = zo_strformat("<<1>>", GetSkillLineInfo(skillType, lineIndex))
        if lineName and lineName ~= "" and not isVengeanceLine(skillType, lineIndex, lineName) then
          local className = classOfSkillLine(skillType, lineIndex)
          local lineId = "line-" .. lineSlug(lineName)
          -- Class Mastery is one tree per class under one name; its id carries the class.
          if lineId == "line-class-mastery" and className then lineId = lineId .. "-" .. slug(className) end
          local line = {
            id = lineId,
            name = lineName,
            category = safe(function() return zo_strformat("<<1>>", GetString("SI_SKILLTYPE", skillType)) end, "Skill"),
            className = className,
            icon = nil,
            source = "ingame",
          }
          -- Class Mastery is points, not ranks. `lastRank` marks the number
          -- as the game's: shipped reference rows only have `maxRank`.
          if lineId:sub(1, 18) ~= "line-class-mastery" then
            line.lastRank = lineLastRank(skillType, lineIndex)
            line.maxRank = line.lastRank
          end
          lines[#lines + 1] = line
          local numAbilities = GetNumSkillAbilities(skillType, lineIndex)
          for a = 1, numAbilities do
            local crafted = IsCraftedAbilitySkill and IsCraftedAbilitySkill(skillType, lineIndex, a)
            if crafted then
              local craftedId = safe(function()
                return GetCraftedAbilitySkillCraftedAbilityId
                  and GetCraftedAbilitySkillCraftedAbilityId(skillType, lineIndex, a)
                  or nil
              end, nil)
              local aName = craftedId and safe(function()
                return GetCraftedAbilityDisplayName and zo_strformat("<<1>>", GetCraftedAbilityDisplayName(craftedId)) or nil
              end, nil)
              if aName and aName ~= "" then
                local icon = safe(function()
                  return GetCraftedAbilityIcon and normIcon(GetCraftedAbilityIcon(craftedId)) or nil
                end, nil)
                local description = safe(function()
                  return GetCraftedAbilityDescription and zo_strformat("<<1>>", GetCraftedAbilityDescription(craftedId)) or ""
                end, "")
                if icon and not line.icon then line.icon = icon end
                skills[#skills + 1] = {
                  id = "sk-" .. slug(aName),
                  name = aName,
                  lineId = lineId,
                  type = "active",
                  description = description,
                  icon = icon,
                  morphs = {},
                  source = "ingame",
                }
              end
            else
            -- The fifth return marks an ultimate (before 0.2.7 every ultimate was stored as "active").
            local aName, texture, _, passive, ultimate = GetSkillAbilityInfo(skillType, lineIndex, a)
            aName = zo_strformat("<<1>>", aName)
            if aName and aName ~= "" then
              local abilityId = safe(function()
                return GetSkillAbilityId(skillType, lineIndex, a, false)
              end, nil)
              local icon = safe(function()
                return (abilityId and GetAbilityIcon and normIcon(GetAbilityIcon(abilityId)))
                  or normIcon(texture)
              end, nil)
              -- First active ability's icon represents the line in the list view.
              if icon and not line.icon and not passive then line.icon = icon end
              local morphs = {}
              safe(function()
                if passive or not GetProgressionSkillProgressionId then return end
                local progressionId = GetProgressionSkillProgressionId(skillType, lineIndex, a)
                if not progressionId or progressionId == 0 then return end
                local baseSlot = MORPH_SLOT_BASE or 0
                local baseId = GetProgressionSkillMorphSlotAbilityId
                  and GetProgressionSkillMorphSlotAbilityId(progressionId, baseSlot)
                if baseId and baseId > 0 then
                  local baseName = zo_strformat("<<1>>", GetAbilityName(baseId))
                  if baseName ~= "" then aName = baseName end
                  abilityId = baseId
                  if GetAbilityIcon then icon = normIcon(GetAbilityIcon(baseId)) or icon end
                end
                local beginSlot = MORPH_SLOT_MORPH_1 or 1
                local endSlot = MORPH_SLOT_ITERATION_END or MORPH_SLOT_MORPH_2 or 2
                for slot = beginSlot, endSlot do
                  local morphId = GetProgressionSkillMorphSlotAbilityId
                    and GetProgressionSkillMorphSlotAbilityId(progressionId, slot)
                  if morphId and morphId > 0 then
                    morphs[#morphs + 1] = {
                      name = zo_strformat("<<1>>", GetAbilityName(morphId)),
                      abilityId = morphId,
                      isMorph = true,
                      icon = GetAbilityIcon and normIcon(GetAbilityIcon(morphId)) or nil,
                      description = GetAbilityDescription
                        and zo_strformat("<<1>>", GetAbilityDescription(morphId))
                        or "",
                    }
                  end
                end
              end)
              skills[#skills + 1] = {
                id = "sk-" .. slug(aName),
                name = aName,
                lineId = lineId,
                type = (passive and "passive") or (ultimate and "ultimate") or "active",
                description = safe(function()
                  return abilityId and GetAbilityDescription and zo_strformat("<<1>>", GetAbilityDescription(abilityId)) or ""
                end, ""),
                icon = icon,
                morphs = morphs,
                source = "ingame",
              }
            end
            end
          end
        end
      end
    end
  end)
  return lines, skills
end

----------------------------------------------------------------------
-- Item sets. Bonus lines come from the piece link when the client can read them.
----------------------------------------------------------------------
local function gatherSets()
  local out = {}
  safe(function()
    if not GetNextItemSetCollectionId then return end
    local setId = GetNextItemSetCollectionId(nil)
    local guard = 0
    while setId and setId ~= 0 and guard < 10000 do
      guard = guard + 1
      local name = safe(function() return zo_strformat("<<1>>", GetItemSetName(setId)) end, nil)
      if name and name ~= "" then
        local catId = safe(function() return GetItemSetCollectionCategoryId(setId) end, nil)
        local category = catId
          and safe(function() return zo_strformat("<<1>>", GetItemSetCollectionCategoryName(catId)) end, "Unknown")
          or "Unknown"
        local icon = safe(function()
          local numPieces = GetNumItemSetCollectionPieces(setId) or 0
          if numPieces < 1 or not GetItemSetCollectionPieceItemLink then return nil end
          local pieceId = select(1, GetItemSetCollectionPieceInfo(setId, 1))
          local link = pieceId and GetItemSetCollectionPieceItemLink(pieceId)
          return link and normIcon(GetItemLinkIcon(link)) or nil
        end, nil)
        local bonuses, maxEquip = setBonusesFromId(setId)
        local row = {
          id = "set-" .. slug(name),
          name = name,
          setId = setId,
          category = category ~= "" and category or "Unknown",
          bonuses = bonuses or {},
          icon = icon,
          source = "ingame",
        }
        if maxEquip then row.maxEquip = maxEquip end
        out[#out + 1] = row
      end
      setId = safe(function() return GetNextItemSetCollectionId(setId) end, nil)
    end
  end)
  return out
end

local function gatherScribing()
  local grimoires, scripts = {}, {}
  safe(function()
    -- Same walk as the snapshot: every grimoire slot, not a function the
    -- live API does not have. One script is shared by many grimoires.
    if not GetNumCraftedAbilities or not GetCraftedAbilityIdAtIndex then return end
    if not GetNumScriptsInSlotForCraftedAbility or not GetScriptIdAtSlotIndexForCraftedAbility then return end
    local seen = {}
    local slotBegin = SCRIBING_SLOT_ITERATION_BEGIN or SCRIBING_SLOT_PRIMARY or 1
    local slotEnd = SCRIBING_SLOT_ITERATION_END or SCRIBING_SLOT_TERTIARY or 3
    for i = 1, GetNumCraftedAbilities() do
      local craftedId = GetCraftedAbilityIdAtIndex(i)
      if craftedId and craftedId ~= 0 then
        for slot = slotBegin, slotEnd do
          local count = GetNumScriptsInSlotForCraftedAbility(craftedId, slot) or 0
          for index = 1, count do
            local id = GetScriptIdAtSlotIndexForCraftedAbility(craftedId, slot, index)
            if id and id ~= 0 and not seen[id] then
              seen[id] = true
              local name = safe(function()
                return GetCraftedAbilityScriptDisplayName and zo_strformat("<<1>>", GetCraftedAbilityScriptDisplayName(id)) or nil
              end, nil)
              if name and name ~= "" and not seen[zo_strlower(name)] then
                seen[zo_strlower(name)] = true
                local slotName = safe(function()
                  local scriptSlot = GetCraftedAbilityScriptScribingSlot and GetCraftedAbilityScriptScribingSlot(id)
                  if scriptSlot == SCRIBING_SLOT_PRIMARY or scriptSlot == 1 then return "focus" end
                  if scriptSlot == SCRIBING_SLOT_SECONDARY or scriptSlot == 2 then return "signature" end
                  if scriptSlot == SCRIBING_SLOT_TERTIARY or scriptSlot == 3 then return "affix" end
                  return nil
                end, nil)
                if slotName then
                  scripts[#scripts + 1] = {
                    id = "scr-" .. slug(name),
                    name = name,
                    slot = slotName,
                    icon = safe(function()
                      return GetCraftedAbilityScriptIcon and normIcon(GetCraftedAbilityScriptIcon(id)) or nil
                    end, nil),
                    effect = safe(function()
                      if GetCraftedAbilityScriptGeneralDescription then
                        local text = GetCraftedAbilityScriptGeneralDescription(id)
                        if text and text ~= "" then return zo_strformat("<<1>>", text) end
                      end
                      if GetCraftedAbilityScriptDescription then
                        local text = GetCraftedAbilityScriptDescription(craftedId, id)
                        if text and text ~= "" then return zo_strformat("<<1>>", text) end
                      end
                      return ""
                    end, ""),
                    source = "ingame",
                  }
                end
              end
            end
          end
        end
      end
    end
  end)
  safe(function()
    if not GetNumCraftedAbilities or not GetCraftedAbilityIdAtIndex then return end
    for i = 1, GetNumCraftedAbilities() do
      local id = GetCraftedAbilityIdAtIndex(i)
      if id and id ~= 0 then
        local name = safe(function()
          return GetCraftedAbilityDisplayName and zo_strformat("<<1>>", GetCraftedAbilityDisplayName(id)) or nil
        end, nil)
        if name and name ~= "" then
          local lineName = safe(function()
            local skillType, lineIndex
            if GetCraftedAbilitySkillAbilityIndices then
              skillType, lineIndex = GetCraftedAbilitySkillAbilityIndices(id)
            elseif GetCraftedAbilitySkillIndices then
              skillType, lineIndex = GetCraftedAbilitySkillIndices(id)
            end
            if skillType and lineIndex then
              return zo_strformat("<<1>>", GetSkillLineInfo(skillType, lineIndex))
            end
            return "Scribing"
          end, "Scribing")
          grimoires[#grimoires + 1] = {
            id = "grim-" .. slug(name),
            name = name,
            skillLine = lineName ~= "" and lineName or "Scribing",
            description = safe(function()
              return GetCraftedAbilityDescription and zo_strformat("<<1>>", GetCraftedAbilityDescription(id)) or ""
            end, ""),
            icon = safe(function()
              return GetCraftedAbilityIcon and normIcon(GetCraftedAbilityIcon(id)) or nil
            end, nil),
            source = "ingame",
          }
        end
      end
    end
  end)
  return grimoires, scripts
end
----------------------------------------------------------------------
-- Mundus blessings, with this patch's text and numbers. The ids are the
-- thirteen "Boon:" abilities; each is kept only when the game names it a
-- boon, so a wrong or retired id is skipped rather than recorded.
----------------------------------------------------------------------
local BOON_IDS = { 13940, 13943, 13974, 13975, 13976, 13977, 13978, 13979, 13980, 13981, 13982, 13984, 13985 }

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

-- A stone's amounts, the way the game's Mundus tooltip reads them
-- (zo_statentry_keyboard.lua, zo_stats_keyboard.lua; ESOUI API 101051):
-- the derived stats ("Weapon and Spell Damage" +238) and the advanced ones
-- ("Critical Damage" 11, percent). Names are the game's own.
local function boonEffects(abilityId)
  local out = {}
  local formats = {}
  for name, label in pairs({
    ADVANCED_STAT_DISPLAY_FORMAT_FLAT = "flat",
    ADVANCED_STAT_DISPLAY_FORMAT_PERCENT = "percent",
    ADVANCED_STAT_DISPLAY_FORMAT_FLAT_AND_PERCENT = "flatAndPercent",
    ADVANCED_STAT_DISPLAY_FORMAT_FLAT_OR_PERCENT = "flatOrPercent",
  }) do
    if _G[name] ~= nil then formats[_G[name]] = label end
  end
  local advancedNames = {}
  safe(function()
    for ci = 1, GetNumAdvancedStatCategories() do
      local categoryId = GetAdvancedStatsCategoryId(ci)
      local _, numStats = GetAdvancedStatCategoryInfo(categoryId)
      for si = 1, (numStats or 0) do
        local statType, displayName = GetAdvancedStatInfo(categoryId, si)
        advancedNames[statType] = zo_strformat("<<1>>", displayName or "")
      end
    end
  end)
  safe(function()
    for i = 1, (GetAbilityNumDerivedStats(abilityId) or 0) do
      local stat, effect = GetAbilityDerivedStatAndEffectByIndex(abilityId, i)
      if type(effect) == "number" and effect ~= 0 then
        local label = GetString("SI_DERIVEDSTATS", stat)
        out[#out + 1] = { key = DERIVED_KEY[stat], stat = stat, label = label ~= "" and zo_strformat("<<1>>", label) or nil, value = effect }
      end
    end
  end)
  safe(function()
    for i = 1, (GetAbilityNumAdvancedStats(abilityId) or 0) do
      local stat, format, effect = GetAbilityAdvancedStatAndEffectByIndex(abilityId, i)
      if type(effect) == "number" and effect ~= 0 then
        local label = advancedNames[stat]
        out[#out + 1] = { advanced = true, key = ADVANCED_KEY[stat], stat = stat, label = label ~= "" and label or nil, format = formats[format], value = effect }
      end
    end
  end)
  return out
end

local function gatherMundus()
  local out = {}
  if not GetAbilityName or not GetAbilityDescription then return out end
  for _, id in ipairs(BOON_IDS) do
    safe(function()
      local raw = GetAbilityName(id)
      local stone = raw and zo_strformat("<<1>>", raw):match("^[Bb]oon:%s*(.+)$")
      if not stone or stone == "" then return end
      local description = zo_strformat("<<1>>", GetAbilityDescription(id) or "")
      local effects = boonEffects(id)
      out[#out + 1] = {
        effects = #effects > 0 and effects or nil,
        id = "mundus-" .. slug(stone),
        name = stone,
        abilityId = id,
        description = description,
        icon = GetAbilityIcon and normIcon(GetAbilityIcon(id)) or nil,
        source = "ingame",
      }
    end)
  end
  return out
end

----------------------------------------------------------------------
-- Food and drink: every provisioning recipe, the dish it makes and the
-- buff that dish gives, as the game's tooltip states it.
----------------------------------------------------------------------
local function gatherFood()
  local out = {}
  if not GetNumRecipeLists or not GetRecipeInfo or not GetRecipeResultItemLink then return out end
  local seen = {}
  for listIndex = 1, (safe(GetNumRecipeLists, 0) or 0) do
    local listName, numRecipes = safe(function() return GetRecipeListInfo(listIndex) end, nil)
    listName = listName and zo_strformat("<<1>>", listName) or ""
    for recipeIndex = 1, (tonumber(numRecipes) or 0) do
      safe(function()
        local packed = { GetRecipeInfo(listIndex, recipeIndex) }
        local special = packed[6]
        if PROVISIONER_SPECIAL_INGREDIENT_TYPE_FURNISHING and special == PROVISIONER_SPECIAL_INGREDIENT_TYPE_FURNISHING then return end
        local link = GetRecipeResultItemLink(listIndex, recipeIndex, LINK_STYLE_DEFAULT)
        if not link or link == "" then return end
        local itemId = GetItemLinkItemId(link)
        if not itemId or itemId == 0 or seen[itemId] then return end
        seen[itemId] = true
        local name = zo_strformat("<<1>>", GetItemLinkName(link) or "")
        if name == "" then return end
        local _, header, buff = GetItemLinkOnUseAbilityInfo(link)
        local itemType, specializedType = GetItemLinkItemType(link)
        out[#out + 1] = {
          id = "food-" .. tostring(itemId),
          name = name,
          itemId = itemId,
          recipeList = listName,
          quality = GetItemLinkDisplayQuality and GetItemLinkDisplayQuality(link) or nil,
          kind = type(itemType) == "number" and zo_strformat("<<1>>", GetString("SI_ITEMTYPE", itemType)) or nil,
          subtype = type(specializedType) == "number" and specializedType > 0
            and zo_strformat("<<1>>", GetString("SI_SPECIALIZEDITEMTYPE", specializedType)) or nil,
          buffName = header and header ~= "" and zo_strformat("<<1>>", header) or nil,
          buff = buff and buff ~= "" and zo_strformat("<<1>>", buff) or "",
          icon = normIcon(GetItemLinkIcon(link)),
          source = "ingame",
        }
      end)
    end
  end
  return out
end

----------------------------------------------------------------------
-- Recipes and plans: every provisioning recipe and furnishing plan, with
-- what it makes, where it's crafted, what it needs and, for furnishings,
-- where the game files it. Read the way the game's crafting stations and
-- tooltips read them (ESOUI API 101051; esoui/esoui 12.1.7
-- ingame/crafting/keyboard/provisioner.lua). The game doesn't say where a
-- plan drops, so that isn't recorded.
----------------------------------------------------------------------

-- The crafts by the game's constant, with Nirnside's key for each.
local CRAFT_KEYS = {
  { "CRAFTING_TYPE_BLACKSMITHING", "blacksmithing" },
  { "CRAFTING_TYPE_CLOTHIER", "clothing" },
  { "CRAFTING_TYPE_WOODWORKING", "woodworking" },
  { "CRAFTING_TYPE_JEWELRYCRAFTING", "jewelry" },
  { "CRAFTING_TYPE_ENCHANTING", "enchanting" },
  { "CRAFTING_TYPE_ALCHEMY", "alchemy" },
  { "CRAFTING_TYPE_PROVISIONING", "provisioning" },
}
local craftKeyOf = {}
for _, c in ipairs(CRAFT_KEYS) do
  if type(_G[c[1]]) == "number" then craftKeyOf[_G[c[1]]] = c[2] end
end

local function gameString(prefix, value)
  if type(value) ~= "number" then return nil end
  local text = safe(function() return GetString(prefix, value) end, "")
  return text and text ~= "" and zo_strformat("<<1>>", text) or nil
end

-- A furnishing's place in the game's furniture browser, theme and placement
-- limit, as the item tooltip reads them (itemtooltips.lua). Nil when the
-- game hasn't the item's furniture data yet: it loads an item's data on
-- first use, so a scan of thousands asks again a moment later (fillLater).
local categoryNames = {}
local function categoryName(id)
  if type(id) ~= "number" or id == 0 then return nil end
  if categoryNames[id] == nil then
    categoryNames[id] = safe(function() return zo_strformat("<<1>>", (GetFurnitureCategoryInfo(id)) or "") end, "") or ""
  end
  return categoryNames[id] ~= "" and categoryNames[id] or nil
end

local function furnishingOf(link)
  if not link or link == "" or not GetItemLinkFurnitureDataId then return nil end
  local dataId = safe(function() return GetItemLinkFurnitureDataId(link) end, 0)
  if type(dataId) ~= "number" or dataId == 0 then return nil end
  local categoryId, subcategoryId, theme, limit = GetFurnitureDataInfo(dataId)
  return {
    category = categoryName(categoryId),
    subcategory = categoryName(subcategoryId),
    theme = gameString("SI_FURNITURETHEMETYPE", theme),
    limit = gameString("SI_HOUSINGFURNISHINGLIMITTYPE", limit),
  }
end

local function flavorOf(link)
  local flavor = link and safe(function() return GetItemLinkFlavorText(link) end, "") or ""
  return flavor ~= "" and zo_strformat("<<1>>", flavor) or nil
end

-- Plans still missing their furniture data after the scan, with their links.
local pendingFurnishing = {}

local function gatherRecipes()
  local out = {}
  pendingFurnishing = {}
  if not GetNumRecipeLists or not GetRecipeInfo or not GetRecipeResultItemLink then return out end
  local seen = {}
  local passiveNames = {}
  local function passiveName(tradeskill)
    if passiveNames[tradeskill] == nil then
      passiveNames[tradeskill] = safe(function()
        return zo_strformat("<<1>>", GetAbilityName(GetTradeskillLevelPassiveAbilityId(tradeskill)) or "")
      end, "") or ""
    end
    return passiveNames[tradeskill] ~= "" and passiveNames[tradeskill] or nil
  end
  for listIndex = 1, (safe(GetNumRecipeLists, 0) or 0) do
    local listName, numRecipes = safe(function() return GetRecipeListInfo(listIndex) end, nil)
    listName = listName and zo_strformat("<<1>>", listName) or ""
    for recipeIndex = 1, (tonumber(numRecipes) or 0) do
      safe(function()
        local _, name, numIngredients, levelReq, qualityReq, special, station, resultItemId = GetRecipeInfo(listIndex, recipeIndex)
        local link = GetRecipeResultItemLink(listIndex, recipeIndex, LINK_STYLE_DEFAULT)
        local itemId = (type(resultItemId) == "number" and resultItemId > 0) and resultItemId
          or (link and link ~= "" and GetItemLinkItemId(link)) or nil
        if not itemId or itemId == 0 or seen[itemId] then return end
        seen[itemId] = true
        local furnishing = PROVISIONER_SPECIAL_INGREDIENT_TYPE_FURNISHING ~= nil
          and special == PROVISIONER_SPECIAL_INGREDIENT_TYPE_FURNISHING
        local entry = {
          id = "recipe-" .. tostring(itemId),
          name = zo_strformat("<<1>>", name or ""),
          list = listName ~= "" and listName or nil,
          kind = furnishing and "furnishing" or "provisioning",
          craft = craftKeyOf[station],
          craftName = gameString("SI_TRADESKILLTYPE", station),
          qualityReq = type(qualityReq) == "number" and qualityReq > 0 and qualityReq or nil,
          levelReq = type(levelReq) == "number" and levelReq > 0 and levelReq or nil,
          source = "ingame",
        }

        -- Skill requirements, worded as the game's: "Requires Engraver 3".
        local requires = {}
        if GetNumRecipeTradeskillRequirements then
          for i = 1, (GetNumRecipeTradeskillRequirements(listIndex, recipeIndex) or 0) do
            local tradeskill, level = GetRecipeTradeskillRequirement(listIndex, recipeIndex, i)
            if type(tradeskill) == "number" and type(level) == "number" and level > 0 then
              requires[#requires + 1] = { craft = craftKeyOf[tradeskill], passive = passiveName(tradeskill), level = level }
            end
          end
        end
        if #requires > 0 then entry.requires = requires end

        -- What it takes, by the game's item ids.
        local ingredients = {}
        for i = 1, (tonumber(numIngredients) or 0) do
          safe(function()
            local iName, iIcon, quantity, _, iQuality = GetRecipeIngredientItemInfo(listIndex, recipeIndex, i)
            -- The game names a recipe's ingredients only to a character who knows it.
            if not iName or iName == "" or not quantity or quantity == 0 then return end
            local iLink = GetRecipeIngredientItemLink and GetRecipeIngredientItemLink(listIndex, recipeIndex, i, LINK_STYLE_DEFAULT) or nil
            ingredients[#ingredients + 1] = {
              itemId = iLink and iLink ~= "" and GetItemLinkItemId(iLink) or nil,
              name = zo_strformat("<<1>>", iName or ""),
              icon = normIcon(iIcon),
              quantity = quantity,
              quality = iQuality,
            }
          end)
        end
        if #ingredients > 0 then entry.ingredients = ingredients end

        -- What it makes.
        local rName, rIcon, stack, sellPrice, rQuality = GetRecipeResultItemInfo(listIndex, recipeIndex)
        entry.result = {
          itemId = itemId,
          name = zo_strformat("<<1>>", rName or name or ""),
          icon = normIcon(rIcon),
          quality = rQuality,
          stack = type(stack) == "number" and stack > 1 and stack or nil,
          sellPrice = type(sellPrice) == "number" and sellPrice > 0 and sellPrice or nil,
          flavor = flavorOf(link),
        }

        -- Where the game files a furnishing, its theme and placement limit.
        if furnishing then
          entry.furnishing = furnishingOf(link)
          if not entry.furnishing then pendingFurnishing[#pendingFurnishing + 1] = { entry = entry, link = link } end
        end
        out[#out + 1] = entry
      end)
    end
  end
  return out
end

----------------------------------------------------------------------
-- Houses and companions: both are collectibles, so the game already
-- says where each one comes from (its hint) and what it is (its
-- description). Nothing here is worked out; every field is a return of
-- the API named beside it. Owned or not is the Snapshot's to say.
----------------------------------------------------------------------
local function cleanText(raw)
  if type(raw) ~= "string" or raw == "" then return nil end
  local text = zo_strformat("<<1>>", raw)
  if type(text) ~= "string" or text == "" then return nil end
  return text
end

local function zoneNameOf(zoneId)
  if type(zoneId) ~= "number" or zoneId <= 0 or not GetZoneNameById then return nil end
  return cleanText(safe(function() return GetZoneNameById(zoneId) end, nil))
end

-- What a collectible says about itself: the same lines the Collections
-- window shows (GetCollectibleInfo's description and hint, its category).
local function collectibleFacts(id, row)
  row.collectibleId = id
  row.name = cleanText(safe(function() return GetCollectibleName(id) end, nil))
  row.description = cleanText(safe(function() return GetCollectibleDescription(id) end, nil))
  row.hint = GetCollectibleHint and cleanText(safe(function() return GetCollectibleHint(id) end, nil)) or nil
  row.icon = safe(function() return normIcon(GetCollectibleIcon(id)) end, nil)
  row.category = GetCollectibleCategoryNameByCollectibleId
    and cleanText(safe(function() return GetCollectibleCategoryNameByCollectibleId(id) end, nil)) or nil
  if IsCollectiblePurchasable then
    row.purchasable = safe(function() return IsCollectiblePurchasable(id) end, nil) and true or nil
  end
  if GetCollectibleLinkedAchievement and GetAchievementInfo then
    local achievementId = safe(function() return GetCollectibleLinkedAchievement(id) end, nil)
    if type(achievementId) == "number" and achievementId > 0 then
      row.achievementId = achievementId
      row.achievement = cleanText(safe(function() return (GetAchievementInfo(achievementId)) end, nil))
    end
  end
  return row
end

local FURNISHING_LIMITS = {
  { key = "traditional", const = "HOUSING_FURNISHING_LIMIT_TYPE_LOW_IMPACT_ITEM" },
  { key = "special", const = "HOUSING_FURNISHING_LIMIT_TYPE_HIGH_IMPACT_ITEM" },
  { key = "collectible", const = "HOUSING_FURNISHING_LIMIT_TYPE_LOW_IMPACT_COLLECTIBLE" },
  { key = "specialCollectible", const = "HOUSING_FURNISHING_LIMIT_TYPE_HIGH_IMPACT_COLLECTIBLE" },
}

local function gatherHouses()
  local out = {}
  local catType = COLLECTIBLE_CATEGORY_TYPE_HOUSE
  if type(catType) ~= "number" or not GetTotalCollectiblesByCategoryType or not GetCollectibleIdFromType then return out end
  for i = 1, (safe(function() return GetTotalCollectiblesByCategoryType(catType) end, 0) or 0) do
    safe(function()
      local id = GetCollectibleIdFromType(catType, i)
      if type(id) ~= "number" or id <= 0 then return end
      local row = collectibleFacts(id, { source = "ingame" })
      if not row.name then return end
      row.id = "house-" .. id
      local houseId = GetCollectibleReferenceId and safe(function() return GetCollectibleReferenceId(id) end, nil) or nil
      if type(houseId) == "number" and houseId > 0 then
        row.houseId = houseId
        if GetHouseFoundInZoneId then
          local zoneId = safe(function() return GetHouseFoundInZoneId(houseId) end, nil)
          row.zone = zoneNameOf(zoneId)
          row.zoneId = row.zone and zoneId or nil
        end
        if GetHouseCategoryType then
          local kind = safe(function() return GetHouseCategoryType(houseId) end, nil)
          if type(kind) == "number" then row.houseType = gameString("SI_HOUSECATEGORYTYPE", kind) end
        end
        if GetHousePreviewBackgroundImage then
          row.image = safe(function() return normIcon(GetHousePreviewBackgroundImage(houseId)) end, nil)
        end
        if GetHouseFurnishingPlacementLimit then
          local limits, any = {}, false
          for _, l in ipairs(FURNISHING_LIMITS) do
            local limitType = _G[l.const]
            if type(limitType) == "number" then
              local n = safe(function() return GetHouseFurnishingPlacementLimit(houseId, limitType) end, nil)
              if type(n) == "number" and n > 0 then limits[l.key] = n; any = true end
            end
          end
          if any then row.limits = limits end
        end
      end
      out[#out + 1] = row
    end)
  end
  return out
end

local function gatherCompanions()
  local out = {}
  local catType = COLLECTIBLE_CATEGORY_TYPE_COMPANION
  if type(catType) ~= "number" or not GetTotalCollectiblesByCategoryType or not GetCollectibleIdFromType then return out end
  for i = 1, (safe(function() return GetTotalCollectiblesByCategoryType(catType) end, 0) or 0) do
    safe(function()
      local id = GetCollectibleIdFromType(catType, i)
      if type(id) ~= "number" or id <= 0 then return end
      local row = collectibleFacts(id, { source = "ingame" })
      if not row.name then return end
      row.id = "companion-" .. id
      local defId = GetCollectibleReferenceId and safe(function() return GetCollectibleReferenceId(id) end, nil) or nil
      if type(defId) == "number" and defId > 0 then
        row.companionId = defId
        local gender = GetCompanionGender and safe(function() return GetCompanionGender(defId) end, nil) or nil
        local raceId = GetCompanionRace and safe(function() return GetCompanionRace(defId) end, nil) or nil
        if type(raceId) == "number" and raceId > 0 and type(gender) == "number" and GetRaceName then
          row.race = cleanText(safe(function() return GetRaceName(gender, raceId) end, nil))
        end
        if type(gender) == "number" then row.gender = gameString("SI_GENDER", gender) end
        local perkId = GetCompanionPassivePerkAbilityId and safe(function() return GetCompanionPassivePerkAbilityId(defId) end, nil) or nil
        if type(perkId) == "number" and perkId > 0 and GetAbilityName then
          row.perk = {
            abilityId = perkId,
            name = cleanText(safe(function() return GetAbilityName(perkId) end, nil)),
            description = GetAbilityDescription and cleanText(safe(function() return GetAbilityDescription(perkId) end, nil)) or nil,
            icon = GetAbilityIcon and safe(function() return normIcon(GetAbilityIcon(perkId)) end, nil) or nil,
          }
        end
        local questId = GetCompanionIntroQuestId and safe(function() return GetCompanionIntroQuestId(defId) end, nil) or nil
        if type(questId) == "number" and questId > 0 then
          row.introQuest = {
            questId = questId,
            name = GetQuestName and cleanText(safe(function() return GetQuestName(questId) end, nil)) or nil,
            zone = GetQuestZoneId and zoneNameOf(safe(function() return GetQuestZoneId(questId) end, nil)) or nil,
          }
        end
      end
      out[#out + 1] = row
    end)
  end
  return out
end

----------------------------------------------------------------------
-- Collectibles: the Collections tree as the game lays it out (mounts,
-- pets, costumes, mementos, emotes and the rest), each with its own
-- description and hint. Outfit styles, houses and companions are read
-- elsewhere and left out here. Owned or not is the Snapshot's to say.
----------------------------------------------------------------------
local function gatherCollectibles()
  local out = {}
  if not GetNumCollectibleCategories or not GetCollectibleCategoryInfo or not GetCollectibleId then return out end
  local skip = {}
  for _, const in ipairs({ "COLLECTIBLE_CATEGORY_TYPE_OUTFIT_STYLE", "COLLECTIBLE_CATEGORY_TYPE_HOUSE", "COLLECTIBLE_CATEGORY_TYPE_COMPANION" }) do
    if type(_G[const]) == "number" then skip[_G[const]] = true end
  end
  local seen, order = {}, 0
  local function read(id, category, subcategory)
    if type(id) ~= "number" or id <= 0 or seen[id] then return end
    seen[id] = true
    local categoryType = GetCollectibleCategoryType and safe(function() return GetCollectibleCategoryType(id) end, nil) or nil
    if categoryType and skip[categoryType] then return end
    local hideMode = GetCollectibleHideMode and safe(function() return GetCollectibleHideMode(id) end, nil) or nil
    -- The game never lists these, owned or not.
    if hideMode ~= nil and hideMode == COLLECTIBLE_HIDE_MODE_ALWAYS then return end
    local row = collectibleFacts(id, { source = "ingame" })
    if not row.name then return end
    order = order + 1
    row.id = "collectible-" .. id
    row.category = category
    row.subcategory = subcategory
    row.order = order
    -- The game lists a category's collectibles by this number, then by name
    -- (collectibledatamanager.lua), not by their index.
    if GetCollectibleSortOrder then
      local sortOrder = safe(function() return GetCollectibleSortOrder(id) end, nil)
      if type(sortOrder) == "number" then row.sortOrder = sortOrder end
    end
    if type(categoryType) == "number" then row.kind = gameString("SI_COLLECTIBLECATEGORYTYPE", categoryType) end
    -- Shown in the game's list only once unlocked.
    if hideMode ~= nil and hideMode ~= COLLECTIBLE_HIDE_MODE_NONE then row.hiddenWhenLocked = true end
    out[#out + 1] = row
  end
  for cat = 1, (safe(GetNumCollectibleCategories, 0) or 0) do
    safe(function()
      local name, numSub, numTop = GetCollectibleCategoryInfo(cat)
      local category = cleanText(name)
      if not category then return end
      for index = 1, (numTop or 0) do
        safe(function() read(GetCollectibleId(cat, nil, index), category, nil) end)
      end
      for sub = 1, (numSub or 0) do
        safe(function()
          local subName, numInSub = GetCollectibleSubCategoryInfo(cat, sub)
          local subcategory = cleanText(subName)
          for index = 1, (numInSub or 0) do
            safe(function() read(GetCollectibleId(cat, sub, index), category, subcategory) end)
          end
        end)
      end
    end)
  end
  return out
end

local function reportDone()
  d(string.format(
    "[Nirnside Catalog] Done: %d CP, %d skill lines, %d abilities, %d sets, %d grimoires, %d scripts, %d Mundus stones, %d dishes, %d recipes and plans, %d houses, %d companions, %d collectibles. /reloadui or log out to write the file.",
    #sv.cp, #sv.skillLines, #sv.skills, #sv.sets, #sv.grimoires, #sv.scripts, #sv.mundus, #sv.food, #sv.recipes, #(sv.houses or {}), #(sv.companions or {}), #(sv.collectibles or {})))
end

-- Ask again for the plans whose furniture data the game hadn't loaded yet:
-- a few seconds apart, up to three times, never in combat.
local function fillLater(attempt)
  if #pendingFurnishing == 0 or attempt > 3 then
    if #pendingFurnishing > 0 then
      d(string.format("[Nirnside Catalog] %d plans still lack their furniture details; the next /nirncatalog tries again.", #pendingFurnishing))
    end
    reportDone()
    return
  end
  d(string.format("[Nirnside Catalog] Reading furniture details for %d plans… (%d/3)", #pendingFurnishing, attempt))
  zo_callLater(function()
    if IsUnitInCombat("player") then return fillLater(attempt) end
    local still = {}
    for _, p in ipairs(pendingFurnishing) do
      safe(function()
        p.entry.furnishing = furnishingOf(p.link)
        if not p.entry.result.flavor then p.entry.result.flavor = flavorOf(p.link) end
      end)
      if not p.entry.furnishing then still[#still + 1] = p end
    end
    pendingFurnishing = still
    fillLater(attempt + 1)
  end, 3000)
end

local function scan()
  if IsUnitInCombat("player") then
    d("[Nirnside Catalog] In combat — scan refused. Run /nirncatalog while AFK.")
    return
  end
  d("[Nirnside Catalog] Scanning live catalog… (this can take a few seconds)")

  sv.patch = safe(function() return "API" .. tostring(GetAPIVersion()) end, "live")
  sv.source = "ingame"
  sv.cp = gatherCP()
  local lines, skills = gatherSkills()
  sv.skillLines = lines
  sv.skills = skills
  sv.sets = gatherSets()
  local grimoires, scripts = gatherScribing()
  sv.grimoires = grimoires
  sv.scripts = scripts
  sv.mundus = gatherMundus()
  sv.food = gatherFood()
  sv.recipes = gatherRecipes()
  sv.houses = gatherHouses()
  sv.companions = gatherCompanions()
  sv.collectibles = gatherCollectibles()
  sv.generatedAt = GetTimeStamp()

  -- Report when the furniture details have settled (fillLater calls reportDone).
  fillLater(1)
end

local function onLoaded(_, name)
  if name ~= ADDON_NAME then return end
  EVENT_MANAGER:UnregisterForEvent(ADDON_NAME, EVENT_ADD_ON_LOADED)
  sv = ZO_SavedVars:NewAccountWide("NirnsideCatalog", 1, nil, {
    patch = "live", source = "ingame",
    cp = {}, skillLines = {}, skills = {}, sets = {}, grimoires = {}, scripts = {}, achievements = {}, mundus = {}, food = {}, recipes = {}, houses = {}, companions = {}, collectibles = {},
  })
  SLASH_COMMANDS["/nirncatalog"] = function() safe(scan) end
end

EVENT_MANAGER:RegisterForEvent(ADDON_NAME, EVENT_ADD_ON_LOADED, onLoaded)
