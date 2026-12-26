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
    assert.deepEqual(roles.listRoles(), [{ id: "old-tank", name: "Tank", color: "#3f7fd6", icon: null, sortOrder: 0 }]);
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
