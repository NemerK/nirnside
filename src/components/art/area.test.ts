import { test } from "node:test";
import assert from "node:assert/strict";
import { sceneFor } from "./area";

test("every look shows the same scene for the same part of the app", () => {
  for (const root of ["", "/party", "/orrery", "/lorebook"]) {
    assert.equal(sceneFor(`${root}/companions/12173`), "camp");
    assert.equal(sceneFor(`${root}/dailies`), "road");
    assert.equal(sceneFor(`${root}/achievements`), "summit");
  }
  assert.equal(sceneFor("/party/c/8798292059678874/skills"), "banners");
  assert.equal(sceneFor("/characters/8798292059678874"), "banners");
});

test("the Library keeps its tower, except on houses and companions", () => {
  assert.equal(sceneFor("/party/library/sets"), "tower");
  assert.equal(sceneFor("/encyclopedia"), "tower");
  assert.equal(sceneFor("/lorebook/library/houses"), "manor");
  assert.equal(sceneFor("/encyclopedia/companions"), "camp");
});

test("anywhere else gets the two moons", () => {
  assert.equal(sceneFor("/"), "moons");
  assert.equal(sceneFor("/party"), "moons");
  assert.equal(sceneFor("/orrery/setup"), "moons");
});
