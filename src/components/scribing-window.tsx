"use client";

import { CheckBox } from "@/components/check-box";
import { EsoText } from "@/components/eso-text";
import { GameIcon } from "@/components/game-icon";
import { Modal } from "@/components/modal";
import { classColor } from "@/lib/classes";
import { standings, type Scribe, type ScribeStanding } from "@/lib/game/scribing";

/**
 * The window that opens on a script or a grimoire in the Library's
 * Scribing page (owner, December 2026): what it does, in the game's words,
 * and every character against it. Those who do not have it yet are listed
 * first; a yes or no is the tick box after the name.
 *
 * It is always about the whole roster, whichever character the page is
 * being read for: that character's row is only set in heavier type.
 */
export function ScribingWindow({
  name,
  kind,
  icon,
  text,
  scribes,
  has,
  words,
  reading,
  action,
  onClose,
}: {
  name: string;
  /** What it is, in a line: "Focus script", "Grimoire · Soul Magic". */
  kind: string;
  icon?: string | null;
  /** What it does, as the catalog has it. */
  text: string;
  /** Every saved character. */
  scribes: Scribe[];
  has: (scribe: Scribe) => boolean;
  /** How having it is said: a script is learned, a grimoire is bought. */
  words: { without: string; with: string; yes: string; no: string };
  /** The character the page is being read for, if one is picked. */
  reading?: string | null;
  /** Something to do with it from here (use it in the combination). */
  action?: { label: string; run: () => void };
  onClose: () => void;
}) {
  const everyone = standings(scribes, has);
  const without = everyone.filter((s) => !s.has);
  const withIt = everyone.filter((s) => s.has);

  return (
    <Modal title={name} onClose={onClose} maxWidthClass="max-w-xl">
      <div className="flex items-start gap-3">
        <GameIcon name={name} icon={icon ?? undefined} size={40} bare />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">{kind}</p>
          <p className="mt-1 text-sm leading-relaxed text-fg">
            {text ? <EsoText text={text} /> : <span className="text-fg-muted">The catalog has no text for this one.</span>}
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-border pt-4">
        {scribes.length === 0 ? (
          <p className="text-sm text-fg-muted">No character has been saved yet, so nothing says who has it.</p>
        ) : (
          <>
            <Group title={words.without} people={without} of={scribes.length} said={words.no} reading={reading} empty="Every character has it." />
            <Group title={words.with} people={withIt} of={scribes.length} said={words.yes} reading={reading} empty="No character has it yet." className="mt-4" />
          </>
        )}
      </div>

      {action ? (
        <div className="mt-5 flex justify-end border-t border-border pt-4">
          <button
            type="button"
            onClick={() => {
              action.run();
              onClose();
            }}
            className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-sm font-medium text-fg hover:border-accent"
          >
            {action.label}
          </button>
        </div>
      ) : null}
    </Modal>
  );
}

function Group({
  title,
  people,
  of,
  said,
  reading,
  empty,
  className = "",
}: {
  title: string;
  people: ScribeStanding[];
  of: number;
  said: string;
  reading?: string | null;
  empty: string;
  className?: string;
}) {
  return (
    <section className={className}>
      <h3 className="flex items-baseline justify-between gap-3 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {title}
        <span className="font-normal normal-case tracking-normal text-fg-muted">
          <span className="tabular-nums text-fg">{people.length}</span> of <span className="tabular-nums">{of}</span>
        </span>
      </h3>
      {people.length === 0 ? (
        <p className="mt-2 text-sm text-fg-muted">{empty}</p>
      ) : (
        <ul className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {people.map(({ scribe, has }) => (
            <li key={scribe.id} className="flex items-center justify-between gap-3 border-b border-border/40 py-1.5 text-sm">
              <span className="min-w-0">
                <span className={reading === scribe.id ? "font-semibold" : undefined} style={{ color: classColor(scribe.className) }}>
                  {scribe.name}
                </span>
                <span className="ml-2 text-xs text-fg-subtle">{scribe.className}</span>
              </span>
              <CheckBox state={has ? "done" : "open"} title={`${scribe.name}: ${said}`} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
