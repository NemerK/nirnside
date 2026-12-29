import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

// A roles table from before icons, so the added column is exercised for real.
process.env.NIRNSIDE_DB = join(tmpdir(), `nirnside-roles-test-${process.pid}.db`);

let roles: typeof import("./roles");

before(async () => {
  const seed = new Database(process.env.NIRNSIDE_DB as string);
  seed.exec(`
    CREATE TABLE roles (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, sortOrder INTEGER NOT NULL DEFAULT 0);
    INSERT INTO roles (id, name, color, sortOrder) VALUES ('old-tank', 'Tank', '#3f7fd6', 0);
  `);
  seed.close();
  roles = await import("./roles");
});

describe("a role's icon", () => {
  it("is none on a role made before icons, and the role is kept", () => {
    assert.deepEqual(roles.getRole("old-tank"), { id: "old-tank", name: "Tank", color: "#3f7fd6", icon: null, sortOrder: 0, official: "tank" });
  });

  it("is set, changed and taken off by the player", () => {
    assert.equal(roles.updateRole("old-tank", { icon: "heavy-helm" }).icon, "heavy-helm");
    assert.equal(roles.getRole("old-tank")?.icon, "heavy-helm");
    // Changing the color leaves the icon where it is.
    assert.equal(roles.updateRole("old-tank", { color: "#112233" }).icon, "heavy-helm");
    assert.equal(roles.updateRole("old-tank", { icon: "cuirass" }).icon, "cuirass");
    assert.equal(roles.updateRole("old-tank", { icon: null }).icon, null);
    assert.equal(roles.getRole("old-tank")?.icon, null);
  });

  it("comes with a new role when one is given", () => {
    const dd = roles.createRole("DPS", "#c0453b", "dual-blades");
    assert.equal(dd.icon, "dual-blades");
    assert.equal(roles.createRole("Mule", "#888888").icon, null);
    assert.equal(roles.listRoles().find((r) => r.name === "DPS")?.icon, "dual-blades");
  });

  it("is only ever one Nirnside draws", () => {
    assert.throws(() => roles.updateRole("old-tank", { icon: "https://example.com/x.png" }), /not one Nirnside has/);
    assert.throws(() => roles.createRole("Odd", "#888888", "<svg>"), /not one Nirnside has/);
    assert.equal(roles.getRole("old-tank")?.icon, null);
  });
});

describe("Nirnside's own roles", () => {
  it("are always there: a role the player had under one of their names becomes it, the others are added", () => {
    const own = roles.listRoles().filter((r) => r.official);
    assert.deepEqual(own.map((r) => r.official).sort(), ["dd", "healer", "tank"]);
    // The player's own Tank kept its id, so its characters and targets are kept.
    assert.equal(own.find((r) => r.official === "tank")?.id, "old-tank");
    assert.equal(own.find((r) => r.official === "dd")?.name, "Damage Dealer");
    assert.equal(own.find((r) => r.official === "healer")?.icon, "healing-staff");
  });

  it("cannot be deleted or renamed; their colour and icon are the player's", () => {
    assert.throws(() => roles.deleteRole("old-tank"), /Nirnside's own roles and stays/);
    assert.throws(() => roles.updateRole("old-tank", { name: "Meat shield" }), /keeps its name/);
    assert.equal(roles.updateRole("old-tank", { color: "#223344" }).color, "#223344");
    assert.ok(roles.listRoles().some((r) => r.official === "tank"));
    // A role of the player's own goes as before.
    const mine = roles.createRole("Bank alt", "#777777");
    roles.deleteRole(mine.id);
    assert.equal(roles.getRole(mine.id), null);
  });

  it("give a look a character's role: the official one given first, and none until one is", () => {
    const id = (o: string) => roles.listRoles().find((r) => r.official === o)!.id;
    const crafter = roles.createRole("Crafter", "#445566");
    assert.equal(roles.officialRoleOf("c1"), null);
    roles.setCharacterRole("c1", crafter.id, true);
    assert.equal(roles.officialRoleOf("c1"), null, "a role of the player's own says nothing to a look");
    roles.setCharacterRole("c1", id("healer"), true);
    roles.setCharacterRole("c1", id("dd"), true);
    assert.equal(roles.officialRoleOf("c1"), "healer");
    roles.setCharacterRole("c1", id("healer"), false);
    assert.equal(roles.officialRoleOf("c1"), "dd");
  });
});
