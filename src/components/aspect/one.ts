import { ASPECT_LIGHT, type AspectClass } from "../../lib/aspect/classes";
import { LINES, type LineDesign, type LineKey } from "../../lib/aspect/lines";
import type { OfficialRoleId } from "../../lib/roles/types";
import { ASPECT_FX } from "./fx-data";
import { BACK_FORM, CROSS_ARM, GLINT_PATH, LINE_SIGN, LOTUS, SPARKS, SPINE_FORM, STORM_FORM, THROWN, THROWN_TURN, TRELLIS } from "./one-data";

/**
 * Three skill lines as one picture: what the stage draws for a character
 * who plays borrowed lines, where the player asked for the whole design
 * (docs/NIRNSIDE.md, "The Aspect look"; owner, 30 December 2026: "a
 * singular intertwined design", at the level of the class pictures).
 *
 * - The leading line, one of the character's own, is the SPINE: what they
 *   plant where the strike lands, 708 to the right of the emblem and 23
 *   above it (further right in a wide window: SHIFT).
 * - One partner stands BEHIND it and the other CROSSES it (lib/aspect/lines.ts
 *   says which), each bringing pieces of its own line's picture.
 * - About the emblem is what the character does with the leading line in
 *   the role the player gave them: a damage dealer casts or throws it at
 *   the strike, a tank wears it, a healer lays it down; with no role, the
 *   line's plain aura.
 *
 * Only the three lines the character has are ever drawn: a role never
 * brings in a line they do not play.
 *
 * Pieces of a class's own picture are taken from fx-data.ts by their place
 * there, [group, child], and are not copied: change a piece there and it
 * changes here. A piece keeps the place the class's picture gives it,
 * unless it is carried (`moved`: laid out as drawn and then shifted) or
 * drawn at the strike in place of the emblem (`atStrike`). A test names
 * every place (lib/aspect/one.test.ts), so adding or moving a piece in
 * fx-data.ts says here what to look at.
 *
 * The drawings made for this are in one-data.ts. Everything is Nirnside's
 * own fixed markup: nothing of the player's, and nothing fetched.
 */

type Ref = readonly [group: number, child: number];
const R = (g: number, from: number, to: number = from): Ref[] => Array.from({ length: to - from + 1 }, (_, i) => [g, from + i] as const);

/** The top-level elements of a piece of markup, each whole. */
function elements(html: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)[^>]*?(\/?)>/g)) {
    const at = m.index;
    if (!m[1]) {
      if (depth === 0) start = at;
      if (!m[3]) depth++;
      else if (depth === 0) out.push(html.slice(start, at + m[0].length));
    } else {
      depth--;
      if (depth === 0) out.push(html.slice(start, at + m[0].length));
    }
  }
  return out;
}
const inside = (el: string) => el.slice(el.indexOf(">") + 1, el.lastIndexOf("</"));

const cut = new Map<AspectClass, string[][]>();
/** A class's picture, cut into its groups and their pieces. */
export function fxPieces(cls: AspectClass): string[][] {
  let groups = cut.get(cls);
  if (!groups) {
    groups = elements(inside(elements(ASPECT_FX[cls])[0])).map((g) => elements(inside(g)));
    cut.set(cls, groups);
  }
  return groups;
}

/**
 * How much further right the strike lands in a wide window, so a long name stands clear of it (aspect-stage.css sets
 * --sx from the frame's width; 0 in a narrow one). Everything that stands at the strike, or is sent to it, moves by it.
 */
const SHIFT = "var(--sx,0px)";
/** Where the strike lands, for a piece the class's picture draws at the emblem. */
const AT_STRIKE = `--ex:calc(852px + ${SHIFT});--ey:86px`;

interface How {
  extra?: string;
  style?: string;
  fix?: (html: string) => string;
}
/** Pieces of a class's picture, where the picture draws them. */
function layer(cls: AspectClass, refs: readonly Ref[], how: How = {}): string {
  const all = fxPieces(cls);
  let html = refs.map(([g, i]) => all[g][i]).join("");
  if (how.fix) html = how.fix(html);
  const style = how.style ?? "";
  const names = ["lay", `c-${cls}`, how.extra ?? "", style.startsWith("translate") ? "mv" : style ? "at" : ""].filter(Boolean).join(" ");
  return `<div class="${names}"${style ? ` style="${style}"` : ""}><div class="grp">${html}</div></div>`;
}
/** Pieces carried to where the strike lands (by 0 for one its class's picture already draws there). They repeat with every strike (`one-s`) unless told otherwise. */
const moved = (cls: AspectClass, refs: readonly Ref[], dx: number, dy: number, extra = "one-s", fix?: How["fix"]) => layer(cls, refs, { extra, style: `translate:calc(${dx}px + ${SHIFT}) ${dy}px`, fix });
/** Pieces carried to the emblem's side: they stay with the emblem, whatever the window's width. */
const movedHome = (cls: AspectClass, refs: readonly Ref[], dx: number, dy: number) => layer(cls, refs, { style: `translate:${dx}px ${dy}px` });
const atStrike = (cls: AspectClass, refs: readonly Ref[], extra = "") => layer(cls, refs, { extra, style: AT_STRIKE });

/** A beam or ray turned to reach the strike. */
const aim = (deg: number) => (html: string) => html.replace(/--rot:[^;"]*/g, `--rot:${deg}deg`);
/** A thrown thing, and where it lands, sent to the strike. */
const toStrike = (html: string) => html.replace(/--dx:\d+px/g, `--dx:calc(708px + ${SHIFT})`).replace(/var\(--ex\) \+ \d+px/g, `var(--ex) + 708px + ${SHIFT}`);

/* ---- Nirnside's own drawings (one-data.ts), stood where they belong ---- */

const crest = (inner: string, cls = "") => `<svg class="one-crest ${cls}" viewBox="-260 -200 520 400" aria-hidden="true">${inner}</svg>`;
const turned = (n: number, inner: string, start = 0) => Array.from({ length: n }, (_, k) => `<g transform="rotate(${(start + (k * 360) / n).toFixed(1)})">${inner}</g>`).join("");

function arm(art: string, angle: number, from: string, w: string, shing: string): string {
  return (
    `<g transform="rotate(${angle}) scale(1.8) translate(0 -14)"><line class="o-trail" x1="0" y1="130" x2="0" y2="-150" pathLength="1" style="--w:${w}"></line>` +
    `<g class="o-blade" style="--from:${from};--w:${w}">${art}</g>` +
    `<line class="o-shing" x1="0" y1="56" x2="0" y2="-92" pathLength="1" style="--w:${shing}"></line></g>`
  );
}
/** A line crossing the spine: two of its arm, slashed in and left crossed. */
const crossed = (line: LineKey) => crest(`<g class="o-x">${arm(CROSS_ARM[line], 40, "80deg", ".8s", "3.4s")}${arm(CROSS_ARM[line], -40, "-80deg", "1s", "3.7s")}</g>`, `oc-${LINES[line].cls}`);

/** A drawing about the emblem: (0,0) is its centre, and the ground under it is y=56. */
const atEmblem = (inner: string, cls: AspectClass) => crest(`<g class="o-back" transform="translate(-708 23)">${inner}</g>`, `oc-${cls} home`);
const sign = (line: LineKey, scale: number, art?: string, turn = 0) => `<g transform="${turn ? `rotate(${turn}) ` : ""}scale(${scale}) translate(-12 -12)">${art ?? LINE_SIGN[line]}</g>`;

/** A tank wears the line: its sign, circling them as a ward. Kept inside 84 of the emblem's centre, so it stands clear of the name beside it. */
function wear(line: LineKey): string {
  return atEmblem(
    '<circle class="o-in" r="60" stroke-dasharray="2 7"></circle><circle class="o-in lit" r="84" stroke-width=".8" opacity=".55"></circle>' +
      '<g class="o-spin o-wearg" style="--t:38s">' +
      turned(6, `<g transform="translate(0 -72)"><circle class="fl" r="11.500" stroke-width="1.200"></circle>${sign(line, 0.68)}</g>`) +
      "</g>",
    LINES[line].cls,
  );
}
const RISING = [
  [-92, 50, 1.7, 3.6],
  [-66, 64, 3.1, 3.2],
  [70, 64, 2.4, 3.8],
  [98, 48, 3.9, 3.4],
] as const;
/** A healer lays the line down: a circle on the ground under them, its sign rising from it. */
function lay(line: LineKey): string {
  return atEmblem(
    '<ellipse class="fillw o-in" cx="0" cy="56" rx="128" ry="24"></ellipse><ellipse class="o-in lit" cx="0" cy="56" rx="98" ry="18" stroke-dasharray="3 6"></ellipse>' +
      '<ellipse class="o-pulse" cx="0" cy="56" rx="150" ry="29" stroke-width=".8"></ellipse>' +
      RISING.map(([x, y, w, t]) => `<g class="o-layr" style="--w:${w}s;--t:${t}s"><g transform="translate(${x} ${y})">${sign(line, 0.78)}</g></g>`).join(""),
    LINES[line].cls,
  );
}
/** A damage dealer throws the line at where the strike lands, again with every strike. */
function thrown(line: LineKey): string {
  return crest(`<g class="o-throw"><path class="o-streak" d="M-190 6.200L-22 2.600 -22 -1.400Z"></path>${sign(line, 2.1, THROWN[line], THROWN_TURN[line] ?? 0)}</g>`, `oc-${LINES[line].cls}`);
}
const beam = (kind: "core" | "heal") => `<i class="one-beam oc-templar ${kind}"></i>`;

/* ---- The recipes ---- */

type RoleKey = OfficialRoleId | "none";
interface Recipes {
  /** What the leading line plants where the strike lands. */
  spine: Record<LineKey, string>;
  /** What the character does with the leading line about the emblem, by role. Only that line's own pieces. */
  emblem: Record<LineKey, Record<RoleKey, string>>;
  /** What a line brings when it stands behind, under its form. */
  behind: Record<LineKey, string>;
  /** What a line brings when it crosses: under its form, and over it. */
  under: Partial<Record<LineKey, string>>;
  over: Partial<Record<LineKey, string>>;
  /** What drifts over the whole stage for a line; two lines of one class can share it, and it is then drawn once. */
  drift: Partial<Record<LineKey, { id: string; html: string }>>;
}

function build(): Recipes {
  const of = (cls: AspectClass) => (refs: readonly Ref[], how?: How) => layer(cls, refs, how);
  const T = of("templar");
  const D = of("dk");
  const S = of("sorc");
  const N = of("nb");
  const W = of("warden");
  const C = of("necro");
  const A = of("arc");

  const spine: Record<LineKey, string> = {
    aedric: moved("templar", [...R(3, 0, 1), ...R(4, 0)], 0, 0),
    dawn: SPINE_FORM.dawn!,
    restoring: SPINE_FORM.restoring!,
    ardent: moved("dk", R(2, 3), 792, 25) + moved("dk", R(2, 4), 708, 27),
    draconic: moved("dk", R(4, 3), -42, -61),
    earthen: moved("dk", R(2, 1, 2), 23, 26),
    storm: moved("sorc", R(2, 2), -145, 4) + SPINE_FORM.storm!,
    dark: SPINE_FORM.dark!,
    daedric: moved("sorc", R(5, 0), -353, 10) + moved("sorc", R(6, 0), -318, 40),
    assassin: SPINE_FORM.assassin! + atStrike("nb", R(1, 2), "one-s"),
    shadow: SPINE_FORM.shadow!,
    siphoning: SPINE_FORM.siphoning!,
    animal: moved("warden", R(2, 0), -228, 11),
    green: moved("warden", R(6, 1), -353, -9) + moved("warden", R(6, 0), 138, -3),
    winter: moved("warden", R(4, 7), 28, -4),
    grave: moved("necro", R(2, 3, 6), -288, 21),
    bone: moved("necro", R(4, 0, 1), 33, 11),
    living: moved("necro", R(6, 2), 118, 19) + moved("necro", R(6, 0), 98, 50),
    herald: moved("arc", R(1, 0, 1), -203, 70) + moved("arc", R(1, 2), -403, 55),
    soldier: moved("arc", R(5, 1), 98, 20) + SPINE_FORM.soldier!,
    curative: moved("arc", R(6, 3, 5), -324, 33),
  };

  const sun = T(R(1, 0, 1), { extra: "one-s" });
  const ray = T(R(2, 5), { extra: "one-s", fix: aim(-1.9) });
  const lightfall = T(R(7, 2));
  const storm = S(R(1, 0, 1));
  const crystals = S(R(3, 1, 7));
  const daggers = S(R(2, 0));
  const slashes = N(R(1, 0, 1));
  const veils = N([...R(3, 0), ...R(5, 0, 1)]);
  const strands = N(R(6, 0));
  const netch = moved("warden", R(1, 1), -150, 4, "");
  // The swarm is placed by the stage's width in its class's picture: laid out as drawn, it stays by the strike.
  const swarm = moved("warden", R(2, 2), 0, 0, "");
  const dive = W(R(1, 0)) + swarm;
  const vine = W(R(5, 0));
  const fissure = W(R(2, 1));
  const skull = C(R(1, 1, 2), { fix: toStrike });
  const bones = C(R(3, 4));
  const tethers = C(R(5, 0));
  const crux = A(R(0, 0));
  const runes = A(R(4, 0));
  const chakrams = A(R(6, 1, 2));

  const emblem: Record<LineKey, Record<RoleKey, string>> = {
    // Templar. Aedric Spear: two jabs; a damage dealer keeps jabbing; a tank stands in the sun shield and its ring of fire.
    aedric: { none: T(R(2, 0, 1)), dd: T(R(2, 0, 2), { extra: "jabs" }), tank: T(R(5, 0, 1)), healer: T(R(2, 1)) + lay("aedric") },
    // Dawn's Wrath: its sun. A damage dealer holds the beam on the strike, under the mark of Power of the Light; a tank lays Nova's field.
    dawn: { none: sun + beam("heal"), dd: sun + ray + beam("core") + moved("templar", R(2, 3), -318, 37), tank: sun + T(R(7, 0)) + wear("dawn"), healer: sun + beam("heal") + lay("dawn") },
    // Restoring Light: light falling. A tank stands in the rune; a healer lays the circles down.
    restoring: {
      none: lightfall + beam("heal"),
      dd: lightfall + beam("heal") + thrown("restoring"),
      tank: lightfall + T(R(6, 0)) + wear("restoring"),
      healer: lightfall + beam("heal") + T([...R(6, 0), ...R(7, 0)]),
    },
    // Dragonknight. Ardent Flame: the lash. A tank adds the chain that pulls, and a ring of fire.
    ardent: { none: D(R(1, 0, 1)), dd: D([...R(1, 0, 1), ...R(2, 0)]) + thrown("ardent"), tank: D([...R(1, 0, 1), ...R(4, 1, 2)]), healer: D(R(1, 1)) + lay("ardent") },
    // Draconic Power: wings. A tank adds talons from the ground.
    draconic: { none: D(R(3, 0)), dd: D(R(3, 0)) + thrown("draconic"), tank: D([...R(3, 0), ...R(4, 0)]), healer: D(R(3, 0)) + lay("draconic") },
    // Earthen Heart: a shell of stone.
    earthen: { none: D(R(6, 0)), dd: D(R(6, 0)) + thrown("earthen"), tank: D(R(6, 0)) + wear("earthen"), healer: D([...R(6, 0), ...R(6, 2)]) + lay("earthen") },
    // Sorcerer. Storm Calling: the storm and its bolt. A tank wears the lightning (Boundless Storm) and casts none.
    storm: { none: storm, dd: storm + thrown("storm"), tank: S(R(1, 0)) + STORM_FORM + S(R(4, 1)), healer: storm + lay("storm") },
    // Dark Magic: crystals. A tank adds the field of negation.
    dark: { none: crystals, dd: crystals + thrown("dark"), tank: S(R(3, 0, 7)), healer: crystals + lay("dark") },
    // Daedric Summoning: bound daggers. A damage dealer throws them; a tank conjures a ward; a healer has the matriarch's tethers.
    daedric: { none: daggers, dd: S(R(2, 0, 1), { fix: toStrike }) + thrown("daedric"), tank: S([...R(2, 0), ...R(4, 0)]), healer: S([...R(2, 0), ...R(6, 1, 2)]) + lay("daedric") },
    // Nightblade. Assassination: crossed strikes. A damage dealer adds the spectral bow, its arrow and the focus it builds.
    assassin: { none: slashes, dd: N([...R(1, 0, 1), ...R(2, 0, 2)]) + thrown("assassin"), tank: slashes + wear("assassin"), healer: slashes + lay("assassin") },
    // Shadow: a path of dark, between veils. A tank adds the dome and the after-image.
    shadow: { none: veils, dd: veils + thrown("shadow"), tank: N([...R(3, 0), ...R(5, 0, 1), ...R(4, 0), ...R(4, 2)]), healer: veils + lay("shadow") },
    // Siphoning: strands. A healer adds the pulses.
    siphoning: { none: strands, dd: strands + thrown("siphoning"), tank: strands + wear("siphoning"), healer: N([...R(6, 0), ...R(7, 0, 1)]) + lay("siphoning") },
    // Warden. Animal Companions: the diving bird and the swarm. A tank or a healer keeps a netch at the shoulder and makes no dive.
    animal: { none: dive, dd: dive + thrown("animal"), tank: netch + swarm + wear("animal"), healer: netch + swarm + lay("animal") },
    // Green Balance: a vine. A damage dealer opens the lotus; a tank stands in a trellis.
    green: { none: vine, dd: vine + LOTUS + thrown("green"), tank: vine + TRELLIS, healer: vine + lay("green") },
    // Winter's Embrace: a fissure of ice. A tank adds frost spikes and crystals of ice.
    winter: { none: fissure, dd: fissure + thrown("winter"), tank: W([...R(2, 1), ...R(3, 1), ...R(4, 0, 6)]), healer: fissure + lay("winter") },
    // Necromancer. Grave Lord: the flaming skull. A damage dealer sends the skeleton after it; a tank lays the boneyard and throws nothing.
    grave: { none: skull, dd: skull + C(R(2, 0, 1), { fix: toStrike }) + thrown("grave"), tank: C([...R(1, 0), ...R(2, 2)]) + wear("grave"), healer: skull + lay("grave") },
    // Bone Tyrant: bone about them. A tank adds the scythe.
    bone: { none: bones, dd: bones + thrown("bone"), tank: C([...R(3, 0), ...R(3, 4)]), healer: bones + lay("bone") },
    // Living Death: tethers. A healer stands in the ritual.
    living: { none: tethers, dd: tethers + thrown("living"), tank: tethers + wear("living"), healer: C([...R(5, 0), ...R(6, 1)]) },
    // Arcanist. Herald of the Tome: crux. A damage dealer holds the beam on the strike.
    herald: { none: crux, dd: crux + A(R(2, 0), { extra: "one-s", fix: aim(-3.2) }), tank: crux + wear("herald"), healer: crux + lay("herald") },
    // Soldier of Apocrypha: runes. A tank adds the ward.
    soldier: { none: runes, dd: runes + thrown("soldier"), tank: A([...R(4, 0), ...R(5, 0)]), healer: runes + lay("soldier") },
    // Curative Runeforms: chakrams. A tank keeps them close as shields; a healer stands in the ritual.
    curative: {
      none: chakrams,
      dd: chakrams + thrown("curative"),
      tank: movedHome("arc", R(6, 1), -558, 9) + movedHome("arc", R(6, 2), -700, 77) + wear("curative"),
      healer: A([...R(6, 1, 2), ...R(6, 6)]),
    },
  };

  const spear = moved("templar", [...R(3, 1), ...R(4, 0)], 0, 0);
  const yard = moved("necro", R(2, 2), 178, 14, "");
  const boom = moved("dk", R(2, 2), 16, 15, "");
  const behind: Record<LineKey, string> = {
    aedric: spear,
    dawn: T([...R(1, 0, 1), ...R(2, 5)], { extra: "one-s", fix: aim(-1.9) }) + beam("core"),
    restoring: lightfall + moved("templar", R(7, 1), 17, 48, ""),
    ardent: moved("dk", R(2, 4), 706, 29, ""),
    draconic: moved("dk", R(4, 3), -42, -61, ""),
    earthen: boom,
    storm: S(R(1, 0)),
    dark: atStrike("sorc", R(3, 0)),
    daedric: atStrike("sorc", R(4, 0)),
    assassin: atStrike("nb", R(1, 0, 2), "one-s"),
    shadow: N(R(5, 0, 1), { extra: "one-s" }),
    siphoning: strands + atStrike("nb", R(7, 0, 1)),
    animal: swarm,
    green: moved("warden", R(6, 0), 138, -3, ""),
    winter: atStrike("warden", R(4, 0, 6)),
    grave: yard,
    bone: atStrike("necro", R(3, 4)),
    living: moved("necro", R(6, 2), 118, 19, ""),
    herald: moved("arc", R(1, 1), -203, 70, ""),
    soldier: atStrike("arc", R(4, 0)),
    curative: moved("arc", R(6, 1, 2), 160, 0, ""),
  };
  const under: Partial<Record<LineKey, string>> = {
    aedric: spear,
    dawn: sun,
    restoring: lightfall,
    ardent: D(R(1, 1)),
    draconic: moved("dk", R(4, 3), -42, -61, ""),
    earthen: boom,
    storm: S(R(1, 0)) + moved("sorc", R(2, 2), -145, 4, ""),
    dark: atStrike("sorc", R(3, 1, 7)),
    shadow: N(R(5, 0, 1), { extra: "one-s" }),
    siphoning: strands,
    animal: dive,
    green: vine,
    winter: fissure,
    grave: yard + skull,
    bone: moved("necro", R(4, 1), 32, 9, ""),
    living: tethers,
    herald: A(R(2, 1, 3), { fix: toStrike }),
    soldier: moved("arc", R(5, 1), 98, 20, ""),
    curative: moved("arc", R(6, 3, 4), -324, 33, ""),
  };
  const over: Partial<Record<LineKey, string>> = {
    assassin: atStrike("nb", [...R(1, 0, 2), ...R(4, 2)], "one-s"),
    daedric: atStrike("sorc", R(2, 0)),
    shadow: atStrike("nb", R(4, 2)),
  };

  const drifting: Partial<Record<LineKey, readonly Ref[]>> = {
    aedric: R(7, 3),
    dawn: R(7, 3),
    restoring: R(7, 3),
    ardent: R(0, 1),
    draconic: R(0, 1),
    earthen: [...R(5, 0), ...R(6, 1)],
    shadow: R(4, 1),
    green: R(5, 1),
    winter: [...R(3, 0), ...R(4, 8)],
    bone: R(3, 1, 3),
    living: R(5, 1),
    herald: R(2, 4),
    soldier: R(3, 0, 3),
    curative: R(6, 7),
  };
  const drift: Recipes["drift"] = {};
  for (const [line, refs] of Object.entries(drifting) as [LineKey, readonly Ref[]][]) {
    const cls = LINES[line].cls;
    drift[line] = { id: cls + refs.map(([g, i]) => `_${g}${i}`).join(""), html: layer(cls, refs, { extra: "ambl" }) };
  }
  return { spine, emblem, behind, under, over, drift };
}

let made: Recipes | null = null;
const recipes = () => (made ??= build());

/** The design without the emblem: every part in the order it is painted, back to front. */
export function designBody(d: Pick<LineDesign, "own" | "lead" | "back" | "cross">, role: OfficialRoleId | null | undefined): string {
  const r = recipes();
  const drifts = new Map<string, string>();
  for (const line of [d.lead, d.back, d.cross]) {
    const one = r.drift[line];
    if (one) drifts.set(one.id, one.html);
  }
  const light = (line: LineKey) => ASPECT_LIGHT[LINES[line].cls].a;
  return (
    r.emblem[d.lead][role ?? "none"] +
    r.behind[d.back] +
    BACK_FORM[d.back] +
    `<i class="one-flash oc-${d.own}"></i>` +
    (r.under[d.cross] ?? "") +
    crossed(d.cross) +
    (r.over[d.cross] ?? "") +
    r.spine[d.lead] +
    [...drifts.values()].join("") +
    crest(GLINT_PATH, `oc-${d.own}`) +
    `<div class="one-sparks" style="--c1:${light(d.lead)};--c2:${light(d.back)};--c3:${light(d.cross)}">${SPARKS}</div>`
  );
}

/** The class's emblem, which a picture draws in place of the ring's own copy: the piece of the class's picture named `em`. */
function emblemOf(cls: AspectClass): string {
  const groups = fxPieces(cls);
  for (let g = 0; g < groups.length; g++) {
    const i = groups[g].findIndex((p) => /^<svg class="em\b/.test(p));
    if (i >= 0) return layer(cls, [[g, i]]);
  }
  return "";
}

/** The whole picture for the stage's effects layer. */
export function designMarkup(d: Pick<LineDesign, "own" | "lead" | "back" | "cross">, role: OfficialRoleId | null | undefined): string {
  return `<div class="fx">${emblemOf(d.own)}${designBody(d, role)}</div>`;
}
