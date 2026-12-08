"use client";

import { useState } from "react";
import { iconImageUrls } from "@/lib/icons/sources";
import { isEmphasis, parseEsoMarkup, type EsoIcon } from "@/lib/text/eso-markup";

function TooltipIcon({ icon }: { icon: EsoIcon }) {
  const urls = iconImageUrls(icon.path);
  const [attempt, setAttempt] = useState(0);
  const src = urls[attempt];
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={src}
      src={src}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      decoding="async"
      onError={() => setAttempt((n) => n + 1)}
      className="rounded-sm"
      style={{
        display: "inline-block",
        width: "1em",
        height: "1em",
        margin: "0 0.15em",
        verticalAlign: "-0.15em",
      }}
    />
  );
}

/**
 * In-game tooltip text: `|c` colors and `|t` icons, not raw codes. The
 * game's white (its mark for a value) is drawn as emphasis in the page's
 * own ink; every other color keeps its hue.
 */
export function EsoText({ text, className = "" }: { text: string; className?: string }) {
  const runs = parseEsoMarkup(text);
  if (runs.length === 0) return null;
  return (
    <span className={`whitespace-pre-line ${className}`}>
      {runs.map((run, i) => {
        if (run.icon) return <TooltipIcon key={i} icon={run.icon} />;
        if (run.color) {
          return (
            <span key={i} className={isEmphasis(run.color) ? "eso-run eso-strong" : "eso-run"} style={{ ["--eso" as string]: run.color }}>
              {run.text}
            </span>
          );
        }
        return <span key={i}>{run.text}</span>;
      })}
    </span>
  );
}
