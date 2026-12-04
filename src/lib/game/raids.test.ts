import assert from "node:assert/strict";
import { test } from "node:test";
import { placeSetupGear } from "./setup-ready";
import { addDays, addMonths, dayDistance, findPage, isDay, isTime, monthWeeks, nextRaidDay, normalizeRaid, raidDays, raidState, readSeat, weekday, type CharacterOption, type PageOption, type RaidSeat } from "./raids";

test("days: real dates only, and plain arithmetic across months and leap years", () => {
  assert.ok(isDay("2026-12-04"));
  assert.ok(!isDay("2026-02-30"));
  assert.ok(!isDay("2026-2-3"));
  assert.ok(isTime("20:30") && isTime("00:00") && !isTime("24:00") && !isTime("8:30"));
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(weekday("2026-12-04"), 5, "4 December 2026 is a Friday");
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2026-01", -1), "2025-12");
});

test("a month's page is whole weeks from the chosen first day", () => {
  const monday = monthWeeks("2026-12", 1);
  assert.equal(monday[0][0], "2026-11-30");
  assert.equal(monday.at(-1)!.at(-1), "2027-01-03");
  assert.equal(monday.length, 5);
  const sunday = monthWeeks("2026-12", 0);
  assert.equal(sunday[0][0], "2026-11-29");
  assert.equal(sunday.at(-1)!.at(-1), "2027-01-02");
  assert.ok(monthWeeks("2026-02", 0).every((w) => w.length === 7));
  assert.equal(monthWeeks("2026-02", 0).length, 4, "February 2026 starts on a Sunday and fills four weeks");
});

test("a raid falls once, or every week from its first day on", () => {
  const once = { day: "2026-12-10", repeat: "none" as const };
  assert.deepEqual(raidDays(once, "2026-12-01", "2026-12-31"), ["2026-12-10"]);
  assert.deepEqual(raidDays(once, "2026-12-11", "2026-12-31"), []);
  const weekly = { day: "2026-12-10", repeat: "weekly" as const };
  assert.deepEqual(raidDays(weekly, "2026-12-01", "2026-12-31"), ["2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"]);
  assert.deepEqual(raidDays(weekly, "2027-01-01", "2027-01-14"), ["2027-01-07", "2027-01-14"]);
  assert.deepEqual(raidDays(weekly, "2026-11-01", "2026-12-09"), [], "not before it starts");
  assert.equal(nextRaidDay(once, "2026-12-10"), "2026-12-10", "today still counts");
  assert.equal(nextRaidDay(once, "2026-12-11"), null);
  assert.equal(nextRaidDay(weekly, "2026-12-11"), "2026-12-17");
  assert.equal(nextRaidDay(weekly, "2026-12-17"), "2026-12-17");
  assert.equal(dayDistance("2026-12-10", "2026-12-04"), "in 6 days");
  assert.equal(dayDistance("2026-12-05", "2026-12-04"), "tomorrow");
});

test("what the player typed is tidied, and refused in words when it cannot be a raid", () => {
  assert.deepEqual(normalizeRaid({ title: "  ", day: "2026-12-10", time: "20:00" }), { error: "Give the raid a name." });
  assert.deepEqual(normalizeRaid({ title: "vCR", day: "soon", time: "20:00" }), { error: "Pick the raid's day." });
  const ok = normalizeRaid({
    title: "  vCR+3   prog ",
    day: "2026-12-10",
    time: "20:00",
    repeat: "weekly",
    note: " bring pots ",
    seats: [{ characterId: "1", zone: "GEN", pageId: 5, pageName: "Mind Mender", setups: [{ index: 0, name: "Boss" }, { index: "x" }] }, { characterId: "2" }, { zone: "GEN" }, null],
  });
  assert.ok("plan" in ok);
  assert.equal(ok.plan.title, "vCR+3 prog");
  assert.equal(ok.plan.repeat, "weekly");
  assert.equal(ok.plan.note, "bring pots");
  assert.deepEqual(ok.plan.seats, [
    { characterId: "1", zone: "GEN", pageId: 5, pageName: "Mind Mender", setups: [{ index: 0, name: "Boss" }] },
    { characterId: "2", zone: null, pageId: null, pageName: "", setups: null },
  ]);
});

const gear = (where: "worn" | "bag" | "bank" | "elsewhere", uid: string) => placeSetupGear([{ slot: "Head", name: `Helm ${uid}`, setName: null, trait: null, mythic: false, uid, where }], null);
const page = (pageId: number, pageName: string, setups: PageOption["setups"]): PageOption => ({ zone: "GEN", zoneName: "General", pageId, pageName, title: pageName || `Page ${pageId}`, setups });
const tank: CharacterOption = {
  id: "1",
  name: "Gurslag",
  className: "Dragonknight",
  lastSeen: 1,
  pages: [
    page(1, "", [{ index: 0, name: "Trash", pieces: gear("worn", "a") }]),
    page(5, "Mind Mender", [
      { index: 0, name: "Trash", pieces: gear("worn", "a") },
      { index: 1, name: "Ansuul", pieces: gear("bank", "b") },
      { index: 2, name: "Chimera", pieces: gear("bag", "c") },
    ]),
  ],
};
const bare: CharacterOption = { id: "2", name: "Faris", className: "Templar", lastSeen: 1, pages: [] };
const seat = (more: Partial<RaidSeat>): RaidSeat => ({ characterId: "1", zone: "GEN", pageId: 5, pageName: "Mind Mender", setups: null, ...more });

test("a seat reads the linked page as the latest save has it", () => {
  const whole = readSeat(seat({}), [tank, bare]);
  assert.equal(whole.problem, null);
  assert.equal(whole.setups.length, 3);
  assert.equal(whole.readiness.state, "not-ready", "one setup's helm is in the bank");
  assert.equal(whole.readiness.bank, 1);

  const picked = readSeat(seat({ setups: [{ index: 0, name: "Trash" }, { index: 2, name: "Chimera" }] }), [tank]);
  assert.equal(picked.readiness.state, "ready");
  assert.deepEqual(picked.setups.map((s) => s.name), ["Trash", "Chimera"]);

  // The setup moved up a place in Wizard's Wardrobe since: it is found by its name.
  const moved = readSeat(seat({ setups: [{ index: 3, name: "Chimera" }] }), [tank]);
  assert.deepEqual(moved.setups.map((s) => s.index), [2]);
  assert.equal(moved.readiness.state, "ready");

  const gone = readSeat(seat({ setups: [{ index: 0, name: "Trash" }, { index: 4, name: "Twelvane" }] }), [tank]);
  assert.deepEqual(gone.lost, ["Twelvane"]);
  assert.equal(gone.readiness.state, "unknown", "a setup that is gone is not called ready");
});

test("a page is found again by its name when its number moved, and seats say what is wrong", () => {
  assert.equal(findPage(tank.pages, { zone: "GEN", pageId: 6, pageName: "Mind Mender" })?.pageId, 5);
  assert.equal(findPage(tank.pages, { zone: "GEN", pageId: 1, pageName: "" })?.pageId, 1);
  assert.equal(findPage(tank.pages, { zone: "CR", pageId: 1, pageName: "" }), null);
  assert.equal(readSeat(seat({ characterId: "9" }), [tank]).problem, "character-gone");
  assert.equal(readSeat(seat({ characterId: "2", zone: null }), [tank, bare]).problem, "no-setups");
  assert.equal(readSeat(seat({ zone: null }), [tank]).problem, "not-linked");
  assert.equal(readSeat(seat({ zone: "CR" }), [tank]).problem, "page-gone");
});

test("a raid is ready only when everyone going is", () => {
  const ready = readSeat(seat({ setups: [{ index: 0, name: "Trash" }] }), [tank]);
  const not = readSeat(seat({}), [tank]);
  const unlinked = readSeat(seat({ zone: null }), [tank]);
  assert.equal(raidState([]), "empty");
  assert.equal(raidState([ready]), "ready");
  assert.equal(raidState([ready, unlinked]), "unknown");
  assert.equal(raidState([ready, unlinked, not]), "not-ready");
});
