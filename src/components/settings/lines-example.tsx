"use client";

import { LINE_SIGN } from "@/components/aspect/one-data";
import { ASPECT_LIGHT } from "@/lib/aspect/classes";
import { LINES, lineDesign, type LinesShown } from "@/lib/aspect/lines";

/**
 * The example beside "Borrowed skill lines": a made-up Templar damage
 * dealer who plays two lines of their own and one of the Nightblade's, as
 * each of the three choices draws them. Which line leads, which stands
 * behind and which crosses is asked of the rule itself (`lineDesign`), and
 * the colours are the classes' own lights. Drawn small and still: the
 * stage itself moves.
 */
const EXAMPLE = lineDesign("templar", { own: ["Aedric Spear", "Dawn's Wrath"], borrowed: ["Assassination"] }, "dd")!;
const NIGHT = "#07080d";

export function LinesExample({ shown }: { shown: LinesShown }) {
  const light = (k: (typeof EXAMPLE.lines)[number]) => ASPECT_LIGHT[LINES[k].cls].a;
  const own = ASPECT_LIGHT[EXAMPLE.own];
  const words = { class: "the class's picture alone", signs: "the class's picture, with their three lines as signs", design: "their three lines as one design" }[shown];
  return (
    <div className="set-mini" role="img" aria-label={`Example: ${words}`} style={{ background: NIGHT, padding: "14px 14px 12px" }}>
      <div key={shown} className="set-pop" style={{ position: "relative", height: 78 }}>
        <svg viewBox="0 0 240 78" width="100%" height="78" aria-hidden style={{ position: "absolute", inset: 0, overflow: "visible" }} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* the emblem's ring, and the name as two bars */}
          <circle cx="20" cy="30" r="13" stroke={own.a} strokeWidth="1" opacity=".8" />
          <circle cx="20" cy="30" r="4" stroke={own.a} strokeWidth="1.4" />
          <path d="M20 21v-3M20 42v-3M11 30H8M32 30h-3" stroke={own.a} strokeWidth="1.4" />
          <rect x="42" y="18" width="46" height="3" rx="1.5" fill={own.a} opacity=".75" />
          <rect x="42" y="26" width="78" height="7" rx="2" fill="#eef0f6" opacity=".9" />
          <rect x="42" y="38" width="58" height="3" rx="1.5" fill="#aeb4c6" opacity=".55" />
          <path d="M8 62H232" stroke={own.a} strokeWidth=".8" opacity=".4" />
          {shown === "signs"
            ? EXAMPLE.lines.map((k, n) => (
                <g key={k} transform={`translate(${49 + n * 19} 51)`} stroke={light(k)}>
                  <circle r="7" fill={NIGHT} strokeWidth="1" />
                  {/* Nirnside's own fixed drawing of the line's sign (one-data.ts), its filled shapes filled here. */}
                  <g transform="scale(.42) translate(-12 -12)" strokeWidth="1.900" dangerouslySetInnerHTML={{ __html: LINE_SIGN[k].replaceAll('class="f"', `fill="${light(k)}" stroke="none"`) }} />
                </g>
              ))
            : null}
          {shown === "design" ? (
            <g transform="translate(186 28)">
              {/* behind: a disc in that line's light; crossing: two blades in theirs; the spine through the middle */}
              <circle r="19" fill={light(EXAMPLE.back)} opacity=".16" />
              <circle r="19" stroke={light(EXAMPLE.back)} strokeWidth="1.2" />
              <path d="M-15 21L13 -24M15 21L-13 -24" stroke={light(EXAMPLE.cross)} strokeWidth="2.4" />
              <path d="M0 -30V20" stroke={own.b} strokeWidth="1.6" />
              <path d="M0 27l-3.500 -8h7z" fill={own.b} />
              <ellipse cy="27" rx="22" ry="4" stroke={own.a} strokeWidth=".8" opacity=".7" />
              <path d="M-5 0h10M0 -5v10" stroke="#fff" strokeWidth="1.4" />
            </g>
          ) : (
            <g transform="translate(186 28)">
              {/* the Templar's own picture: the spear thrown down, and the sun */}
              <path d="M0 -30V20" stroke={own.b} strokeWidth="1.6" />
              <path d="M0 27l-3.500 -8h7z" fill={own.b} />
              <ellipse cy="27" rx="22" ry="4" stroke={own.a} strokeWidth=".8" opacity=".7" />
              <circle cx="34" cy="-18" r="7" stroke={own.a} strokeWidth="1" strokeDasharray="2 3" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
