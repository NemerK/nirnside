import { test } from "node:test";
import assert from "node:assert/strict";
import type { OrreryEvent } from "../orrery/events";
import { SCOPE, SCOPE_REACH, SCOPE_RINGS, layScope, scopeRadius } from "./scope";

const NOW = 1_800_000_000;
const ev = (characterId: string | null, inSeconds: number, kind: OrreryEvent["kind"] = "research", label = "Blacksmithing: Axe"): OrreryEvent => ({
  at: NOW + inSeconds,
  kind,
  characterId,
  characterName: characterId,
  label,
  href: characterId ? `/pulsar/c/${characterId}/crafting` : "",
});
const members = [
  { id: "a", name: "Faris Ibn-Jabber" },
  { id: "b", name: "Roland" },
  { id: "c", name: "Casien-of-the-Marsh" },
  { id: "d", name: "Gaia" },
];
const href = (id: string) => `/pulsar/c/${id}`;
const far = (p: { x: number; y: number }) => Math.hypot(p.x - SCOPE.cx, p.y - SCOPE.cy);

test("time is distance: sooner is nearer, and nothing leaves the scope", () => {
  assert.equal(scopeRadius(0), SCOPE.near);
  assert.equal(scopeRadius(-500), SCOPE.near);
  assert.equal(scopeRadius(SCOPE_REACH), SCOPE.rim);
  assert.equal(scopeRadius(SCOPE_REACH * 4), SCOPE.rim, "what is further than the scope sees sits on the rim");
  let last = 0;
  for (const s of [60, 600, 3600, 6 * 3600, 86_400, 7 * 86_400, 30 * 86_400]) {
    const r = scopeRadius(s);
    assert.ok(r > last, `${s}s is further out than what came before it`);
    last = r;
  }
  // The next hour is given real room: it is what matters most.
  assert.ok(scopeRadius(3600) - SCOPE.near > 20);
  assert.deepEqual(SCOPE_RINGS.map((r) => r.label), ["1h", "6h", "1d", "7d", "30d"]);
  assert.equal(SCOPE_RINGS.at(-1)!.r, SCOPE.rim);
});

test("every character has a bearing of their own, and their name stands outside the rim on their side", () => {
  const scope = layScope({ now: NOW, ready: [], upcoming: [] }, members, href);
  assert.equal(scope.spokes.length, 4);
  assert.equal(new Set(scope.spokes.map((s) => s.turn)).size, 4);
  for (const s of scope.spokes) {
    assert.ok(Math.abs(far(s) - SCOPE.rim) < 0.2);
    assert.ok(far({ x: s.labelX, y: s.labelY }) > SCOPE.rim);
    assert.equal(s.anchor, s.labelX > SCOPE.cx ? "start" : "end");
    assert.equal(s.href, `/pulsar/c/${s.id}`);
  }
  assert.deepEqual(scope.spokes.map((s) => s.short), ["Faris", "Roland", "Casien", "Gaia"]);
});

test("what is ready is one blip a character at the core, saying how many", () => {
  const sky = { now: NOW, ready: [ev("a", -10), ev("a", -500, "research", "Clothing: Hat"), ev("a", -900, "riding", "Riding lesson"), ev("c", -5)], upcoming: [ev(null, 3600, "reset", "Daily reset")] };
  const scope = layScope(sky, members, href);
  const a = scope.spokes[0];
  assert.equal(a.ready, 3);
  assert.equal(a.blips.length, 1);
  assert.equal(a.blips[0].count, 3);
  assert.ok(a.blips[0].ready);
  assert.ok(Math.abs(far(a.blips[0]) - SCOPE.ready) < 0.2);
  assert.match(a.blips[0].label, /^3 ready: /);
  assert.equal(scope.spokes[2].blips[0].label, "Blacksmithing: Axe", "one thing ready is named as itself");
  assert.equal(scope.ready, 4);
  assert.equal(scope.spokes[1].blips.length, 0);
});

test("what is coming sits on its character's spoke, as far out as it is from now; the reset is a ring", () => {
  const sky = { now: NOW, ready: [], upcoming: [ev("b", 1800), ev(null, 7200, "reset", "Daily reset"), ev("b", 86_400, "riding", "Riding lesson"), ev("d", 40 * 86_400)] };
  const scope = layScope(sky, members, href);
  const b = scope.spokes[1];
  assert.equal(b.blips.length, 2);
  assert.ok(Math.abs(far(b.blips[0]) - scopeRadius(1800)) < 0.2);
  assert.ok(Math.abs(far(b.blips[1]) - scopeRadius(86_400)) < 0.2);
  assert.equal(b.blips[0].turn, b.turn);
  assert.equal(b.next, NOW + 1800);
  assert.ok(Math.abs(far(scope.spokes[3].blips[0]) - SCOPE.rim) < 0.2, "forty days is on the rim");
  assert.deepEqual(scope.reset, { r: scopeRadius(7200), at: NOW + 7200 });
  assert.equal(scope.coming, 3, "the reset is the account's: it is not anybody's blip");
});

test("blips that would land on each other step aside along the spoke, and stay at their distance", () => {
  const sky = { now: NOW, ready: [], upcoming: [ev("a", 86_400), ev("a", 86_400 + 60, "research", "Clothing: Hat"), ev("a", 86_400 + 120, "research", "Woodworking: Bow")] };
  const scope = layScope(sky, members, href);
  const [x, y, z] = scope.spokes[0].blips;
  assert.equal(x.turn, scope.spokes[0].turn);
  assert.notEqual(y.turn, x.turn);
  assert.notEqual(z.turn, y.turn);
  for (const p of [x, y, z]) assert.ok(Math.abs(far(p) - scopeRadius(p.at - NOW)) < 0.2);
  const gap = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);
  assert.ok(gap(x, y) > 6 && gap(x, z) > 6 && gap(y, z) > 6);
});

test("nobody on the roster is still a scope", () => {
  const scope = layScope({ now: NOW, ready: [], upcoming: [ev(null, 100, "reset", "Daily reset")] }, [], href);
  assert.deepEqual(scope.spokes, []);
  assert.equal(scope.ready, 0);
  assert.ok(scope.reset);
});
