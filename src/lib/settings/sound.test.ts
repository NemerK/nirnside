import { test } from "node:test";
import assert from "node:assert/strict";

import { LOUDEST, SOUNDS, playSettingsSound, setSettingsSounds } from "./sound";

test("every sound is quiet and short", () => {
  for (const [name, s] of Object.entries(SOUNDS)) {
    assert.ok(s.gain > 0 && s.gain <= LOUDEST, `${name} is louder than a tick should be`);
    const end = Math.max(...s.notes.map((n) => n.at + n.for));
    assert.ok(end <= 0.3, `${name} lasts ${end}s: a tick is over in a third of a second`);
    for (const n of s.notes) assert.ok(n.hz >= 300 && n.hz <= 2000, `${name}: ${n.hz} Hz is outside a gentle range`);
  }
  assert.ok(LOUDEST <= 0.08, "a small fraction of full volume, under a game's own sound");
});

test("on goes up and off goes down, so the two can be told apart with eyes shut", () => {
  const rises = (k: keyof typeof SOUNDS) => SOUNDS[k].notes[SOUNDS[k].notes.length - 1].hz - SOUNDS[k].notes[0].hz;
  assert.ok(rises("on") > 0 && rises("open") > 0);
  assert.ok(rises("off") < 0 && rises("back") < 0);
});

test("where there is no browser, playing is nothing at all", () => {
  setSettingsSounds(true);
  assert.doesNotThrow(() => playSettingsSound("move"));
  setSettingsSounds(false);
  assert.doesNotThrow(() => playSettingsSound("on"));
});
