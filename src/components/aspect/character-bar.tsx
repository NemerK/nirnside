"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useKeptView } from "@/components/keep-view";
import { Ago } from "@/components/live-time";
import { ASPECT_LIGHT, ROLE_WORDS, aspectClass, aspectRoleClass } from "@/lib/aspect/classes";
import { LINES, lineDesign } from "@/lib/aspect/lines";
import { formatNumber } from "@/lib/format";
import { vampireWords } from "@/lib/game/curses";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";
import { AspectEmblem } from "./emblem";
import { ASPECT_FX } from "./fx-data";
import { useAspectFrame } from "./frame";
import { LineSigns } from "./line-signs";
import { designMarkup } from "./one";

/**
 * A character's page in Aspect: the stage. Who this is, large, under what
 * their class does in the role the player gave them (aspect-fx.css), then
 * the character's pages as tabs and the page itself.
 *
 * The class is the save's; the role is the player's own word (one of
 * Nirnside's three, lib/db/roles.ts) and is never read as the game's
 * state. With no role set the class alone is drawn.
 *
 * A character who plays borrowed skill lines (subclassing) is drawn as
 * the player chose in Settings (owner, 30 December 2026: "we should have
 * both options to select from", and then a third): their class's picture
 * as everyone has it, which is what nobody choosing gives; that picture
 * with their three lines as signs under their name; or the three lines as
 * one design in the picture's place (one.ts). Which three is the save's
 * answer, as of their last save; a character playing their own three, or
 * whose save does not say, always has their class's picture.
 *
 * The effects are keyed by character and role, so they make their entrance
 * when either changes and not again for every tab. Stepping keeps the page
 * you are on ([ and ] do the same).
 *
 * `root` is the look's first address: Aspect's own, or Prism's, which
 * stands the same stage on one of Aether's cards and gives `go` so that a
 * step by key flies as a step by click does.
 */
/**
 * A curse's own marks on the emblem's ring (aspect-fx.css, `.afx-curse`): a
 * vampire's fangs, a ring of blood that runs from its foot, a glow that
 * beats, and bats; a werewolf's moon with a wolf howling against it, and
 * claw marks. The first wolf was sent back the same day ("it looks like
 * it has an ant eater"); this one was drawn again from the head out: a
 * thick muzzle with a fang, the jaw open, an ear up, a lit eye, a mane. On the ring because
 * every class and role shares it and no picture fills it. Whether a
 * character is cursed is the save's answer (their Vampire or Werewolf
 * line, game/curses.ts), as of their last save.
 *
 * The vampire's were made loud on purpose (owner, 30 December 2026, of the
 * first, a thin crescent: "not enough of an indicator for vamp"), and the
 * curse is said in words beside the class as well.
 */
const vars = (v: Record<string, string>) => v as CSSProperties;
/** Blood running from the ring's foot: where each run starts from the ring's centre, and how long it is. */
const DRIPS = [
  { "--x": "-36px", "--y": "49px", "--h": "14px", "--w": "1.5s" },
  { "--x": "-19px", "--y": "59px", "--h": "24px", "--w": "1.7s" },
  { "--x": "-2px", "--y": "62px", "--h": "13px", "--w": "1.6s" },
  { "--x": "16px", "--y": "59px", "--h": "19px", "--w": "1.9s" },
];
/** The bats that leave once, with the entrance: where each ends, from the emblem. */
const BURST = [
  { "--bx": "-150px", "--by": "-96px", "--w": "1.3s" },
  { "--bx": "-70px", "--by": "-128px", "--w": "1.38s" },
  { "--bx": "40px", "--by": "-132px", "--w": "1.34s" },
  { "--bx": "150px", "--by": "-104px", "--w": "1.44s" },
  { "--bx": "-176px", "--by": "-30px", "--w": "1.5s" },
];
/** And the ones that keep leaving, among the drifting effects. */
const BATS = [
  { "--bx": "-128px", "--by": "-92px", "--w": "3s", "--t": "7s" },
  { "--bx": "-40px", "--by": "-126px", "--w": "4.6s", "--t": "6.2s" },
  { "--bx": "96px", "--by": "-112px", "--w": "6.1s", "--t": "7.6s" },
  { "--bx": "-168px", "--by": "-24px", "--w": "7.9s", "--t": "6.8s" },
];

function AspectCurse({ vampire, werewolf, calm }: { vampire: boolean; werewolf: boolean; calm: boolean }) {
  if (vampire) {
    return (
      <span className={`afx-curse afx-curse-vampire ${calm ? "calm" : ""}`} aria-hidden>
        <i className="halo" />
        <i className="rim" />
        <i className="line" />
        <i className="fang" />
        <i className="fang r" />
        {DRIPS.map((d) => (
          <i key={d["--x"]} className="drip" style={vars(d)} />
        ))}
        <i className="drop amb" style={vars({ "--x": "-36px", "--y": "67px", "--w": "3.2s" })} />
        <i className="drop amb" style={vars({ "--x": "-2px", "--y": "79px", "--w": "5s" })} />
        {BURST.map((b) => (
          <i key={b["--bx"]} className="bat burst" style={vars(b)} />
        ))}
        {BATS.map((b) => (
          <i key={b["--bx"]} className="bat amb" style={vars(b)} />
        ))}
      </span>
    );
  }
  if (werewolf) {
    return (
      <span className={`afx-curse afx-curse-werewolf ${calm ? "calm" : ""}`} aria-hidden>
        <i className="moon" />
        <i className="wolf">
          <i className="eye" />
        </i>
        <i className="howl amb" />
        <i className="howl amb" style={vars({ "--w": "3.75s" })} />
        <i className="howl amb" style={vars({ "--w": "4.1s" })} />
        <i className="claw" />
        <i className="claw" style={{ "--x": "10%", "--y": "50%", "--w": "1.76s" } as CSSProperties} />
        <i className="claw" style={{ "--x": "24%", "--y": "56%", "--w": "1.82s" } as CSSProperties} />
      </span>
    );
  }
  return null;
}

export function AspectStage({ id, root = "/aspect", go, children }: { id: string; root?: string; go?: (href: string) => void; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { members, roles, ambient, lines } = useAspectFrame();
  const base = `${root}/c/${encodeURIComponent(id)}`;
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const section = rest.replace(/^\//, "").split("/")[0] ?? "";
  const index = members.findIndex((m) => m.id === id);
  const current = index >= 0 ? members[index] : null;
  const step = (by: number) => (members.length > 1 && index >= 0 ? members[(index + by + members.length) % members.length] : null);
  const prev = step(-1);
  const next = step(1);
  const view = useKeptView();
  const prevHref = prev ? `${root}/c/${encodeURIComponent(prev.id)}${rest}${view}` : null;
  const nextHref = next ? `${root}/c/${encodeURIComponent(next.id)}${rest}${view}` : null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      const to = e.key === "[" ? prevHref : e.key === "]" ? nextHref : null;
      if (!to) return;
      if (go) go(to);
      else router.push(to);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, go, prevHref, nextHref]);

  const cls = aspectClass(current?.className);
  const role = roles[id] ?? null;
  const light = cls ? ASPECT_LIGHT[cls] : null;
  const style = light ? ({ "--a": light.a, "--b": light.b } as CSSProperties) : undefined;
  // Their three lines as a design, where the player asked for more than the class's picture and the save shows borrowed lines.
  const own = current?.classLines?.own.join("|") ?? "";
  const borrowed = current?.classLines?.borrowed.join("|") ?? "";
  const design = useMemo(
    () => (lines === "class" || !borrowed ? null : lineDesign(cls, { own: own.split("|"), borrowed: borrowed.split("|") }, role)),
    [lines, cls, own, borrowed, role],
  );
  const one = useMemo(() => (design && lines === "design" ? designMarkup(design, role) : null), [design, lines, role]);

  return (
    <div className={`aspect-stage ${cls ? "has-fx" : ""}`} style={style}>
      <div className="aspect-glow" aria-hidden />
      {cls && one ? (
        <div
          key={`${id}:${role ?? "none"}:one`}
          className={`afx c-${cls} ${ambient ? "" : "calm"}`}
          aria-hidden
          // Nirnside's own fixed drawing (one.ts, from fx-data.ts and one-data.ts): nothing of the player's and nothing read from anywhere.
          dangerouslySetInnerHTML={{ __html: one }}
        />
      ) : cls ? (
        <div
          key={`${id}:${role ?? "none"}`}
          className={`afx c-${cls} ${aspectRoleClass(role)} ${ambient ? "" : "calm"}`}
          aria-hidden
          // Nirnside's own fixed drawing (fx-data.ts): nothing of the player's and nothing read from anywhere.
          dangerouslySetInnerHTML={{ __html: ASPECT_FX[cls] }}
        />
      ) : null}

      {current ? (
        <section className="aspect-hero" key={id}>
          <div className="aspect-hero-ring">
            <AspectEmblem cls={cls} />
            <AspectCurse vampire={current.vampireStage > 0} werewolf={current.werewolf} calm={!ambient} />
          </div>
          <div className="aspect-hero-words min-w-0">
            <p className="aspect-kind">
              {current.className}
              {role ? ` · ${ROLE_WORDS[role]}` : ""}
              {current.vampireStage > 0 ? (
                <span className="aspect-curse-word vampire">{` · ${vampireWords(current.vampireStage)}`}</span>
              ) : current.werewolf ? (
                <span className="aspect-curse-word werewolf"> · Werewolf</span>
              ) : null}
            </p>
            <h1 className="aspect-name">{current.name}</h1>
            <p className="aspect-facts">
              {current.level >= 50 ? `Champion ${formatNumber(current.championPoints)}` : `Level ${current.level}`}
              {current.lastSeen != null ? (
                <>
                  {" · last played "}
                  <Ago at={current.lastSeen} />
                </>
              ) : (
                " · not read from the game yet"
              )}
            </p>
            {design && cls && lines === "signs" ? <LineSigns lines={design.lines} own={cls} /> : null}
            {design && lines === "design" ? <p className="sr-only">Plays {design.lines.map((k) => LINES[k].name).join(", ")}.</p> : null}
          </div>
        </section>
      ) : null}
      <div className="aspect-rule" aria-hidden />

      <div className="aspect-under">
        <nav aria-label="Character pages" className="aspect-tabs">
          {CHARACTER_SECTIONS.map((s) => (
            <Link key={s.id || "overview"} href={s.id ? `${base}/${s.id}` : base} aria-current={section === s.id ? "page" : undefined}>
              {s.label}
            </Link>
          ))}
        </nav>
        {current && members.length > 1 ? (
          <p className="aspect-step">
            {prev && prevHref ? (
              <Link href={prevHref} title={`${prev.name}: previous character ( [ )`}>
                <ChevronLeft className="h-4 w-4" aria-hidden />
                <span className="sr-only">Previous character</span>
              </Link>
            ) : null}
            <span className="px-1.5">
              {index + 1} of {members.length}
            </span>
            {next && nextHref ? (
              <Link href={nextHref} title={`${next.name}: next character ( ] )`}>
                <span className="sr-only">Next character</span>
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>

      <div className="aspect-stage-body">{children}</div>
    </div>
  );
}
