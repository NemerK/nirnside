import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { designBody, designMarkup, fxPieces } from "../../components/aspect/one";
import { BACK_FORM, CROSS_ARM, LINE_SIGN, LINE_WORDS, SPINE_FORM, THROWN } from "../../components/aspect/one-data";
import type { AspectClass } from "./classes";
import { LINES, LINE_KEYS, places, type LineKey } from "./lines";

const CLASSES = ["templar", "dk", "sorc", "nb", "warden", "necro", "arc"] as const;
const ROLES = ["dd", "tank", "healer", null] as const;

/**
 * Every piece of every class's picture, by its place there: [group][child]
 * is the piece's class names. The single design takes pieces by place
 * (one.ts), so a piece added, removed or moved in fx-data.ts shows here
 * first: mend this table, and look at every recipe in one.ts that names a
 * place in that group.
 */
const PLACES: Record<AspectClass, string[][]> = {
  templar: [
    ["em over"],
    ["sunrays amb", "sun"],
    ["jab", "jab", "jab", "sigil", "boom", "beamray"],
    ["skyspear", "burst"],
    ["blaze amb"],
    ["sunshield over", "flamering amb over"],
    ["ritual"],
    ["gnd wide", "gnd", "lightfall", "motes amb over"],
  ],
  dk: [
    ["molten", "embers amb over", "em over"],
    ["flash", "lash"],
    ["orbs over", "fist", "boom", "standard", "standring amb"],
    ["wings"],
    ["spikes talons", "chain", "flamering amb over", "spikes talons far"],
    ["cracks"],
    ["shell over", "ash", "cauter amb"],
  ],
  sorc: [
    ["em over"],
    ["storm amb", "bolt"],
    ["daggers over", "shot flat", "pool"],
    ["negate", "xtal", "xtal", "xtal", "xtal", "xtal", "xtal", "xtal"],
    ["ward over", "sparks amb over"],
    ["portal"],
    ["matri amb", "siphon amb", "motes amb over"],
  ],
  nb: [
    ["em over"],
    ["slash", "slash", "mark over"],
    ["pips over", "bow", "jab arrow"],
    ["path"],
    ["dome", "smoke amb", "after amb"],
    ["veil", "veil rt"],
    ["siphon amb"],
    ["pulse", "pulse"],
  ],
  warden: [
    ["em over"],
    ["racer", "netch amb over"],
    ["bear", "fissure", "swarm amb"],
    ["frost", "spikes"],
    ["xtal icy", "xtal icy", "xtal icy", "xtal icy", "xtal icy", "xtal icy", "xtal icy", "slab", "sleet amb"],
    ["vine", "leaves amb over"],
    ["shrooms", "grove amb"],
  ],
  necro: [
    ["em over"],
    ["pulse", "shot arc", "boom"],
    ["shot arc", "boom", "gnd yard", "colossus", "slam", "slam", "slam"],
    ["scythe", "hand", "hand", "hand", "bones over"],
    ["totem", "slam fear amb"],
    ["siphon amb", "wisps amb over"],
    ["ghost amb", "ritual", "gnd"],
  ],
  arc: [
    ["crux over", "em over"],
    ["tome", "pages amb", "eye"],
    ["beamray", "shot flat", "shot flat", "shot flat", "tent"],
    ["tent", "tent", "tent", "tent"],
    ["runes"],
    ["ward over", "gnd", "shot flat"],
    ["cascade", "chak amb", "chak amb", "portal", "portal", "glyphic amb", "ritual", "flecks amb over"],
  ],
};

test("the class pictures are cut where the recipes expect: every piece is in its place", () => {
  for (const cls of CLASSES) {
    const found = fxPieces(cls).map((g) => g.map((p) => (/class="([^"]*)"/.exec(p)?.[1] ?? "?").trim()));
    assert.deepEqual(found, PLACES[cls], `${cls}'s picture has changed: see the note on PLACES`);
  }
});

/** Every set of three the game allows for a leading line: one more of the class's own and one borrowed, or two borrowed from two other classes. */
function combinations(lead: LineKey): [LineKey, LineKey, LineKey][] {
  const own = LINES[lead].cls;
  const of = (c: AspectClass) => LINE_KEYS.filter((k) => LINES[k].cls === c);
  const others = CLASSES.filter((c) => c !== own);
  const out: [LineKey, LineKey, LineKey][] = [];
  for (const o of of(own)) if (o !== lead) for (const c of others) for (const b of of(c)) out.push([lead, o, b]);
  for (let i = 0; i < others.length; i++) for (let j = i + 1; j < others.length; j++) for (const x of of(others[i])) for (const y of of(others[j])) out.push([lead, x, y]);
  return out;
}

test("every combination the game allows is one design, in every role, and it is Nirnside's own drawing and nothing else", () => {
  let n = 0;
  const behind = new Set<LineKey>();
  const crossing = new Set<LineKey>();
  for (const lead of LINE_KEYS) {
    const all = combinations(lead);
    assert.equal(all.length, 171, lead);
    for (const [, a, b] of all) {
      const d = { own: LINES[lead].cls, lead, ...places(a, b) };
      behind.add(d.back);
      crossing.add(d.cross);
      for (const role of ROLES) {
        const html = designBody(d, role);
        n++;
        // One flash, one light where they meet, the sparks in the three classes' colours; two arms crossed.
        assert.equal(html.split('class="one-flash').length - 1, 1);
        assert.equal(html.split('class="o-glint"').length - 1, 1);
        assert.equal(html.split('class="one-sparks"').length - 1, 1);
        assert.equal(html.split('class="o-blade"').length - 1, 2);
        assert.ok(!html.includes("undefined") && !html.includes("null") && !html.includes("NaN"), `${lead} ${a} ${b} ${role}: a hole in the markup`);
        // A layer is in the light of one of the three classes, never a fourth.
        const mine = new Set([LINES[lead].cls, LINES[a].cls, LINES[b].cls]);
        for (const m of html.matchAll(/class="lay c-(\w+)/g)) assert.ok(mine.has(m[1] as AspectClass), `${lead} ${a} ${b} ${role}: a layer of ${m[1]}`);
        if (role === ROLES[0]) {
          for (const bad of ["<script", "href=", "src=", "url(", "<image", "<use", "javascript:"]) assert.ok(!html.includes(bad), `carries ${bad}`);
          assert.ok(!/\son[a-z]+=/.test(html), "carries a handler");
        }
      }
    }
  }
  assert.equal(n, 3591 * 4);
  assert.equal(behind.size, 21, "every line can stand behind");
  assert.equal(crossing.size, 21, "every line can cross");
});

test("about the emblem is the leading line alone, and it differs with the role", () => {
  for (const lead of LINE_KEYS) {
    const own = LINES[lead].cls;
    const [, a, b] = combinations(lead)[40];
    const d = { own, lead, ...places(a, b) };
    const seen = new Set(ROLES.map((r) => designBody(d, r)));
    assert.equal(seen.size, 4, `${lead}: two roles draw the same`);
    for (const role of ROLES) {
      // What a role changes is at the front, about the emblem; everything after it is the same whatever the role.
      const html = designBody(d, role);
      const other = designBody(d, role === null ? "dd" : null);
      const side = html.slice(0, html.length - sharedEnd(html, other));
      for (const m of side.matchAll(/class="lay c-(\w+)/g)) assert.equal(m[1], own, `${lead} as ${role}: a role brought in another class's line`);
    }
  }
});
/** How much two strings share at their ends. */
function sharedEnd(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}

test("the whole picture draws the class's emblem, as the class's own picture does", () => {
  for (const cls of CLASSES) {
    const lead = LINE_KEYS.find((k) => LINES[k].cls === cls)!;
    const [, a, b] = combinations(lead)[0];
    const html = designMarkup({ own: cls, lead, ...places(a, b) }, "dd");
    assert.ok(html.startsWith('<div class="fx"><div class="lay c-' + cls + '"><div class="grp"><svg class="em over"'), cls);
    assert.ok(html.endsWith("</div>"));
  }
});

test("every line has its sign, its two forms and its words; the drawings fetch nothing", () => {
  for (const k of LINE_KEYS) {
    for (const [what, art] of [["sign", LINE_SIGN[k]], ["form behind", BACK_FORM[k]], ["crossing arm", CROSS_ARM[k]]] as const) {
      assert.ok(art && art.length > 40, `${k} has no ${what}`);
      for (const bad of ["<script", "href=", "src=", "url(", "<image", "<use", "javascript:"]) assert.ok(!art.includes(bad), `${k}'s ${what} carries ${bad}`);
    }
    assert.ok(BACK_FORM[k].includes(`oc-${LINES[k].cls}`), `${k} stands behind in its own class's light`);
    const w = LINE_WORDS[k];
    assert.ok(w.spine.length > 8 && w.back.length > 8 && w.cross.length > 8, k);
  }
  for (const art of [...Object.values(SPINE_FORM), ...Object.values(THROWN)]) assert.ok(!/url\(|href=|<use|<script/.test(art));
});

test("the stage keeps the design behind the page, and stills what repeats when the drifting effects are off", () => {
  const read = (f: string) => readFileSync(join(process.cwd(), "src", "app", f), "utf8");
  const stage = read("aspect-stage.css");
  const rule = /\.aspect-stage > \.afx \.one-crest,[^{]*\{([^}]*)\}/.exec(stage);
  assert.ok(rule && rule[0].includes(".one-flash") && rule[0].includes(".one-beam") && rule[0].includes(".one-sparks") && rule[0].includes(".lay.mv") && rule[1].includes("z-index: -1"));
  const fx = read("aspect-fx.css");
  // A carried layer is laid out as the picture was drawn, whatever the window's width.
  assert.ok(fx.includes(".afx .lay.mv{right:auto;width:1440px}"));
  for (const cls of CLASSES) assert.ok(new RegExp(`\\.afx \\.lay\\.c-${cls}\\{--a:#`).test(fx), `${cls}'s light on a layer`);
  assert.ok(/\.afx\.calm \.lay\.ambl,[^{]*\.o-throw\{display:none\}/.test(fx));
  assert.ok(/\.afx\.calm \.jabs \.jab,[^{]*\{animation-iteration-count:1\}/.test(fx));
  // Every class name the markup uses for a drawing of its own has a rule.
  const html = LINE_KEYS.map((k) => BACK_FORM[k] + CROSS_ARM[k] + (SPINE_FORM[k] ?? "")).join("");
  for (const m of new Set([...html.matchAll(/class="([^"]+)"/g)].flatMap((x) => x[1].split(/\s+/)))) {
    if (!m.startsWith("o-") && !m.startsWith("one-")) continue;
    assert.ok(fx.includes(`.${m}`), `no rule for .${m}`);
  }
});
