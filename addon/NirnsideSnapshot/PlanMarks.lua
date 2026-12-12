-- Nirnside: the plan in the Skills window.
--
-- The targets a player sets in the Nirnside app's Planner, drawn beside the
-- game's own skill-line ranks: the mandatory rank in violet, the extra rank
-- in blue, and either in green with a tick once the line has reached it.
-- Off until the player types /nirnplan.
--
-- Where the plan comes from: Plan.lua in this folder, which the app writes
-- and the game loads with the addon (at login or /reloadui). It is the plan
-- as of that load. It is a plan and never the game's state: the rank it is
-- held against is always the one the game gives right now.
--
-- What is drawn, and where (read from the game's own interface code,
-- esoui 12.1.7, API 101051):
--   Keyboard, the selected line's header (ZO_Skills_SkillLineInfo_Keyboard,
--     400 wide: rank, name, a 315 wide bar): two short lines in the empty
--     space to the bar's right, "Mandatory 4" and "Extra 7".
--   Keyboard, the list of lines (ZO_SkillsNavigationEntry, a label 226 wide
--     set in 74 from the left): the ranks still to reach, small, in the
--     empty space left of the name: "4 +7" (the plus marks the extra rank).
--   Gamepad, the footer of the selected line (ZO_GamepadXPBarFooter: name,
--     rank, a 200 wide bar): one line above the bar.
--   The gamepad's list of lines is left alone: its rows size themselves to
--     what is in them and a name can fill the whole row.
--
-- The rules this file holds to, so that it cannot spoil the game's windows:
--   * It changes nothing the game drew. Every mark is a label of its own,
--     made here, that the mouse passes through and that is left out of any
--     sizing the game does.
--   * It watches the game's windows only through SecurePostHook, the game's
--     own way to run after one of its functions: the game's function runs
--     first and untouched. Without SecurePostHook it does nothing at all.
--   * Everything runs inside pcall: a mistake here leaves a mark undrawn
--     and never an error on screen.
--   * In combat it hides its marks and does nothing else; they come back
--     when combat ends. With the Skills window closed it does nothing.
--   * No plan for this character, or marks off: no hook is set and no
--     control is made.

local NAME = "NirnsidePlanMarks"
local ADDON_NAME = "NirnsideSnapshot"
local PLAN_VERSION = 1

-- Nirnside's Planner colours, lightened to read on the game's dark panels.
local COLOR_MANDATORY = "B9A6F7"
local COLOR_EXTRA = "73B8F2"
local COLOR_DONE = "6FD9A8"
local CHECK_ICON = "EsoUI/Art/Miscellaneous/check_icon_32.dds"

local state = {
  hooked = false,
  planRead = false,
  plan = nil, -- this character's lines: name -> { mandatory, extra }
  names = {}, -- skill line id -> the name the save would give it
  navMarks = {}, -- the game's list entry -> our label on it
  header = nil,
  footer = nil,
}

local function safe(fn, ...)
  local ok, result = pcall(fn, ...)
  if ok then return result end
  return nil
end

local function isOn()
  return type(Nirnside_PlanSetting) == "function" and Nirnside_PlanSetting() == true
end

local function inCombat()
  return type(IsUnitInCombat) == "function" and IsUnitInCombat("player") == true
end

-- This character's part of the plan, read once a session. Nil when the app
-- has written none, when it is for the other megaserver, or when it holds
-- nothing for this character.
local function readPlan()
  if state.planRead then return state.plan end
  state.planRead = true
  safe(function()
    local plan = NirnsidePlan
    if type(plan) ~= "table" or plan.version ~= PLAN_VERSION or type(plan.characters) ~= "table" then return end
    -- The megaserver, named the way the snapshot names it.
    local region = (GetWorldName() == "NA Megaserver") and "NA" or "EU"
    if plan.region ~= region then return end
    local id = zo_strformat("<<1>>", GetCurrentCharacterId())
    local mine = plan.characters[id]
    if type(mine) ~= "table" or next(mine) == nil then return end
    state.plan = mine
  end)
  return state.plan
end

local function countLines(plan)
  local n = 0
  for _ in pairs(plan) do n = n + 1 end
  return n
end

-- The two ranks the plan asks of a line, and the rank it has now.
-- Returns nothing when the plan says nothing about the line.
local function targetsOf(data)
  local plan = readPlan()
  if not plan or type(data) ~= "table" then return nil end
  if type(data.GetId) ~= "function" or type(data.GetName) ~= "function" or type(data.GetCurrentRank) ~= "function" then return nil end
  if type(data.IsClassMastery) == "function" and data:IsClassMastery() then return nil end
  local id = data:GetId()
  if id == nil then return nil end
  local name = state.names[id]
  if name == nil then
    -- The same making of the name as the snapshot's, so the two agree.
    name = zo_strformat("<<1>>", data:GetName()) or false
    state.names[id] = name
  end
  local line = name and plan[name]
  if type(line) ~= "table" then return nil end
  local mandatory = tonumber(line[1]) or 0
  local extra = tonumber(line[2]) or 0
  if mandatory <= 0 and extra <= 0 then return nil end
  -- A line not discovered yet has no rank to hold against the plan.
  local known = (type(data.IsAvailable) == "function" and data:IsAvailable())
    or (type(data.IsProgressionAccountWide) == "function" and data:IsProgressionAccountWide())
    or (type(data.IsClassSkillLine) == "function" and data:IsClassSkillLine())
  local rank = known and (tonumber(data:GetCurrentRank()) or 0) or 0
  return mandatory, extra, rank
end

local function tick()
  if type(zo_iconFormatInheritColor) == "function" then
    return " " .. zo_iconFormatInheritColor(CHECK_ICON, 16, 16)
  end
  return ""
end

local function part(word, target, rank, color)
  if rank >= target then
    return "|c" .. COLOR_DONE .. word .. " " .. target .. tick() .. "|r"
  end
  return "|c" .. color .. word .. " " .. target .. "|r"
end

-- "Mandatory 4" and "Extra 7", each green with a tick once reached.
local function fullText(mandatory, extra, rank, between)
  local parts = {}
  if mandatory > 0 then parts[#parts + 1] = part("Mandatory", mandatory, rank, COLOR_MANDATORY) end
  if extra > 0 then parts[#parts + 1] = part("Extra", extra, rank, COLOR_EXTRA) end
  if #parts == 0 then return nil end
  return table.concat(parts, between)
end

-- Only what is still to reach: "4 +7". Nothing once the line is there.
local function shortText(mandatory, extra, rank)
  local parts = {}
  if mandatory > 0 and rank < mandatory then parts[#parts + 1] = "|c" .. COLOR_MANDATORY .. mandatory .. "|r" end
  if extra > 0 and rank < extra then parts[#parts + 1] = "|c" .. COLOR_EXTRA .. "+" .. extra .. "|r" end
  if #parts == 0 then return nil end
  return table.concat(parts, " ")
end

local function makeLabel(name, parent, font)
  local label = WINDOW_MANAGER:CreateControl(name, parent, CT_LABEL)
  label:SetFont(font)
  label:SetMouseEnabled(false)
  label:SetHidden(true)
  if type(label.SetExcludeFromResizeToFitExtents) == "function" then label:SetExcludeFromResizeToFitExtents(true) end
  return label
end

local function show(label, text)
  if not label then return end
  if text then
    label:SetText(text)
    label:SetHidden(false)
  else
    label:SetHidden(true)
  end
end

-- Keyboard ---------------------------------------------------------------

local function keyboardHeader(info)
  if state.header then return state.header end
  local label = makeLabel(NAME .. "Header", info, "ZoFontGame")
  -- To the right of the header: its bar ends 5 short of its 400.
  label:SetAnchor(LEFT, info, RIGHT, 16, 0)
  label:SetHorizontalAlignment(TEXT_ALIGN_LEFT)
  state.header = label
  return label
end

local function keyboardNavMark(entry)
  local label = state.navMarks[entry]
  if label then return label end
  label = makeLabel(entry:GetName() .. NAME, entry, "ZoFontGameSmall")
  -- Left of the name and of the game's own 24 wide status icon.
  label:SetAnchor(RIGHT, entry, LEFT, -28, 0)
  label:SetHorizontalAlignment(TEXT_ALIGN_RIGHT)
  state.navMarks[entry] = label
  return label
end

local function drawKeyboard()
  local window = SKILLS_WINDOW
  if type(window) ~= "table" or not window.control or window.control:IsHidden() then return end
  local quiet = not isOn() or inCombat()

  local info = window.skillInfo
  if info then
    local text = nil
    if not quiet and not info:IsHidden() and type(window.GetSelectedSkillLineData) == "function" then
      local mandatory, extra, rank = targetsOf(window:GetSelectedSkillLineData())
      if mandatory then text = fullText(mandatory, extra, rank, "\n") end
    end
    if text or state.header then show(keyboardHeader(info), text) end
  end

  -- An entry's control is handed from line to line as the list is rebuilt:
  -- every mark is put away first, then set for the line it stands by now.
  for _, label in pairs(state.navMarks) do label:SetHidden(true) end
  if quiet or type(window.skillLineIdToNode) ~= "table" then return end
  for _, node in pairs(window.skillLineIdToNode) do
    if type(node) == "table" and type(node.GetControl) == "function" and type(node.GetData) == "function" then
      local entry = node:GetControl()
      local mandatory, extra, rank = targetsOf(node:GetData())
      if entry and mandatory then
        local text = shortText(mandatory, extra, rank)
        if text then show(keyboardNavMark(entry), text) end
      end
    end
  end
end

-- Gamepad ----------------------------------------------------------------

local function gamepadFooter(info, bar)
  if state.footer then return state.footer end
  local label = makeLabel(NAME .. "Footer", info, "ZoFontGamepad18")
  -- Above the bar, clear of the big rank number at the bar's left.
  label:SetAnchor(BOTTOMRIGHT, bar, TOPRIGHT, 0, -10)
  label:SetHorizontalAlignment(TEXT_ALIGN_RIGHT)
  state.footer = label
  return label
end

-- Runs after the game has set a gamepad skill-line bar. Only the footer of
-- the selected line is ours: the rows' own bars are given no name control.
local function drawGamepad(skillLineData, xpBar, nameControl)
  if nameControl == nil then return end
  local skills = GAMEPAD_SKILLS
  local info = type(skills) == "table" and skills.skillInfo
  if not info or not info.xpBar or xpBar ~= info.xpBar then return end
  local text = nil
  if isOn() and not inCombat() then
    local mandatory, extra, rank = targetsOf(skillLineData)
    if mandatory then text = fullText(mandatory, extra, rank, "   ") end
  end
  if not text and not state.footer then return end
  local bar = type(info.xpBar.GetControl) == "function" and info.xpBar:GetControl()
  if not bar then return end
  show(gamepadFooter(info, bar), text)
end

local function redrawGamepad()
  local skills = GAMEPAD_SKILLS
  local info = type(skills) == "table" and skills.skillInfo
  if not info or info:IsHidden() then return end
  local list = skills.categoryList
  local target = type(list) == "table" and type(list.GetTargetData) == "function" and list:GetTargetData()
  if type(target) == "table" and target.skillLineData then
    drawGamepad(target.skillLineData, info.xpBar, info.name)
  end
end

-- Hooks ------------------------------------------------------------------

local function redraw()
  safe(drawKeyboard)
  safe(redrawGamepad)
end

-- Set once, and only when there is something to draw.
local function hook()
  if state.hooked then return true end
  if type(SecurePostHook) ~= "function" then return false end
  state.hooked = true
  safe(function()
    -- The keyboard window: the header is set again whenever the selected
    -- line changes or is updated, the list rebuilt, or the window shown.
    if type(ZO_SkillsManager) == "table" then
      local function after(window)
        if window == SKILLS_WINDOW then safe(drawKeyboard) end
      end
      if type(ZO_SkillsManager.RefreshSkillLineInfo) == "function" then SecurePostHook(ZO_SkillsManager, "RefreshSkillLineInfo", after) end
      if type(ZO_SkillsManager.OnShown) == "function" then SecurePostHook(ZO_SkillsManager, "OnShown", after) end
    end
  end)
  safe(function()
    if type(ZO_GamepadSkillLineXpBar_Setup) == "function" then
      SecurePostHook(_G, "ZO_GamepadSkillLineXpBar_Setup", function(...) safe(drawGamepad, ...) end)
    end
  end)
  safe(function()
    if EVENT_PLAYER_COMBAT_STATE then
      EVENT_MANAGER:RegisterForEvent(NAME, EVENT_PLAYER_COMBAT_STATE, function(_, fighting)
        if not fighting then redraw() end
      end)
    end
  end)
  return true
end

local function say(text)
  text = "[Nirnside] " .. text
  if CHAT_ROUTER and type(CHAT_ROUTER.AddSystemMessage) == "function" then
    CHAT_ROUTER:AddSystemMessage(text)
  elseif type(d) == "function" then
    d(text)
  end
end

local function command(argument)
  if type(Nirnside_PlanSetting) ~= "function" then return end
  local word = string.lower(tostring(argument or "")):match("^%s*(.-)%s*$")
  local want
  if word == "on" then
    want = true
  elseif word == "off" then
    want = false
  else
    want = not isOn()
  end
  Nirnside_PlanSetting(want)
  if not want then
    redraw()
    say("Plan marks are off. /nirnplan turns them on again.")
    return
  end
  local plan = readPlan()
  if not plan then
    say("Plan marks are on, but there is no target for this character yet. Set targets in the Nirnside app's Planner, then /reloadui.")
    return
  end
  if not hook() then
    say("Plan marks cannot be drawn on this version of the game.")
    return
  end
  redraw()
  say("Plan marks are on: your Planner has targets on " .. countLines(plan) .. " of this character's skill lines. They show in the Skills window; a change made in the app shows after /reloadui. /nirnplan turns them off.")
end

local function onAddOnLoaded(_, name)
  if name ~= ADDON_NAME then return end
  EVENT_MANAGER:UnregisterForEvent(NAME, EVENT_ADD_ON_LOADED)
  safe(function()
    SLASH_COMMANDS["/nirnplan"] = function(argument) safe(command, argument) end
  end)
  -- The setting lives with the account's data, which the snapshot file opens
  -- on this same event: it is asked for once everything has loaded. The
  -- handler takes itself off the event the first time it runs, so a zone
  -- change does nothing here.
  EVENT_MANAGER:RegisterForEvent(NAME, EVENT_PLAYER_ACTIVATED, function()
    EVENT_MANAGER:UnregisterForEvent(NAME, EVENT_PLAYER_ACTIVATED)
    safe(function()
      -- This character's lines are kept; the rest of the file is let go.
      local plan = readPlan()
      NirnsidePlan = nil
      if isOn() and plan then hook() end
    end)
  end)
end

EVENT_MANAGER:RegisterForEvent(NAME, EVENT_ADD_ON_LOADED, onAddOnLoaded)
