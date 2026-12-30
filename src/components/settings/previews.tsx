"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { BellRing, ChevronRight } from "lucide-react";
import { HaveMark } from "@/components/have";
import { CheckBox } from "@/components/check-box";
import { NirnsideMark } from "@/components/nirnside-mark";
import { lineTick } from "@/lib/skills/complete";
import type { LookId } from "@/lib/looks";

/**
 * The examples beside the choices (owner, 28 December 2026: "a display
 * next to each one to display how it would look"). Each is drawn from the
 * choice as it stands, and where a rule decides the picture the rule
 * itself is asked (the ticks come from `lineTick`, not from a drawing of
 * what it would say). The characters and ranks in them are made up, and
 * every example says it is one.
 */

/* ---- Skills: what a tick means ---- */

/** A made-up character's lines, picked so the two ways of ticking differ on them. */
const EXAMPLE_LINES = [
  { name: "Dual Wield", rank: 50, cap: 50, skills: { done: 6, total: 6 } },
  { name: "Restoration Staff", rank: 34, cap: 50, mandatory: 20, skills: { done: 1, total: 6 } },
  { name: "Assault", rank: 6, cap: 10, mandatory: 6, extra: 10, skills: { done: 5, total: 5 } },
  { name: "Bow", rank: 50, cap: 50, skills: { done: 4, total: 6 } },
  { name: "Blacksmithing", rank: 50, cap: 50, skills: { done: 0, total: 0 } },
] as const;

export function TickExample({ withPlan }: { withPlan: boolean }) {
  return (
    <div className="set-mini" role="img" aria-label={withPlan ? "Example: lines ticked with the plan counted in" : "Example: lines ticked by their skills alone"}>
      {EXAMPLE_LINES.map((l) => {
        const tick = lineTick({ withPlan, rank: l.rank, cap: l.cap, mandatory: "mandatory" in l ? l.mandatory : null, extra: "extra" in l ? l.extra : null, skills: l.skills });
        const plan = "extra" in l ? `plan ${l.mandatory}, extra ${l.extra}` : "mandatory" in l ? `plan ${l.mandatory}` : null;
        return (
          <div key={l.name} className="set-mini-row" title={tick?.words ?? "No mark: this line has no skill to level"}>
            <span>
              {l.name}
              {plan ? <em> · {plan}</em> : null}
            </span>
            <em>{l.rank}</em>
            {/* Keyed by its state, so a mark that changes arrives again. */}
            <span key={`${withPlan}-${tick?.state ?? "none"}`} className="set-pop inline-flex w-[14px] justify-center">
              {tick ? <HaveMark state={tick.state} have={tick.have} total={tick.total} title={tick.words} size={14} /> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ---- Skills: the picked skill, kept or not ---- */

const EXAMPLE_SKILLS = ["Flurry", "Twin Slashes", "Whirlwind"];

export function KeepSkillExample({ keep }: { keep: boolean }) {
  const column = (who: string, lit: boolean) => (
    <div className="set-mini min-w-0 flex-1">
      <div className="set-mini-row">
        <span className="font-semibold text-fg">{who}</span>
      </div>
      {EXAMPLE_SKILLS.map((s) => (
        <div key={s} className="set-mini-row" data-lit={lit && s === "Twin Slashes" ? "" : undefined}>
          <span>{s}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div className="flex items-center gap-1.5" role="img" aria-label={keep ? "Example: the next character opens on the same skill" : "Example: the next character opens with no skill picked"}>
      {column("First", true)}
      <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
      <div key={String(keep)} className="set-pop min-w-0 flex-1">
        {column("Next", keep)}
      </div>
    </div>
  );
}

/* ---- Sound ---- */

const BAR_PEAKS = ["55%", "95%", "70%", "100%", "45%"];

export function SoundExample({ on, onPlay }: { on: boolean; onPlay: () => void }) {
  const [beat, setBeat] = useState(0);
  return (
    <div className="flex flex-col items-center gap-3">
      <div key={beat} className="set-bars" data-on={on ? "" : undefined} data-playing={beat ? "" : undefined} aria-hidden>
        {BAR_PEAKS.map((to, i) => (
          <i key={i} style={{ "--i": i, "--to": to } as CSSProperties} />
        ))}
      </div>
      <button
        type="button"
        className="set-btn"
        onClick={() => {
          setBeat((b) => b + 1);
          onPlay();
        }}
      >
        Hear it
      </button>
    </div>
  );
}

/* ---- The looks ---- */

/** Each look's own colours, for its small window: taken from its stylesheet, and held to it (`scripts/settings.test.mjs`). */
const LOOK_INK: Record<LookId, { bg: string; panel: string; line: string; ink: string; accent: string }> = {
  party: { bg: "#141019", panel: "#1c1624", line: "#30263b", ink: "#eee7f2", accent: "#a99cff" },
  orrery: { bg: "#070a16", panel: "#0f1529", line: "#212a47", ink: "#e9edf8", accent: "#a9d6ff" },
  lorebook: { bg: "#0c0b0a", panel: "#171512", line: "#332d24", ink: "#e4dcc6", accent: "#d2ad72" },
  inkwash: { bg: "#efece8", panel: "#f9f7f4", line: "#d4d1ca", ink: "#282b33", accent: "#426aa2" },
  aether: { bg: "#e8ebf2", panel: "#fdfdfe", line: "#d5dae4", ink: "#161920", accent: "#2f4fe0" },
  metro: { bg: "#e8ebf2", panel: "#fdfdfe", line: "#d5dae4", ink: "#161920", accent: "#2f4fe0" },
  pulsar: { bg: "#03060b", panel: "#0a1220", line: "#17293d", ink: "#e4f6ff", accent: "#47e3ff" },
  aspect: { bg: "#07080d", panel: "#12151f", line: "#242a3a", ink: "#eef0f6", accent: "#a8b8ff" },
  prism: { bg: "#12141a", panel: "#1c1f28", line: "#353a48", ink: "#eceef4", accent: "#8fa3ff" },
  atlas: { bg: "#14161c", panel: "#20242d", line: "#323846", ink: "#d8dbe3", accent: "#8aa0e8" },
};

const at = (left: number, top: number, width: number, height: number, more: CSSProperties = {}): CSSProperties => ({ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, ...more });

/** A look as a small window: its colours, and the one thing its frame is known by. Drawn, not a screenshot. */
export function LookWindow({ look }: { look: LookId }) {
  const c = LOOK_INK[look];
  const text = (left: number, top: number, width: number, strong = false) => <i style={at(left, top, width, 3.2, { background: c.ink, opacity: strong ? 0.85 : 0.32, borderRadius: 2 })} />;
  const panel = (left: number, top: number, width: number, height: number, more: CSSProperties = {}) => <i style={at(left, top, width, height, { background: c.panel, boxShadow: `inset 0 0 0 1px ${c.line}`, borderRadius: look === "lorebook" ? 1 : 4, ...more })} />;
  let body: ReactNode;
  if (look === "orrery") {
    // The sky dial, the readouts across the top, the dock at the foot.
    body = (
      <>
        {text(8, 9, 16, true)}
        {text(62, 9, 12)}
        {text(78, 9, 12)}
        <i style={{ left: "30%", top: "20%", width: "40%", aspectRatio: "1", borderRadius: "50%", boxShadow: `inset 0 0 0 1.5px ${c.accent}`, opacity: 0.9 }} />
        <i style={{ left: "37%", top: "31%", width: "26%", aspectRatio: "1", borderRadius: "50%", boxShadow: `inset 0 0 0 1px ${c.line}` }} />
        <i style={{ left: "48.5%", top: "20%", width: "3%", aspectRatio: "1", borderRadius: "50%", background: "#74e0b4" }} />
        {panel(28, 84, 44, 9, { borderRadius: 99 })}
      </>
    );
  } else if (look === "lorebook") {
    // The iron frame down the side, plates with a bronze bracket at each corner.
    body = (
      <>
        {panel(0, 0, 24, 100, { borderRadius: 0 })}
        <i style={at(5, 12, 3, 4.5, { background: c.accent, transform: "rotate(45deg)" })} />
        {text(11, 12.5, 9, true)}
        {text(6, 24, 13)}
        {text(6, 33, 11)}
        {text(6, 42, 13)}
        {panel(30, 12, 64, 34)}
        {panel(30, 54, 30, 34)}
        {panel(64, 54, 30, 34)}
        {[[30, 12], [91.5, 12], [30, 42], [91.5, 42]].map(([l, t], i) => (
          <i key={i} style={at(l, t, 2.5, 4, { background: c.accent })} />
        ))}
        {text(35, 20, 22, true)}
        {text(35, 29, 40)}
      </>
    );
  } else if (look === "inkwash") {
    // Paper, a wash of sky at the top, a brush stroke beside where you are.
    body = (
      <>
        <i style={at(0, 0, 100, 34, { background: `linear-gradient(180deg, ${c.accent}55, transparent)` })} />
        {panel(0, 0, 22, 100, { borderRadius: 0, background: c.panel })}
        <i style={at(3.5, 22, 1.6, 7, { background: c.ink, borderRadius: 2 })} />
        {text(8, 24, 10, true)}
        {text(8, 35, 9)}
        {text(8, 45, 11)}
        {text(29, 14, 26, true)}
        {panel(29, 30, 30, 26)}
        {panel(63, 30, 30, 26)}
        {panel(29, 62, 64, 26)}
        {text(33, 70, 40)}
        {text(33, 78, 30)}
      </>
    );
  } else if (look === "prism") {
    // Aether's field and strip, and on it one card: a character's stage in their class's light (here a Dragonknight's), with the map's tiles behind.
    const light = "#ff6a2b";
    body = (
      <>
        <i style={at(0, 0, 100, 100, { background: `radial-gradient(60% 60% at 14% 16%, ${light}38, transparent 70%), radial-gradient(50% 50% at 88% 90%, ${light}22, transparent 70%)` })} />
        {text(4, 3.4, 10, true)}
        {text(78, 3.4, 8)}
        {text(89, 3.4, 7)}
        {panel(2, 16, 12, 30, { borderRadius: 6, opacity: 0.35 })}
        {panel(86, 16, 12, 30, { borderRadius: 6, opacity: 0.35 })}
        {panel(2, 52, 12, 40, { borderRadius: 6, opacity: 0.35 })}
        {panel(86, 52, 12, 40, { borderRadius: 6, opacity: 0.35 })}
        {text(9, 10.5, 7)}
        {text(18, 10.5, 9, true)}
        <i style={at(8, 15, 84, 80, { background: "#0d0f15", boxShadow: `0 0 0 1px ${c.line}, 0 10px 30px rgb(0 0 0 / 0.5)`, borderRadius: 9 })} />
        <i style={at(8, 15, 84, 46, { background: `radial-gradient(80% 90% at 14% 0%, ${light}40, transparent 66%)`, borderRadius: 9 })} />
        <i style={{ left: "13%", top: "27%", width: "12%", aspectRatio: "1", borderRadius: "50%", border: `1px solid ${light}`, background: `radial-gradient(circle, ${light}40, transparent 70%)` }} />
        <i style={{ left: "17.4%", top: "34%", width: "3.2%", aspectRatio: "0.8", borderRadius: "50% 50% 50% 50% / 62% 62% 38% 38%", background: light }} />
        {text(29, 30, 8)}
        <i style={at(29, 36, 27, 6, { background: c.ink, opacity: 0.9, borderRadius: 2 })} />
        {text(29, 46, 20)}
        <i style={at(11, 56, 78, 0.8, { background: `linear-gradient(90deg, ${light}, transparent 70%)` })} />
        <i style={at(62, 24, 22, 24, { border: `1px solid ${light}`, background: `${light}1f`, borderRadius: "8% 60% 8% 60%", rotate: "-8deg" })} />
        {[[58, 50], [70, 53], [80, 49]].map(([l, t], i) => (
          <i key={i} style={{ left: `${l}%`, top: `${t}%`, width: 0, height: 0, borderLeft: "3px solid transparent", borderRight: "3px solid transparent", borderBottom: `9px solid ${light}`, opacity: 0.85 }} />
        ))}
        {panel(11, 63, 24, 26, { borderRadius: 6 })}
        {panel(38, 63, 24, 26, { borderRadius: 6 })}
        {panel(65, 63, 24, 26, { borderRadius: 6 })}
      </>
    );
  } else if (look === "aspect") {
    // A character's page: their class's light on the night, the emblem in its ring, the name, the rule, and the class at work beside it (here a Warden's green).
    const light = "#6fdc8c";
    body = (
      <>
        <i style={at(0, 0, 100, 100, { background: `radial-gradient(90% 80% at 14% 0%, ${light}33, transparent 62%)` })} />
        <i style={at(0, 0, 100, 17, { borderBottom: `1px solid ${c.line}` })} />
        {text(4, 3.6, 13, true)}
        {[0, 1, 2, 3, 4, 5].map((i) => text(4 + i * 9, 11, 6, i === 2))}
        <i style={{ left: "6%", top: "27%", width: "13%", aspectRatio: "1", borderRadius: "50%", border: `1px solid ${light}`, background: `radial-gradient(circle, ${light}40, transparent 70%)` }} />
        <i style={{ left: "10.8%", top: "35.5%", width: "3.4%", aspectRatio: "1", borderRadius: "70% 0 70% 0", background: light }} />
        {text(24, 30, 8)}
        <i style={at(24, 36, 30, 6, { background: c.ink, opacity: 0.9, borderRadius: 2 })} />
        {text(24, 46, 22)}
        <i style={at(4, 56, 92, 0.8, { background: `linear-gradient(90deg, ${light}, transparent 70%)` })} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <i key={i} style={{ left: `${30 + i * 5.5}%`, top: `${52 - (i % 3) * 1.5}%`, width: 0, height: 0, borderLeft: "3px solid transparent", borderRight: "3px solid transparent", borderBottom: `${7 + (i % 3) * 3}px solid ${light}`, opacity: 0.8 }} />
        ))}
        <i style={at(64, 32, 22, 17, { border: `1px solid ${light}`, background: `${light}22`, borderRadius: "46% 40% 18% 18%" })} />
        {[[58, 30], [60, 40], [56, 36], [90, 28]].map(([l, t], i) => (
          <i key={i} style={{ left: `${l}%`, top: `${t}%`, width: "1%", aspectRatio: "1", borderRadius: "50%", background: "#c4ecff", opacity: 0.8 }} />
        ))}
        {panel(4, 64, 28, 28, { borderRadius: 7 })}
        {panel(36, 64, 28, 28, { borderRadius: 7 })}
        {panel(68, 64, 28, 28, { borderRadius: 7 })}
        {text(7, 70, 12, true)}
        {text(39, 70, 12, true)}
        {text(71, 70, 12, true)}
      </>
    );
  } else if (look === "pulsar") {
    // The console: readouts across the top, sections down the side, the scope with its rings, its beam and what is ready at the core.
    const ring = (size: number, more: CSSProperties = {}) => <i style={{ left: "47%", top: "55%", width: `${size}%`, aspectRatio: "1", translate: "-50% -50%", border: `1px solid ${c.accent}`, borderRadius: "50%", opacity: 0.45, ...more }} />;
    body = (
      <>
        <i style={at(0, 0, 100, 100, { background: `radial-gradient(90% 70% at 80% -10%, ${c.accent}2e, transparent 60%)` })} />
        <i style={at(0, 0, 100, 11, { borderBottom: `1px solid ${c.accent}` })} />
        {text(4, 4, 12, true)}
        {text(22, 4.4, 9)}
        {text(35, 4.4, 9)}
        <i style={at(0, 11, 20, 89, { borderRight: `1px solid ${c.line}` })} />
        <i style={at(0, 20, 18, 8, { background: `linear-gradient(90deg, ${c.accent}55, transparent)`, borderLeft: `2px solid ${c.accent}` })} />
        {[0, 1, 2, 3, 4, 5].map((i) => text(5, 23 + i * 11, 9 - (i % 3), i === 0))}
        {ring(46, { opacity: 0.7 })}
        {ring(32)}
        {ring(18)}
        <i style={{ left: "47%", top: "55%", width: "46%", aspectRatio: "1", translate: "-50% -50%", borderRadius: "50%", background: `conic-gradient(from 20deg, transparent 0 290deg, ${c.accent}66 358deg, transparent 360deg)` }} />
        <i style={{ left: "47%", top: "55%", width: "8%", aspectRatio: "1", translate: "-50% -50%", borderRadius: "50%", background: c.bg, border: `1px solid ${c.accent}` }} />
        {[[52, 44, "#5dfdb0"], [41, 60, "#5dfdb0"], [57, 66, c.accent], [38, 42, c.accent], [60, 50, "#b792ff"]].map(([l, t, col], i) => (
          <i key={i} style={{ left: `${l}%`, top: `${t}%`, width: "2.4%", aspectRatio: "1", background: col as string, borderRadius: i < 2 ? "50%" : 0, rotate: i < 2 ? undefined : "45deg" }} />
        ))}
        {panel(74, 22, 22, 66, { borderRadius: 0 })}
        {[0, 1, 2, 3, 4].map((i) => text(77, 29 + i * 11, 15 - (i % 2) * 4, i === 0))}
      </>
    );
  } else if (look === "metro") {
    // The strip with its rule, the rail of lines with their stations, the dark departure board, the nameplate in a line's colour.
    const lines = ["#cf2338", "#2a69e0", "#0d7a44", "#b84e0e"];
    body = (
      <>
        <i style={at(0, 0, 100, 11, { background: c.panel, borderBottom: `2px solid ${c.ink}` })} />
        <i style={at(3, 2.8, 4, 5.4, { background: c.ink, borderRadius: 1 })} />
        {text(10, 4, 12, true)}
        <i style={at(28, 2.5, 30, 6, { background: "#0b0e12", borderRadius: 1 })} />
        <i style={at(0, 11, 22, 89, { background: c.panel, borderRight: `1px solid ${c.line}` })} />
        {lines.map((l, i) => (
          <i key={l} style={at(4, 18 + i * 20, 1.6, 15, { background: l })} />
        ))}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => text(8, 19 + i * 10, 9 - (i % 3), i === 2))}
        <i style={at(22, 11, 78, 8, { background: lines[1] })} />
        <i style={at(26, 25, 40, 40, { background: "#0b0e12", borderRadius: 1 })} />
        {[0, 1, 2, 3].map((i) => (
          <i key={i} style={at(28, 30 + i * 8, 30 - i * 3, 2.6, { background: i === 0 ? "#63e6a1" : "#e9f1ff", opacity: i === 0 ? 0.95 : 0.7, borderRadius: 1 })} />
        ))}
        {panel(69, 25, 27, 40, { borderRadius: 1 })}
        {[0, 1, 2].map((i) => text(72, 31 + i * 9, 18 - i * 3, i === 0))}
        <i style={at(26, 82, 70, 2.4, { background: lines[0] })} />
        <i style={at(26, 90, 50, 2.4, { background: lines[2] })} />
      </>
    );
  } else if (look === "aether") {
    // The map: every part as a tile, a wash of its own colour in the corner, on the field (the tints are aether.css's own).
    const tints = ["#3550e0", "#4a55c9", "#1688c4", "#5c3fd0", "#7c5238", "#7a3fd6", "#d83a78"];
    const tile = (x: number, y: number, w: number, h: number, i: number) =>
      panel(x, y, w, h, { borderRadius: 6, background: `radial-gradient(120% 100% at 100% 0%, ${tints[i]}55, transparent 62%), ${c.panel}` });
    body = (
      <>
        <i style={at(0, 0, 100, 100, { background: `radial-gradient(60% 55% at 20% 22%, ${c.accent}44, transparent 70%), radial-gradient(55% 50% at 84% 84%, ${tints[6]}2e, transparent 70%)` })} />
        {text(4, 3.5, 12, true)}
        {text(80, 3.5, 7)}
        {text(89, 3.5, 7)}
        {tile(4, 11, 29, 41, 0)}
        {tile(35.5, 11, 29, 41, 1)}
        {tile(67, 11, 29, 26, 2)}
        {tile(4, 55, 29, 26, 3)}
        {tile(35.5, 55, 13.5, 26, 4)}
        {tile(51, 55, 13.5, 26, 5)}
        {tile(67, 40, 13.5, 41, 5)}
        {tile(82.5, 40, 13.5, 41, 6)}
        {tile(4, 84, 13.5, 12, 2)}
        {tile(19.5, 84, 13.5, 12, 3)}
        {tile(35.5, 84, 13.5, 12, 6)}
        {tile(51, 84, 13.5, 12, 4)}
        {text(8, 17, 14, true)}
        {text(8, 25, 20)}
        {text(8, 31, 16)}
        {text(39.5, 17, 12, true)}
        {text(71, 17, 10, true)}
        {text(8, 61, 10, true)}
      </>
    );
  } else if (look === "party") {
    // The rail of sections, character cards.
    body = (
      <>
        {panel(0, 0, 20, 100, { borderRadius: 0 })}
        <i style={at(3, 20, 14, 8, { background: `${c.accent}33`, borderRadius: 4 })} />
        {text(6, 22.5, 8, true)}
        {text(6, 35, 9)}
        {text(6, 45, 8)}
        {text(26, 12, 22, true)}
        {[26, 50, 74].map((l) => (
          <i key={l} style={at(l, 26, 20, 62, { background: c.panel, boxShadow: `inset 0 0 0 1px ${c.line}`, borderRadius: 5 })} />
        ))}
        {[29.5, 53.5, 77.5].map((l) => (
          <i key={l} style={{ left: `${l}%`, top: "33%", width: "8%", aspectRatio: "1", borderRadius: "50%", background: c.accent, opacity: 0.8 }} />
        ))}
        {[29, 53, 77].map((l) => (
          <i key={l} style={at(l, 60, 13, 3.2, { background: c.ink, opacity: 0.32, borderRadius: 2 })} />
        ))}
      </>
    );
  } else {
    // Atlas: the sidebar and a table.
    body = (
      <>
        {panel(0, 0, 22, 100, { borderRadius: 0 })}
        {text(5, 12, 11, true)}
        {text(5, 25, 12)}
        {text(5, 34, 10)}
        {text(5, 43, 12)}
        {text(28, 12, 20, true)}
        {panel(28, 24, 66, 64)}
        {[34, 46, 58, 70].map((t) => (
          <i key={t} style={at(32, t, 58, 0.8, { background: c.line })} />
        ))}
        {[29, 41, 53, 65, 77].map((t, i) => (
          <i key={t} style={at(32, t, i === 1 ? 26 : 18 + i * 3, 3.2, { background: i === 1 ? c.accent : c.ink, opacity: i === 1 ? 0.9 : 0.3, borderRadius: 2 })} />
        ))}
      </>
    );
  }
  return (
    <div className="set-look-win" style={{ "--w-bg": c.bg, "--w-line": c.line } as CSSProperties} aria-hidden>
      {body}
    </div>
  );
}

/* ---- Light or dark ---- */

/** The light and the dark side of the looks that have both, in their own colours (`inkwash.css`, `aether.css`, `metro.css`, `globals.css`; held by the same test). */
const SIDES = {
  aether: { light: { bg: "#e8ebf2", panel: "#fdfdfe", ink: "#161920", line: "#d5dae4" }, dark: { bg: "#12141a", panel: "#20232d", ink: "#eceef4", line: "#353a48" } },
  metro: { light: { bg: "#e8ebf2", panel: "#fdfdfe", ink: "#161920", line: "#d5dae4" }, dark: { bg: "#12141a", panel: "#20232d", ink: "#eceef4", line: "#353a48" } },
  inkwash: { light: { bg: "#efece8", panel: "#f9f7f4", ink: "#282b33", line: "#d4d1ca" }, dark: { bg: "#1a1917", panel: "#242320", ink: "#dfdcd4", line: "#403e3b" } },
  atlas: { light: { bg: "#f4f5f7", panel: "#ffffff", ink: "#1c1f26", line: "#e3e6ec" }, dark: { bg: "#14161c", panel: "#20242d", ink: "#d8dbe3", line: "#323846" } },
} as const;

/** Both sides, side by side; the one in use is ringed (on Auto: the one this computer asks for now). */
export function ModeExample({ look, dark }: { look: "inkwash" | "aether" | "metro" | "atlas"; dark: boolean }) {
  const side = (name: "light" | "dark") => {
    const c = SIDES[look][name];
    return (
      <div data-in-use={(name === "dark") === dark ? "" : undefined}>
        <div className="set-look-win" style={{ "--w-bg": c.bg, "--w-line": c.line } as CSSProperties}>
          <i style={at(10, 14, 40, 6, { background: c.ink, opacity: 0.9, borderRadius: 2 })} />
          <i style={at(10, 32, 80, 50, { background: c.panel, boxShadow: `inset 0 0 0 1px ${c.line}`, borderRadius: 4 })} />
          {[44, 56, 68].map((t, i) => (
            <i key={t} style={at(18, t, 58 - i * 12, 4.5, { background: c.ink, opacity: 0.45, borderRadius: 2 })} />
          ))}
        </div>
        <small>{name === "light" ? "Light" : "Dark"}</small>
      </div>
    );
  };
  return (
    <div className="set-modes" role="img" aria-label={dark ? "Example: the dark side is in use" : "Example: the light side is in use"}>
      {side("light")}
      {side("dark")}
    </div>
  );
}

/* ---- Sections: the menu as it would stand ---- */

export function MenuExample({ items }: { items: readonly { id: string; label: string; on: boolean; icon: ReactNode }[] }) {
  return (
    <div className="set-mini" role="img" aria-label={`Example: the menu with ${items.filter((i) => i.on).length} sections`}>
      <div className="set-mini-row">
        <span className="font-semibold text-fg">Home</span>
      </div>
      {items.map((m) => (
        <div key={m.id} className="set-mini-row" data-gone={m.on ? undefined : ""}>
          {m.icon}
          <span>{m.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ---- Dailies: a character's Today as it would list ---- */

export function TodayExample({ labels, more }: { labels: readonly string[]; more: number }) {
  return (
    <div className="set-mini" role="img" aria-label={`Example: a character's Today with ${labels.length + more} dailies`}>
      <div className="set-mini-row">
        <span className="font-semibold text-fg">Today</span>
        <em>{labels.length + more} tracked</em>
      </div>
      {labels.map((l, i) => (
        <div key={l} className="set-mini-row">
          <span>{l}</span>
          <CheckBox state={i === 0 ? "done" : "open"} />
        </div>
      ))}
      {more > 0 ? (
        <div className="set-mini-row">
          <em>and {more} more</em>
        </div>
      ) : null}
      {labels.length === 0 ? (
        <div className="set-mini-row">
          <em>Nothing tracked</em>
        </div>
      ) : null}
    </div>
  );
}

/* ---- Notifications ---- */

export function ToastExample({ off }: { off: boolean }) {
  return (
    <div className="set-toast" data-off={off ? "" : undefined} role="img" aria-label="Example: a reminder as this computer shows it">
      <NirnsideMark small className="h-7 w-7 rounded-md" />
      <div className="min-w-0">
        <strong>
          <BellRing className="mr-1 inline h-3 w-3 align-[-1px]" aria-hidden />
          Veteran trial in 30 minutes
        </strong>
        <span>Tonight 20:00, with your healer.</span>
      </div>
    </div>
  );
}
