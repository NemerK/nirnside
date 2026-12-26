import { test } from "node:test";
import assert from "node:assert/strict";
import { ROLE_ICON_GROUPS, ROLE_ICONS, roleIcon, roleIconsIn, suggestedRoleIcon } from "./icons";
import { SUGGESTED_ROLES } from "./types";

test("every icon has one id, a name and a group", () => {
  const ids = ROLE_ICONS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const i of ROLE_ICONS) {
    assert.match(i.id, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(i.label.length > 0);
    assert.ok(ROLE_ICON_GROUPS.includes(i.group));
  }
  // That each id has a drawing is held by the compiler: the drawings are a Record over the ids.
});

test("the ones the owner asked for are there", () => {
  // "heavy armor for tank… dual wield swords for DD… plus for heal".
  assert.equal(roleIcon("cuirass")?.group, "Tank");
  assert.equal(roleIcon("heavy-helm")?.group, "Tank");
  assert.equal(roleIcon("dual-blades")?.group, "Damage");
  assert.equal(roleIcon("healing-staff")?.group, "Healer");
  for (const g of ROLE_ICON_GROUPS) assert.ok(roleIconsIn(g).length >= 4, g);
});

test("an id nothing draws is no icon", () => {
  assert.equal(roleIcon(null), null);
  assert.equal(roleIcon(""), null);
  assert.equal(roleIcon("zenimax-logo"), null);
});

test("a role's name offers an icon, and only offers", () => {
  assert.equal(suggestedRoleIcon("Tank"), "heavy-helm");
  assert.equal(suggestedRoleIcon("Off Tank"), "sword-and-shield");
  assert.equal(suggestedRoleIcon("Healer"), "healing-staff");
  assert.equal(suggestedRoleIcon("DPS"), "dual-blades");
  assert.equal(suggestedRoleIcon("Crafter"), "hammer-anvil");
  assert.equal(suggestedRoleIcon("Bank mule"), "chest");
  assert.equal(suggestedRoleIcon("My mains"), null);
});

test("a suggested role comes with an icon that is drawn", () => {
  for (const s of SUGGESTED_ROLES) assert.ok(roleIcon(s.icon), s.name);
});
