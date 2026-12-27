"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { NirnsideMark } from "./nirnside-mark";

/**
 * The whole window while an update downloads and the app restarts (owner,
 * 27 December 2026: it should be the new one, like the launcher, so it
 * feels alive).
 *
 * The launcher's picture (`installer/launcher.html`), drawn again here: a
 * night sky, the orrery turning in it, the land along the foot. The
 * orrery's outer ring is the progress, as it is there: it fills as far as
 * the launcher says the update has come, turns green when the new version
 * answers, and ember when the update failed. Where nothing measures the
 * update (no launcher answers), no figure is shown and a light circles the
 * ring instead: a number nobody gave would be a guess.
 *
 * Drawn for Nirnside: plain shapes, nothing of the game's. No gold. The
 * words are in the look's own typefaces; nothing is fetched. Its colours
 * are the launcher's in every look, because it is the launcher's moment.
 * Reduced motion stills all of it.
 */
export interface UpdateScreenProps {
  /** The headline: what is happening now. */
  step: string;
  detail: string;
  /** 0 to 100, where `measured`. */
  percent: number;
  /** The launcher is reporting how far the update has come. */
  measured: boolean;
  /** The new version has answered: the window is about to reload. */
  ready: boolean;
  error: string | null;
  onBack: () => void;
}

/** How long the way out takes before the window reloads (`useAppUpdate` waits this long). */
export const UPDATE_LEAVE_MS = 900;

/** A tick every 7.5 degrees around the ring: long on the twelfths, short between. */
const TICKS = Array.from({ length: 48 }, (_, i) => {
  const a = (i * 7.5 * Math.PI) / 180;
  const len = i % 4 === 0 ? 14 : i % 2 === 0 ? 8 : 4;
  const at = (r: number) => [(Math.sin(a) * r).toFixed(1), (-Math.cos(a) * r).toFixed(1)] as const;
  const [x1, y1] = at(292);
  const [x2, y2] = at(292 + len);
  return { x1, y1, x2, y2 };
});

/** A still field of stars that twinkles, and now and then one that falls: the launcher's sky. */
function useSky() {
  const root = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let stars: { x: number; y: number; r: number; a: number; s: number; o: number }[] = [];
    let fall: { t0: number; x: number; y: number; dx: number; dy: number } | null = null;
    let nextFall = performance.now() + 4000;
    let last = 0;
    let raf = 0;
    // The same sky every time: a small generator with a fixed seed.
    let seed = 20261227;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#d9ecff";
      for (const s of stars) {
        ctx.globalAlpha = s.a * (still.matches ? 1 : 0.72 + 0.28 * Math.sin((t / 1000) * s.s + s.o));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, 6.2832);
        ctx.fill();
      }
      if (fall) {
        const k = (t - fall.t0) / 900;
        if (k >= 1) fall = null;
        else {
          const x = fall.x + fall.dx * k;
          const y = fall.y + fall.dy * k;
          const g = ctx.createLinearGradient(x, y, x - fall.dx * 0.18, y - fall.dy * 0.18);
          g.addColorStop(0, `rgba(242,248,255,${1 - k})`);
          g.addColorStop(1, "rgba(242,248,255,0)");
          ctx.globalAlpha = 1;
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - fall.dx * 0.18, y - fall.dy * 0.18);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed = 20261227;
      stars = Array.from({ length: Math.round((w * h) / 5200) }, () => ({
        x: rnd() * w,
        y: rnd() * h * 0.82,
        r: 0.4 + rnd() * rnd() * 1.5,
        a: 0.25 + rnd() * 0.6,
        s: 0.4 + rnd() * 1.6,
        o: rnd() * 6.28,
      }));
      draw(performance.now());
    };
    const frame = (t: number) => {
      if (!document.hidden && !still.matches && t - last > 33) {
        last = t;
        if (!fall && t > nextFall) {
          fall = { t0: t, x: w * (0.1 + Math.random() * 0.5), y: h * (0.05 + Math.random() * 0.25), dx: w * 0.26, dy: h * 0.2 };
          nextFall = t + 9000 + Math.random() * 9000;
        }
        draw(t);
      }
      raf = requestAnimationFrame(frame);
    };
    // The picture leans a little toward the pointer.
    let queued = false;
    const lean = (e: PointerEvent) => {
      if (still.matches || queued) return;
      queued = true;
      const px = (e.clientX / window.innerWidth) * 2 - 1;
      const py = (e.clientY / window.innerHeight) * 2 - 1;
      requestAnimationFrame(() => {
        queued = false;
        root.current?.style.setProperty("--px", px.toFixed(3));
        root.current?.style.setProperty("--py", py.toFixed(3));
      });
    };
    window.addEventListener("resize", size);
    window.addEventListener("pointermove", lean);
    size();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      window.removeEventListener("pointermove", lean);
    };
  }, []);
  return { root, canvas };
}

export function UpdateScreen({ step, detail, percent, measured, ready, error, onBack }: UpdateScreenProps) {
  const { root, canvas } = useSky();

  const phase = error ? "error" : ready ? "ready" : "working";
  const shown = Math.round(Math.max(0, Math.min(100, percent)));
  // The ring: full when ready; as far as the launcher says; on an error where it stopped, or whole where nothing measured it.
  const p = ready ? 1 : measured ? Math.max(0.02, shown / 100) : error ? 1 : 0;
  const headline = error ? "The update did not finish" : ready ? "Nirnside is up to date" : step;

  return (
    <div
      ref={root}
      className="upd"
      data-phase={phase}
      data-measured={measured || ready || !!error ? "yes" : "no"}
      style={{ "--p": p } as CSSProperties}
      role="status"
      aria-live="polite"
    >
      <div className="upd-scene" aria-hidden>
        <div className="upd-wash" />
        <canvas ref={canvas} className="upd-stars" />
        <div className="upd-aurora">
          <i />
          <i />
        </div>
        <div className="upd-land upd-far">
          <svg viewBox="0 0 1600 400" preserveAspectRatio="none">
            <path d="M0 400V250L130 205L250 240L400 150L520 215L640 180L800 245L930 170L1060 230L1210 140L1340 215L1470 185L1600 240V400Z" fill="#16224c" />
          </svg>
        </div>
        <div className="upd-orrery">
          <svg viewBox="-320 -320 640 640">
            <defs>
              <linearGradient id="upd-arc-ink" x1="-280" y1="280" x2="280" y2="-280" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#74e0b4" />
                <stop offset="1" stopColor="#f2f8ff" />
              </linearGradient>
              <radialGradient id="upd-sun-glow">
                <stop offset="0" stopColor="#d9ecff" stopOpacity="0.6" />
                <stop offset="0.1" stopColor="#a9d6ff" stopOpacity="0.26" />
                <stop offset="0.4" stopColor="#8fb4ff" stopOpacity="0.07" />
                <stop offset="1" stopColor="#8fb4ff" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="upd-body-glow">
                <stop offset="0" stopColor="#74e0b4" stopOpacity="0.5" />
                <stop offset="1" stopColor="#74e0b4" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g className="upd-ticks">
              {TICKS.map((t, i) => (
                <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />
              ))}
            </g>
            {/* The outer ring is the progress: it fills clockwise from the top. */}
            <g transform="rotate(-90)">
              <circle className="upd-track" r="280" />
              <circle className="upd-arc" r="280" />
              <g className="upd-head">
                <circle cx="280" r="16" fill="url(#upd-body-glow)" />
                <circle cx="280" r="5.5" fill="#f2f8ff" />
              </g>
            </g>
            <circle className="upd-ring" r="205" style={{ "--len": 1288, "--d": "160ms" } as CSSProperties} />
            <circle className="upd-ring" r="135" style={{ "--len": 849, "--d": "300ms" } as CSSProperties} />
            <circle className="upd-ring" r="72" style={{ "--len": 453, "--d": "440ms" } as CSSProperties} />
            <g className="upd-bodies">
              <g className="upd-turn" style={{ "--t": "150s" } as CSSProperties}>
                <circle cx="205" r="26" fill="url(#upd-body-glow)" />
                <circle cx="205" r="8" fill="#74e0b4" />
                <circle cx="-205" r="3" fill="#8fb4ff" />
              </g>
              <g className="upd-turn upd-back" style={{ "--t": "96s" } as CSSProperties}>
                <g transform="rotate(140)">
                  <circle cx="135" r="5.5" fill="#d9ecff" />
                </g>
                <g transform="rotate(20)">
                  <circle cx="135" r="2.5" fill="#8fb4ff" />
                </g>
              </g>
              <g className="upd-turn" style={{ "--t": "58s" } as CSSProperties}>
                <g transform="rotate(-110)">
                  <circle cx="72" r="4" fill="#8fb4ff" />
                </g>
              </g>
            </g>
            <circle r="230" fill="url(#upd-sun-glow)" />
            <circle className="upd-sun" r="11" fill="#f2f8ff" />
          </svg>
        </div>
        <div className="upd-mist" />
        <div className="upd-land">
          <svg className="upd-mid" viewBox="0 0 1600 400" preserveAspectRatio="none">
            <path d="M0 400V300L110 270L230 310L330 245L470 300L610 260L720 315L880 270L1010 305L1130 235L1290 300L1420 265L1600 310V400Z" fill="#0c142e" />
          </svg>
          <svg className="upd-near" viewBox="0 0 1600 400" preserveAspectRatio="none">
            <path d="M0 400V350C160 330 240 372 400 356C560 340 640 378 820 362C1000 346 1090 380 1260 360C1400 344 1500 368 1600 352V400Z" fill="#05070f" />
          </svg>
        </div>
      </div>

      <div className="upd-ui">
        <div className="upd-top">
          <NirnsideMark className="upd-mark" />
          <div className="upd-wordmark">
            Nirnside<small>{error ? "Update" : ready ? "Updated" : "Updating"}</small>
          </div>
        </div>
        <div className="upd-body">
          <div className="upd-hero">
            <h1 key={headline}>{headline}</h1>
            <p className={error ? "upd-err" : undefined}>{error || (ready ? "Opening the new version." : detail)}</p>
            {error ? null : (
              <ul className="upd-promises">
                <li>
                  <Tick />
                  Your account stays on this PC. Nothing is uploaded.
                </li>
                <li>
                  <Tick />
                  This window reloads by itself when the new version is ready.
                </li>
              </ul>
            )}
          </div>
          <div className="upd-action">
            {error ? (
              <button type="button" onClick={onBack} className="upd-go">
                Back to Nirnside
              </button>
            ) : (
              <div className="upd-meter">
                {measured || ready ? (
                  <div className="upd-pct">
                    {ready ? 100 : shown}
                    <small>%</small>
                  </div>
                ) : null}
                <div className="upd-step">{ready ? "Ready" : step}</div>
                <div className="upd-detail">{ready ? "Opening Nirnside" : measured ? detail : "Waiting for the new version to answer"}</div>
                <div className="upd-line">
                  <i />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="upd-veil" aria-hidden />
    </div>
  );
}

function Tick() {
  return (
    <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 7.5l3.2 3.2L12 3.6" />
    </svg>
  );
}
