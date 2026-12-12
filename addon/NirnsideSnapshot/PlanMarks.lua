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
--     400 wide and 65 high: rank, name, a 315 wide bar that ends 11 above
--     the header's foot): the plan's own bar in those 11, under the game's
--     bar and as wide. The game's bar is the way to the next rank; this one
--     is the whole line, from 0 to its last rank, filled to the rank now,
--     with a solid mark at the mandatory rank and a broken one at the extra
--     rank. Its key stands to the bar's right, "Mandatory 4" and "Extra 7".
--     (Numbers under the marks would lie on the list's first heading, which
--     starts 5 under the header.)
--   Keyboard, the list of lines (ZO_SkillsNavigationEntry, a label 226 wide
--     set in 74 from the left): the ranks still to reach, small, in the
--     empty space left of the name: "4 +7" (the plus marks the extra rank).
--   Gamepad, the footer of the selected line (ZO_GamepadXPBarFooter: name,
--     rank, a 200 wide bar): the same bar under the game's, and its key in
--     one line above it.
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
--   * It does not count on being the only addon there. Another addon that
--     has put its own function on the Skills window itself (not on its
--     class) is called in place of anything hooked on the class later, so
--     0.9.70's header never heard of a line being picked while the list's
--     marks, drawn when the window opened, were fine. The header is now
--     followed through the game's global function that fills it
--     (ZO_SkillLineInfo_Keyboard_Refresh, which every caller looks up by
--     name), and the window's opening through its scene's own callback.
--   * Everything runs inside pcall: a mistake here leaves a mark undrawn
--     and never an error on screen. The last one is kept, and
--     /nirnplan check says it, with what is loaded and what is drawn:
--     nobody can watch this file run but the player.
--   * What it draws says where it stands in the game's drawing order. The
--     game sorts everything on screen by tier, then layer, then level, and
--     a block of colour left at the default lies under the window's own
--     background (0.9.69's bar did: its words showed and its bar did not).
--     The game's bar gives its own ground level 1 for the same reason.
--   * In combat it hides its marks and does nothing else; they come back
--     when combat ends. With the Skills window closed it does nothing.
--   * No plan for this character, or marks off: no hook is set and no
--     control is made.

local NAME = "NirnsidePlanMarks"
local ADDON_NAME = "NirnsideSnapshot"
local VERSION = "0.9.71" -- the addon's own, said by /nirnplan check
local PLAN_VERSION = 1

-- Nirnside's Planner colours, lightened to read on the game's dark panels.
local COLOR_MANDATORY = "B9A6F7"
local COLOR_EXTRA = "73B8F2"
local COLOR_DONE = "6FD9A8"
local CHECK_ICON = "EsoUI/Art/Miscellaneous/check_icon_32.dds"

-- The plan's bar: how high, how far under the game's bar, how wide a mark.
local TRACK_HEIGHT = 8
local TRACK_GAP = 3
local MARK_WIDTH = 3
local MARK_OVER = 2

local state = {
  hooked = false,
  planRead = false,
  plan = nil, -- this character's lines: name -> { mandatory, extra }
  names = {}, -- skill line id -> the name the save would give it
  navMarks = {}, -- the game's list entry -> our label on it
  header = nil,
  footer = nil,
  headerTrack = nil,
  footerTrack = nil,
  broken = {}, -- a bar that could not be made is not tried again this session
  lastError = nil,
  heard = { header = 0, window = 0, opened = 0 }, -- how often each way of watching has spoken
  headerNote = "not looked at yet", -- what the header last showed, for /nirnplan check
}

local function safe(fn, ...)
  local ok, result = pcall(fn, ...)
  if ok then return result end
  state.lastError = tostring(result)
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
  -- The line's last rank, where the app knew it: the end of the plan's bar.
  local last = tonumber(line[3]) or 0
  return mandatory, extra, rank, last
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

-- The plan's bar ---------------------------------------------------------

local function colorOf(hex)
  return tonumber(string.sub(hex, 1, 2), 16) / 255, tonumber(string.sub(hex, 3, 4), 16) / 255, tonumber(string.sub(hex, 5, 6), 16) / 255
end

local function makePiece(name, parent, level)
  local piece = WINDOW_MANAGER:CreateControl(name, parent, CT_TEXTURE)
  piece:SetMouseEnabled(false)
  piece:SetHidden(true)
  -- With the game's controls, above its backgrounds; ground, then what is
  -- filled, then the marks.
  if DL_CONTROLS ~= nil and type(piece.SetDrawLayer) == "function" then piece:SetDrawLayer(DL_CONTROLS) end
  if type(piece.SetDrawLevel) == "function" then piece:SetDrawLevel(level) end
  if type(piece.SetExcludeFromResizeToFitExtents) == "function" then piece:SetExcludeFromResizeToFitExtents(true) end
  return piece
end

-- A bar of our own under one of the game's bars, as wide as it.
local function makeTrack(name, parent, bar)
  local frame = WINDOW_MANAGER:CreateControl(name, parent, CT_CONTROL)
  frame:SetMouseEnabled(false)
  frame:SetHidden(true)
  if type(frame.SetExcludeFromResizeToFitExtents) == "function" then frame:SetExcludeFromResizeToFitExtents(true) end
  frame:SetAnchor(TOPLEFT, bar, BOTTOMLEFT, 0, TRACK_GAP)
  frame:SetAnchor(TOPRIGHT, bar, BOTTOMRIGHT, 0, TRACK_GAP)
  frame:SetHeight(TRACK_HEIGHT)
  local track = { frame = frame, bar = bar }
  track.ground = makePiece(name .. "Ground", frame, 1)
  track.ground:SetAnchorFill(frame)
  track.ground:SetColor(0, 0, 0, 0.6)
  track.ground:SetHidden(false)
  track.first = makePiece(name .. "First", frame, 2)
  track.second = makePiece(name .. "Second", frame, 2)
  track.mandatory = makePiece(name .. "Mandatory", frame, 3)
  track.extraTop = makePiece(name .. "ExtraTop", frame, 3)
  track.extraBottom = makePiece(name .. "ExtraBottom", frame, 3)
  return track
end

-- One stretch of the bar, from one place to another, in one colour.
local function stretch(piece, frame, from, to, hex)
  if to <= from then
    piece:SetHidden(true)
    return
  end
  piece:ClearAnchors()
  piece:SetAnchor(TOPLEFT, frame, TOPLEFT, from, 0)
  piece:SetDimensions(to - from, TRACK_HEIGHT)
  local r, g, b = colorOf(hex)
  piece:SetColor(r, g, b, 1)
  piece:SetHidden(false)
end

-- A mark standing at one place: from `top` down for `height`.
local function stand(piece, frame, at, top, height, hex)
  piece:ClearAnchors()
  piece:SetAnchor(TOPLEFT, frame, TOPLEFT, at, top)
  piece:SetDimensions(MARK_WIDTH, height)
  local r, g, b = colorOf(hex)
  piece:SetColor(r, g, b, 1)
  piece:SetHidden(false)
end

-- Draws the plan's bar as the Planner draws a step: filled in the mandatory
-- colour up to the solid mark, in the extra colour from there towards the
-- broken mark, and green once nothing is left.
local function drawTrack(track, mandatory, extra, rank, last)
  local width = tonumber(track.bar:GetWidth()) or 0
  if width < 20 then
    track.frame:SetHidden(true)
    return
  end
  -- The bar ends at the line's last rank; where that is not known, at the
  -- furthest rank spoken of.
  local span = math.max(last, mandatory, extra, rank, 1)
  local function place(r)
    return math.floor(width * math.min(math.max(r, 0), span) / span + 0.5)
  end
  local function markAt(r)
    return math.max(0, math.min(place(r) - 1, width - MARK_WIDTH))
  end
  local done = (mandatory <= 0 or rank >= mandatory) and (extra <= 0 or rank >= extra)
  if done then
    stretch(track.first, track.frame, 0, place(rank), COLOR_DONE)
    track.second:SetHidden(true)
  elseif mandatory > 0 then
    stretch(track.first, track.frame, 0, place(math.min(rank, mandatory)), COLOR_MANDATORY)
    stretch(track.second, track.frame, place(mandatory), place(rank), COLOR_EXTRA)
  else
    track.first:SetHidden(true)
    stretch(track.second, track.frame, 0, place(rank), COLOR_EXTRA)
  end
  local tall = TRACK_HEIGHT + 2 * MARK_OVER
  if mandatory > 0 then
    stand(track.mandatory, track.frame, markAt(mandatory), -MARK_OVER, tall, rank >= mandatory and COLOR_DONE or COLOR_MANDATORY)
  else
    track.mandatory:SetHidden(true)
  end
  if extra > 0 then
    -- Broken in two, so the extra mark is not told from the mandatory one by colour alone.
    local hex = rank >= extra and COLOR_DONE or COLOR_EXTRA
    local piece = math.floor(tall / 2) - 1
    stand(track.extraTop, track.frame, markAt(extra), -MARK_OVER, piece, hex)
    stand(track.extraBottom, track.frame, markAt(extra), -MARK_OVER + tall - piece, piece, hex)
  else
    track.extraTop:SetHidden(true)
    track.extraBottom:SetHidden(true)
  end
  track.frame:SetHidden(false)
end

-- The plan's bar under one of the game's bars: made the first time there is
-- something to draw, drawn, or put away. On its own inside pcall, so a bar
-- that cannot be drawn never takes the words or the list's marks with it.
local function showTrack(key, name, parent, bar, mandatory, extra, rank, last)
  local track = state[key]
  if not mandatory or not bar then
    if track then track.frame:SetHidden(true) end
    return
  end
  if not track then
    if state.broken[key] then return end
    track = safe(makeTrack, name, parent, bar)
    if not track then
      state.broken[key] = true
      return
    end
    state[key] = track
  end
  safe(drawTrack, track, mandatory, extra, rank, last)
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

-- The selected line's header. `data` is the line the game has just put
-- there, when the game said so; otherwise the line the game left on the
-- header's bar. A header the game has hidden hides what is ours with it.
local function drawHeader(window, data, quiet)
  local info = window.skillInfo
  if not info then
    state.headerNote = "this Skills window has no header to draw by"
    return
  end
  local bar = info.xpBar and type(info.xpBar.GetControl) == "function" and info.xpBar:GetControl()
  if data == nil and bar and not info:IsHidden() then data = bar.skillLineData end
  local text, mandatory, extra, rank, last = nil, nil, nil, nil, nil
  if not quiet and data then
    mandatory, extra, rank, last = targetsOf(data)
    if mandatory then text = fullText(mandatory, extra, rank, "\n") end
  end
  if text or state.header then show(keyboardHeader(info), text) end
  showTrack("headerTrack", NAME .. "HeaderBar", info, bar, text and mandatory, extra, rank, last)

  local name = type(data) == "table" and type(data.GetName) == "function" and zo_strformat("<<1>>", data:GetName())
  if not name then
    state.headerNote = "no skill line in it"
  elseif quiet then
    state.headerNote = name .. ", marks put away"
  elseif not mandatory then
    state.headerNote = name .. ", no target"
  else
    state.headerNote = name .. " at rank " .. rank .. ", mandatory " .. mandatory .. ", extra " .. extra .. ", last rank " .. last .. (bar and "" or ", and no bar of the game's to draw under")
  end
end

local function drawKeyboard(data)
  local window = SKILLS_WINDOW
  if type(window) ~= "table" or not window.control or window.control:IsHidden() then return end
  local quiet = not isOn() or inCombat()

  -- On its own, so that the list's marks do not wait on the header.
  safe(drawHeader, window, data, quiet)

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
  local text, mandatory, extra, rank, last = nil, nil, nil, nil, nil
  if isOn() and not inCombat() then
    mandatory, extra, rank, last = targetsOf(skillLineData)
    if mandatory then text = fullText(mandatory, extra, rank, "   ") end
  end
  if not text and not state.footer then return end
  local bar = type(info.xpBar.GetControl) == "function" and info.xpBar:GetControl()
  if not bar then return end
  show(gamepadFooter(info, bar), text)
  showTrack("footerTrack", NAME .. "FooterBar", info, bar, text and mandatory, extra, rank, last)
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
  -- The keyboard window is watched three ways, each on its own, because any
  -- one of them can be taken by another addon (see the header).
  safe(function()
    -- The game fills a skill line's header through this global function;
    -- every caller looks it up by name, so no other hook can stand in front.
    if type(ZO_SkillLineInfo_Keyboard_Refresh) == "function" then
      SecurePostHook(_G, "ZO_SkillLineInfo_Keyboard_Refresh", function(header, skillLineData)
        local window = SKILLS_WINDOW
        if type(window) == "table" and header ~= nil and header == window.skillInfo then
          state.heard.header = state.heard.header + 1
          safe(drawKeyboard, skillLineData)
        end
      end)
    end
  end)
  safe(function()
    -- The window's own refresh and showing: these also speak when the header
    -- is put away (the subclassing entry) or the list is rebuilt.
    if type(ZO_SkillsManager) == "table" then
      local function after(window)
        if window == SKILLS_WINDOW then
          state.heard.window = state.heard.window + 1
          safe(drawKeyboard)
        end
      end
      if type(ZO_SkillsManager.RefreshSkillLineInfo) == "function" then SecurePostHook(ZO_SkillsManager, "RefreshSkillLineInfo", after) end
      if type(ZO_SkillsManager.OnShown) == "function" then SecurePostHook(ZO_SkillsManager, "OnShown", after) end
    end
  end)
  safe(function()
    -- The window opening, by its scene's own callback: no hook at all.
    local scene = KEYBOARD_SKILLS_SCENE
    if type(scene) == "table" and type(scene.RegisterCallback) == "function" and SCENE_SHOWN ~= nil then
      scene:RegisterCallback("StateChange", function(_, newState)
        if newState == SCENE_SHOWN or newState == SCENE_SHOWING then
          state.heard.opened = state.heard.opened + 1
          safe(drawKeyboard)
        end
      end)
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

-- What is loaded and what is drawn, in one line of chat: the player is the
-- only one who can see this file run.
local function check()
  local plan = readPlan()
  local function bar(key)
    local track = state[key]
    if state.broken[key] then return "could not be made" end
    if not track then return "not made yet" end
    if track.frame:IsHidden() then return "made, put away" end
    -- Where it stands on screen, beside where the game's bar ends.
    local function n(value) return tostring(math.floor((tonumber(value) or -1) + 0.5)) end
    local frame, under = track.frame, track.bar
    return "showing at " .. n(frame:GetLeft()) .. "," .. n(frame:GetTop())
      .. ", " .. n(frame:GetWidth()) .. " by " .. n(frame:GetHeight())
      .. " (the game's bar: " .. n(under:GetLeft()) .. " to " .. n(under:GetRight()) .. ", ends at " .. n(under:GetBottom()) .. ")"
  end
  -- Drawn afresh first, so the lines speak of now. Two lines: chat cuts long ones.
  redraw()
  local heard = state.heard
  say("Plan marks " .. VERSION
    .. ": " .. (isOn() and "on" or "off")
    .. "; targets for this character: " .. (plan and countLines(plan) or 0)
    .. "; watching the Skills window: " .. (state.hooked and "yes" or "no")
    .. " (header filled " .. heard.header .. ", window refreshed " .. heard.window .. ", opened " .. heard.opened .. ")"
    .. "; last problem: " .. (state.lastError or "none") .. ".")
  local window = SKILLS_WINDOW
  local open = type(window) == "table" and window.control and not window.control:IsHidden()
  say("Keyboard header: " .. (open and state.headerNote or "the Skills window is closed (open it, pick a line, then /nirnplan check)")
    .. "; bar under it: " .. bar("headerTrack")
    .. "; bar under the gamepad footer: " .. bar("footerTrack") .. ".")
end

local function command(argument)
  if type(Nirnside_PlanSetting) ~= "function" then return end
  local word = string.lower(tostring(argument or "")):match("^%s*(.-)%s*$")
  if word == "check" then
    check()
    return
  end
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
