"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useKeptView } from "@/components/keep-view";
import { Ago } from "@/components/live-time";
import { ASPECT_LIGHT, ROLE_WORDS, aspectClass, aspectRoleClass } from "@/lib/aspect/classes";
import { formatNumber } from "@/lib/format";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";
import { AspectEmblem } from "./emblem";
import { ASPECT_FX } from "./fx-data";
import { useAspectFrame } from "./frame";

/**
 * A character's page in Aspect: the stage. Who this is, large, under what
 * their class does in the role the player gave them (aspect-fx.css), then
 * the character's pages as tabs and the page itself.
 *
 * The class is the save's; the role is the player's own word (one of
 * Nirnside's three, lib/db/roles.ts) and is never read as the game's
 * state. With no role set the class alone is drawn.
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
 * vampire's blood crescent, drops and bats; a werewolf's moon and claw
 * marks. On the ring because every class and role shares it and no picture
 * fills it. Whether a character is cursed is the save's answer (their
 * Vampire or Werewolf line, game/curses.ts), as of their last save.
 */
function AspectCurse({ vampire, werewolf, calm }: { vampire: boolean; werewolf: boolean; calm: boolean }) {
  if (vampire) {
    return (
      <span className={`afx-curse afx-curse-vampire ${calm ? "calm" : ""}`} aria-hidden>
        <i className="rim" />
        <i className="drop amb" />
        <i className="drop amb" style={{ "--x": "52%", "--w": "3.9s" } as CSSProperties} />
        <i className="bat amb" />
        <i className="bat amb" style={{ "--bx": "-36px", "--by": "-112px", "--w": "3.7s" } as CSSProperties} />
        <i className="bat amb" style={{ "--bx": "78px", "--by": "-98px", "--w": "5.4s" } as CSSProperties} />
      </span>
    );
  }
  if (werewolf) {
    return (
      <span className={`afx-curse afx-curse-werewolf ${calm ? "calm" : ""}`} aria-hidden>
        <i className="moon" />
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
  const { members, roles, ambient } = useAspectFrame();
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

  return (
    <div className={`aspect-stage ${cls ? "has-fx" : ""}`} style={style}>
      <div className="aspect-glow" aria-hidden />
      {cls ? (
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
          <div className="min-w-0">
            <p className="aspect-kind">
              {current.className}
              {role ? ` · ${ROLE_WORDS[role]}` : ""}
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
