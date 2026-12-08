export type EsoIcon = { path: string; width: number; height: number };

export type EsoRun = { text: string; color: string | null; icon?: EsoIcon };

/** `|tW:H:/esoui/...dds|t` — path is the field that looks like a texture. */
function textureTag(inner: string): EsoIcon | null {
  const parts = inner.split(":");
  if (parts.length < 3) return null;
  const width = Number(parts[0]);
  const height = Number(parts[1]);
  const path = parts.slice(2).find((p) => p.includes("/") || /\.dds$/i.test(p));
  if (!path || !/\.dds$/i.test(path.split(/[?#]/)[0])) return null;
  const clamp = (n: number) => (Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 32) : 16);
  return {
    path: path.startsWith("/") ? path : `/${path}`,
    width: clamp(width),
    height: clamp(height),
  };
}

/**
 * Turn an in-game tooltip into colored runs.
 * GetAbilityDescription keeps ZOS markup (`|cRRGGBB` … `|r`, `|t` icons, `|H` links).
 * Numbers already resolved by the addon stay as written — this never fills `<<1>>`.
 */
export function parseEsoMarkup(input: string): EsoRun[] {
  const src = input.replace(/\^[nNmMfFpPgG]/g, "");
  const out: EsoRun[] = [];
  const stack: (string | null)[] = [null];
  let buf = "";

  const flush = () => {
    if (!buf) return;
    out.push({ text: buf, color: stack[stack.length - 1] ?? null });
    buf = "";
  };

  for (let i = 0; i < src.length; i++) {
    if (src[i] !== "|") {
      buf += src[i];
      continue;
    }
    const next = src[i + 1] ?? "";
    if (next === "|") {
      buf += "|";
      i += 1;
      continue;
    }
    if (next === "c" || next === "C") {
      const hex = src.slice(i + 2, i + 8);
      if (/^[0-9A-Fa-f]{6}$/.test(hex)) {
        flush();
        stack.push(`#${hex}`);
        i += 7;
        continue;
      }
    }
    if (next === "r" || next === "R") {
      flush();
      if (stack.length > 1) stack.pop();
      i += 1;
      continue;
    }
    if (next === "t" || next === "T") {
      const end = src.indexOf("|t", i + 2);
      if (end !== -1) {
        flush();
        const icon = textureTag(src.slice(i + 2, end));
        if (icon) out.push({ text: "", color: stack[stack.length - 1] ?? null, icon });
        i = end + 1;
        continue;
      }
    }
    if (next === "u" || next === "U") {
      const end = src.indexOf("|u", i + 2);
      if (end !== -1) {
        flush();
        const inner = src.slice(i + 2, end);
        const visible = inner.split(":").pop() ?? "";
        buf += visible;
        i = end + 1;
        continue;
      }
    }
    if (next === "h" || next === "H") {
      const openEnd = src.indexOf("|h", i + 2);
      const close = openEnd === -1 ? -1 : src.indexOf("|h", openEnd + 2);
      if (openEnd !== -1 && close !== -1) {
        flush();
        buf += src.slice(openEnd + 2, close);
        i = close + 1;
        continue;
      }
    }
    buf += "|";
  }
  flush();
  return out;
}

/**
 * The game's white is not a hue: it marks the values in a description (the
 * damage, the seconds, the percent) against the tooltip's tan body text.
 * In a scan of the live game (API 101051) it is 3,340 of the 3,343 color
 * tags in skill text and every one in set, food and Champion Point text.
 * A page draws it as emphasis in its own ink, not as literal white, which
 * a light page cannot show (see `.eso-strong` in quality.css).
 */
export function isEmphasis(color: string | null): boolean {
  return color != null && /^#f{6}$/i.test(color);
}

/** Visible words only, for a native `title` tooltip that cannot take color spans. */
export function esoPlainText(input: string): string {
  return parseEsoMarkup(input)
    .map((run) => run.text)
    .join("");
}

/** The game prefixes each set bonus with "(2 items)"; the count is shown beside it already. */
export function stripBonusCount(text: string): string {
  return text.replace(/^\s*\(\s*\d+\s+items?\s*\)\s*/i, "");
}
