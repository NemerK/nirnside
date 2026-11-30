/**
 * Scenes drawn for Nirnside: small night landscapes, one for each part of
 * the app. Every shape here is original, built from plain silhouettes;
 * nothing is traced or taken from the game's artwork or ZeniMax's marks.
 *
 * A scene has no colors of its own. Its ink is `currentColor` at a few
 * strengths and its lights (a window, a fire, a pennant) are
 * `--art-glow`, so each look tints it with its own palette (art.css).
 */

export const SCENE_KINDS = ["moons", "hoard", "manor", "summit", "road", "camp", "banners", "forge", "tower", "chart"] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];

const GLOW = "var(--art-glow, currentColor)";

const STARS: readonly [number, number, number][] = [
  [28, 22, 0.8], [64, 48, 0.6], [102, 16, 1], [141, 38, 0.7], [176, 12, 0.6], [214, 30, 0.9], [247, 52, 0.6],
  [272, 18, 0.7], [305, 34, 0.6], [338, 10, 0.9], [366, 44, 0.6], [402, 20, 0.7], [436, 38, 0.9], [462, 14, 0.6],
  [120, 62, 0.6], [196, 68, 0.6], [452, 66, 0.7], [20, 70, 0.6],
];

function Stars({ skip = [] }: { skip?: readonly number[] }) {
  return (
    <g fill="currentColor">
      {STARS.map(([x, y, r], i) => (skip.includes(i) ? null : <circle key={i} cx={x} cy={y} r={r} opacity={0.35 + r * 0.45} />))}
    </g>
  );
}

/** A far range and the ground in front of it: the land every scene stands on. */
function Land({ far = true }: { far?: boolean }) {
  return (
    <g fill="currentColor">
      {far ? <path opacity={0.16} d="M0 122 38 101 70 113 116 86 158 109 204 80 248 105 298 74 344 101 388 84 430 105 480 90V160H0Z" /> : null}
      <path opacity={0.3} d="M0 141Q110 127 232 136T480 128V160H0Z" />
    </g>
  );
}

function Pine({ x, y, s = 1, o = 0.55 }: { x: number; y: number; s?: number; o?: number }) {
  return (
    <path
      fill="currentColor"
      opacity={o}
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -30 7 -17H3L10 -6H4L12 6H1V12H-1V6H-12L-4 -6H-10L-3 -17H-7Z"
    />
  );
}

function Moons() {
  return (
    <>
      <Stars skip={[9, 10, 11]} />
      <circle cx={352} cy={50} r={31} fill="currentColor" opacity={0.2} />
      <g fill="currentColor" opacity={0.14}>
        <circle cx={341} cy={41} r={7} />
        <circle cx={364} cy={60} r={9} />
        <circle cx={358} cy={36} r={3.5} />
      </g>
      <circle cx={412} cy={30} r={11} fill={GLOW} opacity={0.45} />
      <g fill="currentColor">
        <path opacity={0.16} d="M0 124 44 98 78 112 128 74 170 106 212 86 262 112 300 92 338 110 390 70 432 104 480 84V160H0Z" />
        <path opacity={0.34} d="M150 150 232 84 256 104 280 78 372 150Z" />
        <path opacity={0.22} d="M232 84 242 100 250 94 256 104 264 96 272 104 280 78 268 86 256 104 244 90Z" />
        <path opacity={0.3} d="M0 143Q120 130 240 138T480 130V160H0Z" />
      </g>
      <Pine x={398} y={128} s={0.9} />
      <Pine x={420} y={130} s={0.7} o={0.45} />
      <Pine x={446} y={127} s={1.05} />
      <Pine x={118} y={134} s={0.6} o={0.4} />
    </>
  );
}

function Hoard() {
  return (
    <>
      <Stars />
      <Land />
      <g fill="currentColor">
        {/* A barrel, a crate and a sack beside the chest. */}
        <path opacity={0.42} d="M268 104Q262 121 268 138H292Q298 121 292 104Z" />
        <path opacity={0.2} d="M265 114H295V117H265ZM265 126H295V129H265Z" />
        <path opacity={0.4} d="M404 112H438V138H404Z" />
        <path opacity={0.2} d="M404 112 438 138H434L404 116ZM438 112 404 138H408L438 116Z" />
        <path opacity={0.5} d="M446 138Q438 122 450 112Q448 106 454 104Q460 106 458 112Q470 122 462 138Z" />
        {/* The chest: an arched lid on a banded box. */}
        <path opacity={0.62} d="M312 106Q312 84 352 84Q392 84 392 106V138H312Z" />
        <path opacity={0.28} d="M312 106H392V110H312ZM330 86H336V138H330ZM368 86H374V138H368Z" />
      </g>
      <rect x={347} y={103} width={10} height={12} rx={2} fill={GLOW} opacity={0.9} />
      <g fill={GLOW} opacity={0.75}>
        <ellipse cx={300} cy={139} rx={5} ry={1.8} />
        <ellipse cx={309} cy={141.5} rx={5} ry={1.8} />
        <ellipse cx={397} cy={140} rx={5} ry={1.8} />
      </g>
    </>
  );
}

function Manor() {
  return (
    <>
      <Stars skip={[10]} />
      <circle cx={404} cy={36} r={13} fill="currentColor" opacity={0.22} />
      <Land />
      <g fill="currentColor">
        <path opacity={0.36} d="M210 150Q330 104 470 150Z" />
        {/* The house: a hall with a wing, two chimneys. */}
        <path opacity={0.66} d="M300 132V100L332 78 364 100V132Z" />
        <path opacity={0.58} d="M364 132V108H400L410 116V132Z" />
        <path opacity={0.66} d="M316 90V74H323V85ZM384 108V96H390V108Z" />
        <path opacity={0.3} d="M294 101 332 74 370 101 366 104 332 80 298 104Z" />
        {/* A tree and a fence. */}
        <path opacity={0.5} d="M262 132V116H265V132Z" />
        <circle opacity={0.46} cx={263.5} cy={106} r={13} />
        <circle opacity={0.4} cx={253} cy={112} r={8} />
        <path opacity={0.4} d="M416 132V124H418V126H428V124H430V126H440V124H442V132H440V129H430V132H428V129H418V132Z" />
      </g>
      <g fill={GLOW} opacity={0.9}>
        <rect x={311} y={106} width={8} height={10} rx={1} />
        <rect x={345} y={106} width={8} height={10} rx={1} />
        <rect x={376} y={114} width={7} height={8} rx={1} />
        <path d="M327 132V120Q332 114 337 120V132Z" opacity={0.5} />
      </g>
    </>
  );
}

function Summit() {
  return (
    <>
      <Stars skip={[9]} />
      <g fill="currentColor">
        <path opacity={0.16} d="M0 126 50 102 96 118 150 88 196 112 240 96 480 118V160H0Z" />
        <path opacity={0.26} d="M180 152 262 86 292 110 318 92 392 152Z" />
        <path opacity={0.46} d="M250 152 352 38 378 70 392 58 474 152Z" />
        <path opacity={0.26} d="M352 38 338 62 348 56 356 70 364 58 374 72 378 70Z" />
        <path opacity={0.3} d="M0 145Q120 134 240 141T480 136V160H0Z" />
        {/* The standard at the top. */}
        <path opacity={0.8} d="M351 40V14H353V40Z" />
      </g>
      <path fill={GLOW} opacity={0.9} d="M353 15 374 19 366 23 374 28 353 30Z" />
      <path fill="none" stroke="currentColor" strokeWidth={1.4} strokeDasharray="2 5" strokeLinecap="round" opacity={0.5} d="M300 150Q322 128 338 122T350 96Q340 82 352 66" />
      <Pine x={228} y={136} s={0.7} o={0.45} />
      <Pine x={208} y={139} s={0.55} o={0.38} />
    </>
  );
}

function Road() {
  return (
    <>
      <Stars skip={[14, 15]} />
      {/* The day turning over: light on the horizon. */}
      <path fill={GLOW} opacity={0.3} d="M196 118A44 44 0 0 1 284 118Z" />
      <g stroke={GLOW} strokeWidth={1.3} strokeLinecap="round" opacity={0.3}>
        <path d="M240 62V52M197 80 190 73M283 80 290 73M180 108H170M300 108H310" />
      </g>
      <g fill="currentColor">
        <path opacity={0.2} d="M0 122Q90 98 190 118T380 108 480 116V160H0Z" />
        <path opacity={0.32} d="M0 142Q140 120 260 134T480 126V160H0Z" />
        {/* The road, wide at your feet and thin at the horizon. */}
        <path opacity={0.22} d="M286 160Q330 138 300 128Q268 120 248 117L252 117Q282 119 318 127Q362 138 344 160Z" />
        {/* A signpost at the fork. */}
        <path opacity={0.72} d="M388 150V88H392V150Z" />
        <path opacity={0.72} d="M392 92H426L433 98 426 104H392ZM388 108H358L351 114 358 120H388Z" />
        <path opacity={0.5} d="M380 150Q390 144 400 150Z" />
      </g>
      <Pine x={446} y={132} s={0.95} />
      <Pine x={466} y={134} s={0.7} o={0.45} />
    </>
  );
}

function Camp() {
  return (
    <>
      <Stars skip={[11]} />
      <circle cx={420} cy={28} r={10} fill="currentColor" opacity={0.24} />
      <Land />
      <Pine x={268} y={128} s={1.25} />
      <Pine x={292} y={130} s={0.85} o={0.45} />
      <Pine x={452} y={127} s={1.1} />
      <g fill="currentColor">
        {/* The tent, its flap open. */}
        <path opacity={0.64} d="M306 140 344 96 382 140Z" />
        <path opacity={0.78} d="M343 92 345 92 346 98 342 98Z" />
        <path opacity={0.3} d="M336 140 344 110 352 140Z" />
        {/* Logs to sit on, and the fire's own. */}
        <path opacity={0.55} d="M424 137H444V141H424Z" />
        <path opacity={0.6} d="M392 141 410 136 411 139 393 144ZM395 136 412 141 411 144 394 139Z" />
      </g>
      <path fill={GLOW} opacity={0.3} d="M402 139m-17 0a17 9 0 1 0 34 0a17 9 0 1 0 -34 0" />
      <path fill={GLOW} opacity={0.95} d="M402 138Q393 131 399 122Q400 127 403 125Q401 117 406 112Q406 120 410 124Q414 131 402 138Z" />
      <path fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" opacity={0.28} d="M405 106Q399 96 406 88T404 70" />
      <g fill={GLOW} opacity={0.8}>
        <circle cx={413} cy={112} r={0.9} />
        <circle cx={396} cy={106} r={0.8} />
        <circle cx={409} cy={98} r={0.7} />
      </g>
    </>
  );
}

function Banners() {
  const pennant = (x: number, top: number, h: number, o: number) => (
    <g key={x}>
      <path fill="currentColor" opacity={0.75} d={`M${x} 142V${top - 6}H${x + 2}V142Z`} />
      <path fill="currentColor" opacity={0.75} d={`M${x - 3} ${top - 8}H${x + 5}V${top - 6}H${x - 3}Z`} />
      <path fill={GLOW} opacity={o} d={`M${x + 2} ${top}H${x + 24}V${top + h}L${x + 13} ${top + h - 9} ${x + 2} ${top + h}Z`} />
    </g>
  );
  return (
    <>
      <Stars />
      <Land />
      <g fill="currentColor">
        <path opacity={0.34} d="M220 152Q340 112 480 144V160H220Z" />
        {/* Spears stacked between the standards. */}
        <path opacity={0.5} d="M332 140 340 92 341.5 92 335 140ZM350 140 342 92 340.5 92 347 140ZM339 88 341 82 343 88Z" />
      </g>
      {pennant(296, 78, 40, 0.5)}
      {pennant(372, 62, 48, 0.85)}
      {pennant(428, 84, 36, 0.6)}
    </>
  );
}

function Forge() {
  return (
    <>
      <Stars />
      <Land />
      <g fill="currentColor">
        {/* The smithy behind, its chimney smoking. */}
        <path opacity={0.4} d="M392 138V104L422 86 452 104V138Z" />
        <path opacity={0.4} d="M436 96V76H446V102Z" />
        {/* The anvil on its block, a hammer leaning on it. */}
        <path opacity={0.5} d="M312 138V128H360V138Z" />
        <path opacity={0.74} d="M300 104H372Q370 113 350 116V122H358V128H314V122H322V116Q306 114 300 104Z" />
        <path opacity={0.74} d="M300 104 276 108 300 113Z" />
        <path opacity={0.66} d="M368 138 384 102 387 103 372 139Z" />
        <path opacity={0.74} d="M376 95 396 102 393 110 373 103Z" />
      </g>
      <path fill={GLOW} opacity={0.9} d="M408 138V120Q416 110 424 120V138Z" />
      <path fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" opacity={0.26} d="M441 72Q434 62 442 54T438 36" />
      <g fill={GLOW}>
        <circle cx={330} cy={96} r={1.3} opacity={0.95} />
        <circle cx={342} cy={88} r={1} opacity={0.85} />
        <circle cx={321} cy={86} r={0.9} opacity={0.75} />
        <circle cx={352} cy={97} r={0.9} opacity={0.8} />
        <circle cx={336} cy={76} r={0.8} opacity={0.6} />
        <circle cx={312} cy={94} r={0.8} opacity={0.6} />
      </g>
    </>
  );
}

function Tower() {
  return (
    <>
      <Stars skip={[11, 12]} />
      {/* A crescent. */}
      <path fill="currentColor" opacity={0.32} d="M428 18A17 17 0 1 0 446 44 13.5 13.5 0 0 1 428 18Z" />
      <Land />
      <g fill="currentColor">
        <path opacity={0.4} d="M286 152 322 118 346 112 370 116 412 152Z" />
        {/* The tower and its lower hall. */}
        <path opacity={0.68} d="M334 114V58H358V114Z" />
        <path opacity={0.68} d="M329 58 346 26 363 58Z" />
        <path opacity={0.68} d="M331 62H361V58H331Z" />
        <path opacity={0.6} d="M358 114V92H378V116Z" />
        <path opacity={0.6} d="M355 92 368 78 381 92Z" />
        <path opacity={0.8} d="M345.5 26V16H346.5V26Z" />
      </g>
      <path fill={GLOW} opacity={0.6} d="M346.5 16 354 18.5 346.5 21Z" />
      <g fill={GLOW} opacity={0.92}>
        <path d="M342 80V72Q346 67 350 72V80Z" />
        <rect x={364} y={100} width={6} height={7} rx={1} opacity={0.75} />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" opacity={0.45}>
        <path d="M290 46q4 -4 7 0q3 -4 7 0M312 60q3 -3 5 0q2 -3 5 0" />
      </g>
      <Pine x={300} y={134} s={0.7} o={0.45} />
      <Pine x={430} y={132} s={0.9} />
    </>
  );
}

function Chart() {
  const pts: readonly [number, number][] = [[286, 96], [314, 62], [352, 74], [382, 40], [420, 58], [404, 94], [352, 74]];
  return (
    <>
      <Stars skip={[8, 9, 10, 11, 12]} />
      {/* A chart of the sky: rings, a meridian, and one figure joined up. */}
      <g fill="none" stroke="currentColor" opacity={0.22} strokeWidth={1}>
        <circle cx={352} cy={72} r={62} strokeDasharray="1 5" strokeLinecap="round" />
        <circle cx={352} cy={72} r={44} />
        <path d="M352 4V140M284 72H420" strokeDasharray="6 6" />
      </g>
      <polyline fill="none" stroke={GLOW} strokeWidth={1.2} opacity={0.6} points={pts.map((p) => p.join(",")).join(" ")} />
      <g fill={GLOW}>
        {pts.slice(0, 6).map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i === 3 ? 3 : 2} opacity={0.95} />
        ))}
      </g>
      <path fill="currentColor" opacity={0.75} d="M382 28 384 36 392 40 384 44 382 52 380 44 372 40 380 36Z" transform="translate(0 0) scale(1)" style={{ transformOrigin: "382px 40px", transform: "scale(0.55)" }} />
      <Land />
    </>
  );
}

const SCENES: Record<SceneKind, () => React.ReactElement> = {
  moons: Moons,
  hoard: Hoard,
  manor: Manor,
  summit: Summit,
  road: Road,
  camp: Camp,
  banners: Banners,
  forge: Forge,
  tower: Tower,
  chart: Chart,
};

/**
 * `fit="strip"` shows the whole scene, wide and low (behind a heading).
 * `fit="tall"` fills a narrow, tall box with the scene's right-hand part,
 * where every scene keeps its subject (a sidebar).
 */
export function Scene({ kind, className, fit = "strip" }: { kind: SceneKind; className?: string; fit?: "strip" | "tall" }) {
  const Body = SCENES[kind];
  return (
    <svg
      viewBox={fit === "tall" ? "250 0 230 160" : "0 0 480 160"}
      className={className}
      aria-hidden
      focusable="false"
      preserveAspectRatio={fit === "tall" ? "xMidYMax slice" : "xMaxYMin meet"}
    >
      <Body />
    </svg>
  );
}

/**
 * The land along the foot of a sky: two ranges, a treeline and one far
 * tower with a light in it. Stretched to the window's width, so the
 * shapes are kept low and broad.
 */
export function Horizon({ className }: { className?: string }) {
  const pines = [36, 58, 74, 212, 236, 428, 452, 470, 604, 760, 782, 806, 1010, 1032, 1196, 1218, 1242, 1372, 1396];
  return (
    <svg viewBox="0 0 1440 120" className={className} aria-hidden focusable="false" preserveAspectRatio="xMidYMax slice">
      <path fill="currentColor" opacity={0.45} d="M0 86 60 62 104 78 168 44 226 76 290 54 352 82 430 40 498 74 566 58 640 84 716 48 790 78 868 60 940 84 1016 46 1088 76 1160 56 1236 82 1310 50 1378 76 1440 60V120H0Z" />
      <path fill="currentColor" opacity={0.75} d="M0 104Q180 84 360 98T720 94 1080 100 1440 90V120H0Z" />
      <g fill="currentColor">
        {pines.map((x, i) => (
          <path key={x} transform={`translate(${x} ${98 - (i % 3)}) scale(${0.5 + (i % 4) * 0.09})`} d="M0 -30 7 -17H3L10 -6H4L12 6H1V12H-1V6H-12L-4 -6H-10L-3 -17H-7Z" />
        ))}
        <path d="M1118 96V66H1130V96ZM1115 66 1124 50 1133 66Z" />
      </g>
      <rect x={1122} y={74} width={4} height={6} rx={1} fill={GLOW} />
      <path fill="currentColor" d="M0 112Q360 100 720 108T1440 104V120H0Z" />
    </svg>
  );
}
