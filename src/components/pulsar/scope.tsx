import Link from "next/link";
import { Until } from "@/components/live-time";
import { SCOPE, SCOPE_RINGS, type Scope } from "@/lib/pulsar/scope";

const KIND_WORD = { research: "Research", riding: "Riding lesson", buff: "Buff", reset: "Reset" } as const;

/**
 * The scope, drawn (lib/pulsar/scope.ts lays it out and says what it
 * means). Every spoke is a character and every blip a thing on a timer;
 * each is a link with a title, so it reads with no script and no pointer
 * (and with script it opens in place: a plain link inside a drawing would
 * load the whole window again).
 * A beam turns over it, one layer above the drawing, and that is all the
 * beam does. The numbers are as of this drawing; the frame
 * draws it again when the next moment passes (`Live`).
 */
export function ScopeView({ scope }: { scope: Scope }) {
  const { cx, cy } = SCOPE;
  return (
    <div className="pulsar-scope" style={{ aspectRatio: `${SCOPE.width} / ${SCOPE.height}` }}>
      <svg viewBox={`0 0 ${SCOPE.width} ${SCOPE.height}`} role="img" aria-label={`The scope: ${scope.ready} ready, ${scope.coming} on the way, across ${scope.spokes.length} characters`}>
        <defs>
          <radialGradient id="pulsar-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--holo)" stopOpacity="0.34" />
            <stop offset="70%" stopColor="var(--holo)" stopOpacity="0.07" />
            <stop offset="100%" stopColor="var(--holo)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={SCOPE.rim} className="pulsar-scope-field" />
        {/* The bezel: a tick every three degrees, as an instrument has. */}
        <circle cx={cx} cy={cy} r={SCOPE.rim + 6} className="pulsar-bezel" pathLength="360" />
        <circle cx={cx} cy={cy} r={SCOPE.near + 30} fill="url(#pulsar-core)" />
        {SCOPE_RINGS.map((ring) => (
          <g key={ring.label}>
            <circle cx={cx} cy={cy} r={ring.r} className="pulsar-ring" />
            <text x={cx + 5} y={cy - ring.r + 13} className="pulsar-ring-label">
              {ring.label}
            </text>
          </g>
        ))}
        <circle cx={cx} cy={cy} r={SCOPE.near} className="pulsar-ring now" />
        {scope.reset ? (
          <g className="pulsar-reset">
            <circle cx={cx} cy={cy} r={scope.reset.r}>
              <title>The daily reset closes in on the core as it nears</title>
            </circle>
            <text x={cx - 5} y={cy + scope.reset.r - 5} textAnchor="end">
              Reset
            </text>
          </g>
        ) : null}

        {scope.spokes.map((s) => {
          const inner = { x: cx + ((s.x - cx) * SCOPE.core) / SCOPE.rim, y: cy + ((s.y - cy) * SCOPE.core) / SCOPE.rim };
          return (
            <g key={s.id} className={`pulsar-spoke ${s.ready > 0 ? "has-ready" : ""}`}>
              <line x1={inner.x} y1={inner.y} x2={s.x} y2={s.y} />
              <Link href={s.href} prefetch={false} aria-label={`${s.name}${s.ready > 0 ? `, ${s.ready} ready` : ""}`}>
                <title>{s.ready > 0 ? `${s.name}: ${s.ready} ready` : s.next ? `${s.name}: nothing ready yet` : `${s.name}: nothing on a timer`}</title>
                <circle cx={s.x} cy={s.y} r="3" className="pulsar-spoke-end" />
                <text x={s.labelX} y={s.labelY + 4} textAnchor={s.anchor}>
                  {s.short}
                  {s.ready > 0 ? <tspan className="n"> {s.ready}</tspan> : null}
                </text>
              </Link>
              {s.blips.map((b) => (
                <Link key={b.key} href={b.href} prefetch={false} aria-label={`${s.name}: ${b.label}${b.ready ? ", ready" : ""}`} className={`pulsar-blip ${b.kind} ${b.ready ? "ready" : ""}`} style={{ "--turn": b.turn } as React.CSSProperties}>
                  <title>{b.ready ? `${s.name} · ready: ${b.label}` : `${s.name} · ${KIND_WORD[b.kind]}: ${b.label}`}</title>
                  {/* A wide, unseen circle, so a small blip is easy to point at. */}
                  <circle cx={b.x} cy={b.y} r="9" fill="transparent" />
                  {b.ready ? (
                    <>
                      <circle cx={b.x} cy={b.y} r={b.count > 1 ? 8.5 : 5.5} className="dot" />
                      {b.count > 1 ? (
                        <text x={b.x} y={b.y + 3.6} textAnchor="middle" className="count">
                          {b.count}
                        </text>
                      ) : null}
                    </>
                  ) : (
                    <rect x={b.x - 3.4} y={b.y - 3.4} width="6.8" height="6.8" transform={`rotate(45 ${b.x} ${b.y})`} className="dot" />
                  )}
                </Link>
              ))}
            </g>
          );
        })}

        <circle cx={cx} cy={cy} r={SCOPE.core} className="pulsar-core" />
        <text x={cx} y={cy + (scope.ready > 0 ? 6 : 4)} textAnchor="middle" className={`pulsar-core-n ${scope.ready > 0 ? "" : "quiet"}`}>
          {scope.ready > 0 ? scope.ready : "0"}
        </text>
        <text x={cx} y={cy + 22} textAnchor="middle" className="pulsar-core-w">
          ready
        </text>
      </svg>
      {/* The beam: one turn every eight seconds, a transform and nothing else. */}
      <div className="pulsar-beam" aria-hidden style={{ left: `${(cx / SCOPE.width) * 100}%`, top: `${(cy / SCOPE.height) * 100}%`, width: `${((SCOPE.rim * 2) / SCOPE.width) * 100}%` }} />
      {scope.reset ? (
        <p className="pulsar-scope-note">
          Reset <Until at={scope.reset.at} />
        </p>
      ) : null}
    </div>
  );
}
