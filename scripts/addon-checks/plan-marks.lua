-- A check of addon/NirnsideSnapshot/PlanMarks.lua against stand-ins for the
-- game's Skills windows. The game cannot be run here, so this is how a
-- change to the marks is checked before anyone sees it in game: it prints
-- what each label would say in each case, and stops on any global the
-- addon touches that the stand-ins do not hold.
--
-- Run it from the repository's root, with any Lua from 5.1 on:
--   lua -e "ADDON='addon/NirnsideSnapshot/PlanMarks.lua'" scripts/addon-checks/plan-marks.lua
unpack = table.unpack or unpack
local known = {}
setmetatable(_G, { __index = function(_, k) if not known[k] then error("the addon touched a global the game was not asked for: " .. tostring(k), 2) end end })
local function def(k, v) known[k] = true; rawset(_G, k, v) end
for _, k in ipairs({ "NirnsidePlan", "Nirnside_PlanSetting", "SKILLS_WINDOW", "GAMEPAD_SKILLS", "ZO_SkillsManager", "ZO_GamepadSkillLineXpBar_Setup", "ZO_SkillLineInfo_Keyboard_Refresh", "KEYBOARD_SKILLS_SCENE", "SCENE_SHOWN", "SCENE_SHOWING", "SecurePostHook", "IsUnitInCombat", "zo_iconFormatInheritColor", "CHAT_ROUTER", "d", "EVENT_PLAYER_COMBAT_STATE" }) do known[k] = true end

def("EVENT_ADD_ON_LOADED", 1); def("EVENT_PLAYER_ACTIVATED", 2); def("EVENT_PLAYER_COMBAT_STATE", 3)
def("CT_LABEL", 1); def("CT_TEXTURE", 2); def("CT_CONTROL", 3); def("DL_CONTROLS", 1)
for _, point in ipairs({ "LEFT", "RIGHT", "TOPLEFT", "TOPRIGHT", "BOTTOMLEFT", "BOTTOMRIGHT" }) do def(point, point) end
def("TEXT_ALIGN_LEFT", "left"); def("TEXT_ALIGN_RIGHT", "right")
local handlers, said, made, calls = {}, {}, {}, 0
def("EVENT_MANAGER", {
  RegisterForEvent = function(_, name, event, fn) handlers[name .. "|" .. event] = fn end,
  UnregisterForEvent = function(_, name, event) handlers[name .. "|" .. event] = nil end,
})
def("SLASH_COMMANDS", {})
def("CHAT_ROUTER", { AddSystemMessage = function(_, text) said[#said + 1] = text end })
def("zo_strformat", function(_, v) return (tostring(v):gsub("%^.*$", "")) end)
def("zo_iconFormatInheritColor", function(path, w, h) return "<tick>" end)
def("GetWorldName", function() return WORLD end); def("WORLD", "EU Megaserver")
def("GetCurrentCharacterId", function() return ME end); def("ME", "100")
local fighting = false
def("IsUnitInCombat", function() return fighting end)

-- Controls: only what a label is asked to do, and every call is counted.
local function control(name, hidden)
  local c = { name = name, hidden = hidden or false, text = nil, anchors = {} }
  function c:GetName() return self.name end
  function c:IsHidden() return self.hidden end
  function c:SetHidden(h) calls = calls + 1; self.hidden = h end
  function c:SetText(t) calls = calls + 1; self.text = t end
  function c:SetFont(f) self.font = f end
  function c:SetMouseEnabled(m) self.mouse = m end
  function c:SetExcludeFromResizeToFitExtents(e) self.excluded = e end
  function c:SetAnchor(point, to, toPoint, x, y) self.anchors[#self.anchors + 1] = point .. ">" .. to.name .. "." .. toPoint .. " " .. x .. "," .. y; self.x = x; self.y = y end
  function c:ClearAnchors() self.anchors = {} end
  function c:SetAnchorFill(to) self.fills = to.name end
  function c:SetDimensions(w, h) calls = calls + 1; self.w = w; self.h = h end
  function c:SetHeight(h) self.h = h end
  function c:GetWidth() return self.width or self.w or 315 end
  function c:GetHeight() return self.h or 20 end
  function c:GetLeft() return 432 end
  function c:GetRight() return 432 + self:GetWidth() end
  function c:GetTop() return 250 end
  function c:GetBottom() return 250 + self:GetHeight() end
  function c:SetDrawLayer(l) self.layer = l end
  function c:SetDrawLevel(l) self.level = l end
  function c:SetColor(r, g, b, a) assert(a ~= nil, "a colour without its alpha"); self.color = string.format("%02X%02X%02X", math.floor(r * 255 + 0.5), math.floor(g * 255 + 0.5), math.floor(b * 255 + 0.5)) end
  function c:SetHorizontalAlignment(a) self.align = a end
  return c
end
local refuse, asked = nil, 0
def("WINDOW_MANAGER", { CreateControl = function(_, name, parent, kind)
  asked = asked + 1
  if kind == refuse then error("this game makes no such control") end
  assert(not made[name], "a control was made twice: " .. name)
  local c = control(name, false); c.parent = parent; made[name] = c
  return c
end })

-- The game's hook: the original runs first, untouched, then the addon's function.
local hooks = {}
def("SecurePostHook", function(tbl, fname, fn)
  local original = assert(rawget(tbl, fname), "hooked a function that is not on that table: " .. fname)
  hooks[#hooks + 1] = fname
  rawset(tbl, fname, function(...) local r = { original(...) }; fn(...); return unpack(r) end)
end)

-- Skill lines.
local function line(id, name, rank, opts)
  opts = opts or {}
  local l = { id = id, name = name, rank = rank }
  function l:GetId() return self.id end
  function l:GetName() return self.name end
  function l:GetCurrentRank() return self.rank end
  function l:IsAvailable() return opts.unknown ~= true end
  function l:IsProgressionAccountWide() return false end
  function l:IsClassSkillLine() return false end
  function l:IsClassMastery() return opts.mastery == true end
  return l
end
local LINES = {
  scrying = line(1, "Scrying^n", 0),
  excavation = line(2, "Excavation", 5),
  soul = line(3, "Soul Magic", 6),
  bow = line(4, "Bow", 50),
  psijic = line(5, "Psijic Order", 1, { unknown = true }),
  mastery = line(6, "Class Mastery", 0, { mastery = true }),
  legerdemain = line(7, "Legerdemain", 3),
}

-- The keyboard window.
-- As the game does it (zo_skills.lua, skillscomponents_keyboard.lua): the
-- window's refresh shows the header and fills it through a global function,
-- which leaves the line on the header's bar; the subclassing entry and
-- Class Mastery hide the header instead.
local Manager = {}; Manager.__index = Manager
local headerBar = control("HeaderBar"); headerBar.width = 315
local function gameFill(header, data) header.xpBar:GetControl().skillLineData = data end
local function gameRefresh(self)
  local data = self.selected
  if data and not data.isSubclassingNode and not (data.IsClassMastery and data:IsClassMastery()) then
    self.skillInfo.hidden = false
    ZO_SkillLineInfo_Keyboard_Refresh(self.skillInfo, data)
  else
    self.skillInfo.hidden = true
  end
  return "the game's own answer"
end
function Manager:GetSelectedSkillLineData() return self.selected end
def("ZO_SkillsManager", Manager)
local window = setmetatable({ control = control("ZO_Skills", true), skillInfo = control("ZO_SkillsSkillInfo"), skillLineIdToNode = {} }, Manager)
window.skillInfo.xpBar = { GetControl = function() return headerBar end }
def("SKILLS_WINDOW", window)
def("SCENE_SHOWING", "showing"); def("SCENE_SHOWN", "shown")
local sceneCallbacks = {}
def("KEYBOARD_SKILLS_SCENE", { RegisterCallback = function(_, name, fn) sceneCallbacks[#sceneCallbacks + 1] = fn end })
local function openWindow() window.control.hidden = false; window:OnShown(); for _, fn in ipairs(sceneCallbacks) do fn("hidden", "showing"); fn("showing", "shown") end end
-- A new session of the game: its own functions back as the game wrote them.
local function game()
  Manager.RefreshSkillLineInfo = gameRefresh; Manager.OnShown = function() end
  rawset(window, "RefreshSkillLineInfo", nil); rawset(window, "OnShown", nil)
  rawset(_G, "ZO_SkillLineInfo_Keyboard_Refresh", gameFill)
  sceneCallbacks = {}; headerBar.skillLineData = nil
end
game()
local entries = {}
local function node(i, data)
  entries[i] = entries[i] or control("Entry" .. i)
  local n = { control = entries[i], data = data }
  function n:GetControl() return self.control end
  function n:GetData() return self.data end
  return n
end
local function build(order)
  window.skillLineIdToNode = {}
  for i, key in ipairs(order) do window.skillLineIdToNode[LINES[key].id] = node(i, LINES[key]) end
end

-- The gamepad screen.
local footerBar = control("FooterBar"); footerBar.width = 200
local footer = control("ZO_GamepadSkillsTopLevelSkillInfo", true)
footer.xpBar = { GetControl = function() return footerBar end }
footer.name = control("FooterName")
def("GAMEPAD_SKILLS", { skillInfo = footer, categoryList = { GetTargetData = function() return { skillLineData = GP_TARGET } end } })
def("GP_TARGET", LINES.scrying)
local gpCalls = 0
def("ZO_GamepadSkillLineXpBar_Setup", function() gpCalls = gpCalls + 1 end)

-- The setting the snapshot file keeps.
local setting = nil
def("Nirnside_PlanSetting", function(v) if v ~= nil then setting = (v == true) end return setting == true end)

local function label(name) local c = made[name]; if not c then return "(never made)" end return c.hidden and "(hidden)" or c.text end
local function nav() local out = {} for i = 1, #entries do local c = made["Entry" .. i .. "NirnsidePlanMarks"]; out[#out + 1] = "Entry" .. i .. "=" .. ((c and not c.hidden) and c.text or "-") end return table.concat(out, "  ") end
-- The plan's bar, in words: what is filled, and where each mark stands.
local COLORS = { B9A6F7 = "violet", ["73B8F2"] = "blue", ["6FD9A8"] = "green" }
local function bar(name)
  local frame = made[name]
  if not frame then return "(never made)" end
  if frame.hidden then return "(hidden)" end
  local out = {}
  local function fill(key)
    local p = made[name .. key]
    if p and not p.hidden then out[#out + 1] = string.format("%s %d-%d", COLORS[p.color] or p.color, p.x, p.x + p.w) end
  end
  fill("First"); fill("Second")
  if #out == 0 then out[1] = "empty" end
  local m, top, bottom = made[name .. "Mandatory"], made[name .. "ExtraTop"], made[name .. "ExtraBottom"]
  if m and not m.hidden then out[#out + 1] = string.format("| solid %s mark at %d", COLORS[m.color], m.x) end
  if top and not top.hidden then out[#out + 1] = string.format("| broken %s mark at %d (%s)", COLORS[top.color], top.x, (bottom and not bottom.hidden and bottom.x == top.x and bottom.y > top.y + top.h) and "two pieces" or "NOT TWO PIECES") end
  return table.concat(out, " ")
end
local function load(plan)
  handlers = {}; rawset(_G, "NirnsidePlan", plan)
  assert(loadfile(ADDON))()
  handlers["NirnsidePlanMarks|1"](1, "Another")
  handlers["NirnsidePlanMarks|1"](1, "NirnsideSnapshot")
  local h = handlers["NirnsidePlanMarks|2"]; if h then h(2, true) end
end
local PLAN = { version = 1, region = "EU", characters = {
  ["100"] = { Scrying = { 0, 7, 10 }, Excavation = { 4, 7, 10 }, ["Soul Magic"] = { 6, 0, 6 }, Bow = { 42, 50, 50 }, ["Psijic Order"] = { 3, 0 }, ["Class Mastery"] = { 1, 0 } },
  ["200"] = { Scrying = { 10, 0 } },
} }

print("== 1. marks off (the default): nothing is hooked, nothing is made")
load(PLAN)
window.selected = LINES.scrying; build({ "scrying", "excavation" }); openWindow(); window:RefreshSkillLineInfo()
print("hooks", #hooks, "| controls made", next(made) == nil and 0 or "some", "| still on PLAYER_ACTIVATED", handlers["NirnsidePlanMarks|2"] ~= nil)

print("== 2. /nirnplan with the Skills window open")
SLASH_COMMANDS["/nirnplan"]("")
print("said:", said[#said])
print("hooks:", table.concat(hooks, ", "))
print("header:", label("NirnsidePlanMarksHeader"), "| anchor", made["NirnsidePlanMarksHeader"].anchors[1], "| mouse", made["NirnsidePlanMarksHeader"].mouse, "| left out of sizing", made["NirnsidePlanMarksHeader"].excluded)
print("list:  ", nav(), "| anchor", made["Entry1NirnsidePlanMarks"].anchors[1])
local hb = made["NirnsidePlanMarksHeaderBar"]
print("bar:   ", bar("NirnsidePlanMarksHeaderBar"), "| under the game's bar:", table.concat(hb.anchors, " + "), "| high", hb.h, "| mouse", hb.mouse, "| left out of sizing", hb.excluded)

local ground, first, mark = made["NirnsidePlanMarksHeaderBarGround"], made["NirnsidePlanMarksHeaderBarFirst"], made["NirnsidePlanMarksHeaderBarExtraTop"]
print("drawing order: layer", ground.layer, first.layer, mark.layer, "| levels: ground", ground.level, "fill", first.level, "mark", mark.level)
SLASH_COMMANDS["/nirnplan"]("check"); print("check:", said[#said - 1]); print("      ", said[#said])

print("== 3. each line selected in turn")
build({ "scrying", "excavation", "soul", "bow", "psijic", "mastery", "legerdemain" })
for _, key in ipairs({ "excavation", "soul", "bow", "psijic", "mastery", "legerdemain" }) do
  window.selected = LINES[key]; local answer = window:RefreshSkillLineInfo()
  print(string.format("%-12s rank %-3d header: %s", key, LINES[key].rank, tostring(label("NirnsidePlanMarksHeader")):gsub("\n", " / ")), answer == "the game's own answer" and "" or "THE GAME'S ANSWER WAS LOST")
  print(string.format("%-12s          bar:    %s", "", bar("NirnsidePlanMarksHeaderBar")))
end
print("list:  ", nav())

print("== 4. the list is rebuilt in another order: marks follow the lines, not the controls")
build({ "legerdemain", "bow", "scrying" }); window.selected = { isSubclassingNode = true }; window:RefreshSkillLineInfo()
print("list:  ", nav()); print("header:", label("NirnsidePlanMarksHeader"), "| bar:", bar("NirnsidePlanMarksHeaderBar"))

print("== 5. a rank gained: the mark follows the game's rank, not the save's")
LINES.scrying.rank = 7; window.selected = LINES.scrying; window:RefreshSkillLineInfo()
print("header:", label("NirnsidePlanMarksHeader")); print("bar:   ", bar("NirnsidePlanMarksHeaderBar")); print("list:  ", nav())
for _, r in ipairs({ 2, 5, 10 }) do LINES.excavation.rank = r; window.selected = LINES.excavation; window:RefreshSkillLineInfo(); print("excavation at rank " .. r .. ":", bar("NirnsidePlanMarksHeaderBar")) end
LINES.excavation.rank = 5; window.selected = LINES.scrying
LINES.scrying.rank = 0

print("== 6. combat: marks are put away and nothing else is done; they return after")
fighting = true; window:RefreshSkillLineInfo()
print("header:", label("NirnsidePlanMarksHeader"), "| bar:", bar("NirnsidePlanMarksHeaderBar"), "| list:", nav())
fighting = false; handlers["NirnsidePlanMarks|3"](3, false)
print("header:", label("NirnsidePlanMarksHeader"), "| bar:", bar("NirnsidePlanMarksHeaderBar"), "| list:", nav())

print("== 7. the window closed: a refresh costs nothing")
window.control.hidden = true; local before = calls
for _ = 1, 1000 do window:RefreshSkillLineInfo() end
print("control calls during 1000 refreshes with the window closed:", calls - before)
window.control.hidden = false

print("== 8. gamepad: the footer of the selected line, and only that bar")
footer.hidden = false
ZO_GamepadSkillLineXpBar_Setup(LINES.excavation, { other = true }, nil, false)
print("after a row's own bar:", label("NirnsidePlanMarksFooter"))
ZO_GamepadSkillLineXpBar_Setup(LINES.excavation, footer.xpBar, footer.name, true)
print("footer:", label("NirnsidePlanMarksFooter"), "| anchor", made["NirnsidePlanMarksFooter"].anchors[1], "| the game's function ran", gpCalls, "times")
print("bar:   ", bar("NirnsidePlanMarksFooterBar"), "| under the game's bar:", table.concat(made["NirnsidePlanMarksFooterBar"].anchors, " + "))
ZO_GamepadSkillLineXpBar_Setup(LINES.legerdemain, footer.xpBar, footer.name, true)
print("a line with no target:", label("NirnsidePlanMarksFooter"), "| bar:", bar("NirnsidePlanMarksFooterBar"))

print("== 9. /nirnplan off, then on")
SLASH_COMMANDS["/nirnplan"]("off"); print("said:", said[#said]); print("header:", label("NirnsidePlanMarksHeader"), "| bar:", bar("NirnsidePlanMarksHeaderBar"), "| list:", nav(), "| footer:", label("NirnsidePlanMarksFooter"), "| its bar:", bar("NirnsidePlanMarksFooterBar"))
SLASH_COMMANDS["/nirnplan"](" ON "); print("header:", label("NirnsidePlanMarksHeader"), "| footer:", label("NirnsidePlanMarksFooter"), "| hooks still", #hooks)

print("== 10. next session, marks on: hooked at load, drawn when the window opens")
hooks = {}; made = {}; entries = {}; game()
window.control.hidden = true; load(PLAN)
print("hooks:", table.concat(hooks, ", "), "| controls made yet:", next(made) ~= nil)
build({ "scrying", "excavation" }); window.selected = LINES.excavation; headerBar.skillLineData = LINES.excavation; openWindow()
print("header:", tostring(label("NirnsidePlanMarksHeader")):gsub("\n", " / ")); print("bar:   ", bar("NirnsidePlanMarksHeaderBar")); print("list:  ", nav())

print("== 11. plans that are not for this character or this game")
local function try(what, plan, me, world)
  hooks = {}; made = {}; entries = {}; said = {}; game()
  rawset(_G, "ME", me or "100"); rawset(_G, "WORLD", world or "EU Megaserver")
  load(plan); SLASH_COMMANDS["/nirnplan"]("on")
  print(string.format("%-34s hooks %d | %s", what, #hooks, said[#said]))
end
try("no plan file written yet", nil)
try("another character", PLAN, "300")
try("the other megaserver", PLAN, "100", "NA Megaserver")
try("a newer format", { version = 2, region = "EU", characters = PLAN.characters })
try("a broken file", { version = 1, region = "EU", characters = "oops" })
try("this character, second on the list", PLAN, "200")

print("== 11b. a game that cannot make the bar: the words and the list's marks still show, and it is not tried again")
hooks = {}; made = {}; entries = {}; said = {}; game()
rawset(_G, "ME", "100"); rawset(_G, "WORLD", "EU Megaserver"); refuse = 2
load(PLAN); window.control.hidden = false; build({ "scrying", "excavation" }); window.selected = LINES.excavation
SLASH_COMMANDS["/nirnplan"]("on")
local before = asked
for _ = 1, 50 do window:RefreshSkillLineInfo() end
print("header:", tostring(label("NirnsidePlanMarksHeader")):gsub("\n", " / ")); print("list:  ", nav()); print("controls asked for during 50 more refreshes:", asked - before)
SLASH_COMMANDS["/nirnplan"]("check"); print("check:", said[#said - 1]); print("      ", said[#said])
refuse = nil

print("== 11c. another addon has put its own functions on the Skills window itself, before ours")
-- As an addon does with ZO_PostHook on SKILLS_WINDOW: the window now has its
-- own entry, which calls the function its class had at that moment. A hook
-- set on the class afterwards is never reached through the window.
hooks = {}; made = {}; entries = {}; said = {}; game()
for _, fname in ipairs({ "RefreshSkillLineInfo", "OnShown" }) do
  local original = Manager[fname]
  rawset(window, fname, function(...) local r = { original(...) }; return unpack(r) end)
end
window.control.hidden = true; load(PLAN)
build({ "scrying", "excavation", "legerdemain" }); window.selected = LINES.legerdemain; openWindow()
print("opened on a line with no target: header", label("NirnsidePlanMarksHeader"), "| list:", nav())
for _, key in ipairs({ "excavation", "scrying", "legerdemain", "excavation" }) do
  window.selected = LINES[key]; window:RefreshSkillLineInfo()
  print(string.format("picked %-12s header: %-58s bar: %s", key, tostring(label("NirnsidePlanMarksHeader")):gsub("\n", " / "), bar("NirnsidePlanMarksHeaderBar")))
end
SLASH_COMMANDS["/nirnplan"]("check"); print("check:", said[#said - 1]); print("      ", said[#said])
window.control.hidden = true; SLASH_COMMANDS["/nirnplan"]("check"); print("closed:", said[#said]); window.control.hidden = false

print("== 12. a game without SecurePostHook, and one without the setting")
rawset(_G, "SecurePostHook", nil); try("no SecurePostHook", PLAN)
rawset(_G, "Nirnside_PlanSetting", nil); said = {}; load(PLAN); SLASH_COMMANDS["/nirnplan"]("on"); print("no setting function: said", #said, "| controls", next(made) ~= nil)
