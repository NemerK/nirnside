import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ASPECT_EMBLEM, ASPECT_FX } from "../../components/aspect/fx-data";
import { ASPECT_LIGHT, aspectClass, aspectRoleClass } from "./classes";

const sheet = readFileSync(join(process.cwd(), "src", "app", "aspect-fx.css"), "utf8");
const KEYS = ["templar", "dk", "sorc", "nb", "warden", "necro", "arc"] as const;

test("every class of the game has its key, whatever the save's letter case; anything else has none", () => {
  for (const [name, key] of [["Templar", "templar"], ["Dragonknight", "dk"], ["Sorcerer", "sorc"], ["Nightblade", "nb"], ["Warden", "warden"], ["Necromancer", "necro"], ["Arcanist", "arc"]] as const) {
    assert.equal(aspectClass(name), key);
    assert.equal(aspectClass(name.toUpperCase()), key);
  }
  assert.equal(aspectClass("Bard"), null);
  assert.equal(aspectClass(null), null);
});

test("a role is drawn only when it is one of Nirnside's own; none is the class alone", () => {
  assert.equal(aspectRoleClass("dd"), "r-dd");
  assert.equal(aspectRoleClass("tank"), "r-tank");
  assert.equal(aspectRoleClass("healer"), "r-heal");
  assert.equal(aspectRoleClass(null), "r-all");
});

test("every class has effects for every role, an emblem and its light in the stylesheet", () => {
  for (const k of KEYS) {
    const fx = ASPECT_FX[k];
    for (const role of ["dd", "tank", "heal", "any"]) assert.ok(new RegExp(`data-l="[^"]*\\b${role}\\b`).test(fx), `${k} has nothing for ${role}`);
    assert.ok(ASPECT_EMBLEM[k].length > 20);
    assert.ok(fx.includes('class="em over"'), `${k} draws its emblem`);
    if (k !== "templar") assert.ok(sheet.includes(`.afx.c-${k}{--a:${ASPECT_LIGHT[k].a};--b:${ASPECT_LIGHT[k].b}}`), `${k}'s light is the stylesheet's`);
  }
  assert.ok(sheet.includes(`.afx{--a:${ASPECT_LIGHT.templar.a};--b:${ASPECT_LIGHT.templar.b};`));
});

test("the effects are Nirnside's own drawing and nothing else: no script, no link, no picture fetched", () => {
  for (const k of KEYS) {
    const fx = ASPECT_FX[k];
    for (const bad of ["<script", "href=", "src=", "url(", "<image", "<use", "javascript:", " on"]) {
      if (bad === " on") assert.ok(!/\son[a-z]+=/.test(fx), `${k} carries a handler`);
      else assert.ok(!fx.includes(bad), `${k} carries ${bad}`);
    }
  }
  assert.ok(!/url\(/.test(sheet), "the stylesheet fetches nothing");
});

test("the stylesheet cannot touch the rest of the app, and stills itself on request", () => {
  const code = sheet.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of code.matchAll(/@keyframes ([\w-]+)/g)) assert.ok(m[1].startsWith("afx-"), `a keyframe not named afx-: ${m[1]}`);
  for (const m of code.matchAll(/animation(?:-name)?:([^;}]*)/g)) {
    const v = m[1];
    if (/\bnone\b/.test(v)) continue;
    assert.ok(/afx-/.test(v), `an animation that is not afx-: ${v}`);
  }
  // Every rule is under .afx.
  let depth = 0;
  let sel = "";
  for (const ch of code) {
    if (ch === "{") {
      if (depth === 0 && !sel.trim().startsWith("@")) for (const s of sel.split(",")) assert.ok(s.trim().startsWith(".afx"), `a rule outside .afx: ${s.trim().slice(0, 40)}`);
      depth++;
      sel = "";
    } else if (ch === "}") {
      depth--;
      sel = "";
    } else if (depth === 0) sel += ch;
  }
  assert.ok(code.includes("@media (prefers-reduced-motion: reduce){.afx *{animation:none !important}}"));
  assert.ok(code.includes("pointer-events:none"), "the effects never take a click");
});
