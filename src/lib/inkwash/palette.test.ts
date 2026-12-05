import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { apca, contrast, hexTokens, oklch } from "./palette";

const css = readFileSync("src/app/inkwash.css", "utf8");
const MODES = {
  light: hexTokens(css, "html.inkwash"),
  dark: hexTokens(css, 'html.inkwash[data-mode="dark"]'),
};
const GROUNDS = ["bg", "bg-elev", "surface", "surface-2"] as const;
/** Colors that are written as text or carry a meaning on any ground. */
const SPEAKING = (name: string) => /^(ok|danger|info|gold|rank-|cp-|craft-|q-|class-|alliance-)/.test(name);

describe("the arithmetic", () => {
  it("agrees with the published figures", () => {
    assert.equal(Math.round(contrast("#000000", "#ffffff")), 21);
    assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
    // APCA's own reference pair: black on white is Lc 106.0, white on black Lc 107.9.
    assert.equal(apca("#000000", "#ffffff").toFixed(1), "106.0");
    assert.equal(apca("#ffffff", "#000000").toFixed(1), "107.9");
    assert.equal(oklch("#ffffff").l.toFixed(3), "1.000");
    assert.ok(oklch("#808080").c < 0.001, "a grey has no chroma");
  });
});

for (const [mode, t] of Object.entries(MODES)) {
  describe(`Inkwash, ${mode}`, () => {
    it("has the whole palette", () => {
      for (const name of [...GROUNDS, "border", "border-strong", "fg", "fg-muted", "fg-subtle", "accent", "accent-fg", "ok", "danger", "info", "gold", "q-legendary", "class-templar", "alliance-pact", "wash"]) {
        assert.match(t[name] ?? "", /^#[0-9a-f]{6}$/, `--${name} is missing`);
      }
    });

    it("uses no pure black and no pure white", () => {
      for (const [name, hex] of Object.entries(t)) {
        assert.notEqual(hex, "#000000", `--${name}`);
        assert.notEqual(hex, "#ffffff", `--${name}`);
      }
      const edge = oklch(mode === "dark" ? t.bg : t.surface).l;
      if (mode === "dark") assert.ok(edge > 0.18, "the dark ground is a dark grey, lighter than #121212");
      else assert.ok(edge < 0.985, "the lightest sheet is off-white");
    });

    it("sets body text strong but not harsh on every ground", () => {
      for (const g of GROUNDS) {
        const ratio = contrast(t.fg, t[g]);
        assert.ok(ratio >= 10 && ratio <= 14, `fg on ${g} is ${ratio.toFixed(1)}:1`);
        assert.ok(apca(t.fg, t[g]) >= 75, `fg on ${g} is Lc ${apca(t.fg, t[g]).toFixed(0)}`);
      }
    });

    it("keeps quieter text readable on every ground", () => {
      for (const g of GROUNDS) {
        assert.ok(contrast(t["fg-muted"], t[g]) >= 6.5, `fg-muted on ${g} is ${contrast(t["fg-muted"], t[g]).toFixed(1)}:1`);
        assert.ok(contrast(t["fg-subtle"], t[g]) >= 4.5, `fg-subtle on ${g} is ${contrast(t["fg-subtle"], t[g]).toFixed(1)}:1`);
      }
    });

    it("keeps every color that speaks at 4.5:1 or more on every ground", () => {
      for (const [name, hex] of Object.entries(t)) {
        if (!SPEAKING(name)) continue;
        for (const g of GROUNDS) assert.ok(contrast(hex, t[g]) >= 4.5, `--${name} on ${g} is ${contrast(hex, t[g]).toFixed(2)}:1`);
      }
    });

    it("makes what is selected ink, not a hue, and readable when filled", () => {
      assert.ok(oklch(t.accent).c < 0.03, "the accent has no hue of its own");
      assert.ok(contrast(t["accent-fg"], t.accent) >= 7);
    });

    it("gives the signals one lightness, so none shouts", () => {
      const ls = ["ok", "danger", "info", "gold"].map((n) => oklch(t[n]).l);
      assert.ok(Math.max(...ls) - Math.min(...ls) <= 0.07, `signal lightness spans ${(Math.max(...ls) - Math.min(...ls)).toFixed(3)}`);
    });

    it("steps the grounds evenly and keeps them free of color", () => {
      for (const g of GROUNDS) assert.ok(oklch(t[g]).c < 0.012, `${g} is tinted`);
      const order = mode === "dark" ? ["bg", "bg-elev", "surface", "surface-2"] : ["surface-2", "bg", "bg-elev", "surface"];
      const ls = order.map((n) => oklch(t[n]).l);
      for (let i = 1; i < ls.length; i++) assert.ok(ls[i] > ls[i - 1], `${order[i]} is not lighter than ${order[i - 1]}`);
    });
  });
}

describe("Inkwash, dark only", () => {
  it("softens every color: nothing saturated on the dark ground", () => {
    for (const [name, hex] of Object.entries(MODES.dark)) {
      if (SPEAKING(name)) assert.ok(oklch(hex).c <= 0.17, `--${name} has chroma ${oklch(hex).c.toFixed(3)}`);
    }
  });
});
