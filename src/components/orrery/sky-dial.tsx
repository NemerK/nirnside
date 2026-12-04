import type { ReactNode } from "react";
import { dialTurn, type OrreryEvent, type OrrerySky } from "@/lib/orrery/events";
import { tradeskillColor } from "@/lib/ui/game-colors";

/** A character placed on the dial where they last saved. */
export interface DialBody {
  id: string;
  name: string;
  className: string;
  color: string;
  lastSeen: number;
  href: string;
}

const SIZE = 440;
const C = SIZE / 2;
const R_DAY = 186;
const R_BODIES = 140;
const DAY = 86_400;

// Rounded: the dial is drawn on the server and again in the browser (it runs
// live), and the two do not agree on the last digit of a sine.
const round = (n: number) => Math.round(n * 100) / 100;

function point(turn: number, r: number): [number, number] {
  const a = turn * Math.PI * 2 - Math.PI / 2;
  return [round(C + r * Math.cos(a)), round(C + r * Math.sin(a))];
}

function arcPath(from: number, to: number, r: number): string {
  const [x1, y1] = point(from, r);
  const [x2, y2] = point(to, r);
  const large = to - from > 0.5 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

function eventColor(e: OrreryEvent, ready: boolean): string {
  if (ready) return "var(--aurora)";
  if (e.kind === "research") return tradeskillColor(e.craft ?? "") ?? "var(--accent)";
  if (e.kind === "riding") return "var(--info)";
  if (e.kind === "reset") return "var(--star)";
  return "var(--fg-muted)";
}

/**
 * The sky dial: one day as a ring, the reset at the top, time running
 * clockwise. The day so far is a brighter arc; the "now" hand marks the
 * moment. Moments to come sit on the ring where they will happen;
 * characters sit on the inner ring where they last saved. Everything is a
 * link, with its own title, so the dial works with no script at all.
 */
export function SkyDial({ sky, bodies, children }: { sky: OrrerySky; bodies: DialBody[]; children?: ReactNode }) {
  const nowTurn = dialTurn(sky.now, sky);
  const circumference = 2 * Math.PI * R_DAY;
  const upcoming = sky.upcoming.filter((e) => e.at - sky.now < DAY);
  const onRing = bodies.filter((b) => sky.now - b.lastSeen < DAY);
  const [nx1, ny1] = point(nowTurn, R_BODIES - 18);
  const [nx2, ny2] = point(nowTurn, R_DAY + 10);

  return (
    <div className="relative mx-auto" style={{ width: SIZE, maxWidth: "100%" }}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-auto w-full" role="img" aria-label="The day as a dial, reset at the top">
        <defs>
          <radialGradient id="orrery-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgb(169 214 255 / 0.08)" />
            <stop offset="100%" stopColor="rgb(169 214 255 / 0)" />
          </radialGradient>
          <filter id="orrery-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <circle cx={C} cy={C} r={R_DAY - 8} fill="url(#orrery-core)" />

        {/* The day: a faint full ring, the part already lived brighter. */}
        <circle
          cx={C}
          cy={C}
          r={R_DAY}
          fill="none"
          stroke="rgb(169 214 255 / 0.16)"
          strokeWidth={1.25}
          className="orrery-dial-ring"
          style={{ ["--len" as string]: circumference }}
          transform={`rotate(-90 ${C} ${C})`}
        />
        {nowTurn > 0.002 ? <path d={arcPath(0, nowTurn, R_DAY)} fill="none" stroke="rgb(169 214 255 / 0.55)" strokeWidth={2} strokeLinecap="round" /> : null}
        <circle cx={C} cy={C} r={R_BODIES} fill="none" stroke="rgb(169 214 255 / 0.09)" strokeWidth={1} strokeDasharray="2 5" />

        {/* Hour ticks, a longer one every six hours, the reset at the top. */}
        {Array.from({ length: 24 }, (_, h) => {
          const turn = h / 24;
          const long = h % 6 === 0;
          const [x1, y1] = point(turn, R_DAY + (long ? 14 : 8));
          const [x2, y2] = point(turn, R_DAY + 4);
          return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} stroke={h === 0 ? "var(--star)" : "rgb(169 214 255 / 0.35)"} strokeWidth={h === 0 ? 2 : 1} />;
        })}
        {[6, 12, 18].map((h) => {
          const [x, y] = point(h / 24, R_DAY + 26);
          return (
            <text key={h} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={11} fill="var(--fg-subtle)">
              {h}h
            </text>
          );
        })}
        <text x={C} y={C - R_DAY - 26} textAnchor="middle" dominantBaseline="middle" fontSize={11.5} fill="var(--star)" letterSpacing={0.4}>
          reset
        </text>

        {/* Now. */}
        <g className="orrery-dial-now">
          <line x1={nx1} y1={ny1} x2={nx2} y2={ny2} stroke="var(--star)" strokeWidth={1.5} strokeLinecap="round" />
          <circle cx={nx2} cy={ny2} r={3.5} fill="var(--star)" />
        </g>

        {/* Moments to come, on the day ring. */}
        {upcoming.map((e, i) => {
          const [x, y] = point(dialTurn(e.at, sky), R_DAY);
          const color = eventColor(e, false);
          const title = `${e.characterName ? `${e.characterName}: ` : ""}${e.label}`;
          const dot = (
            <g key={`${e.kind}-${e.characterId}-${e.at}-${i}`} className="orrery-dial-body" style={{ ["--delay" as string]: `${900 + i * 40}ms` }}>
              <circle cx={x} cy={y} r={9} fill={color} opacity={0.35} filter="url(#orrery-glow)" />
              <circle cx={x} cy={y} r={e.kind === "reset" ? 4 : 5} fill={color} stroke="var(--bg)" strokeWidth={1.5} />
              <title>{title}</title>
            </g>
          );
          return e.href ? (
            <a key={`a-${e.kind}-${e.characterId}-${e.at}-${i}`} href={e.href} aria-label={title}>
              {dot}
            </a>
          ) : (
            dot
          );
        })}

        {/* Characters, where they last saved. */}
        {onRing.map((b, i) => {
          const [x, y] = point(dialTurn(b.lastSeen, sky), R_BODIES);
          return (
            <a key={b.id} href={b.href} aria-label={`${b.name}, ${b.className}`}>
              <g className="orrery-dial-body" style={{ ["--delay" as string]: `${1100 + i * 30}ms` }}>
                <circle cx={x} cy={y} r={4.5} fill={b.color} stroke="var(--bg)" strokeWidth={1.5} />
                <title>{`${b.name} saved here`}</title>
              </g>
            </a>
          );
        })}
      </svg>
      {children ? <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{children}</div> : null}
    </div>
  );
}
