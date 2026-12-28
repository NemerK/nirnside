"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { HaveMark } from "@/components/have";
import { EsoText } from "@/components/eso-text";
import { GameIcon } from "@/components/game-icon";
import { ScribingWindow } from "@/components/scribing-window";
import { SortHeader, useSort } from "@/components/sort-header";
import { PageScroll, StickyMenu } from "@/components/ui";
import { plannerGrimoireIcon, plannerScriptIcon } from "@/lib/icons/planner-icons";
import { classColor } from "@/lib/classes";
import { nameList, scribeIndex, type Scribe, type ScribeIndex } from "@/lib/game/scribing";
import { haveState } from "@/lib/ui/have";
import { sortRows } from "@/lib/ui/column-sort";

export interface ScriptLite {
  id: string;
  name: string;
  effect: string;
  slot?: "focus" | "signature" | "affix";
  icon?: string | null;
}
type Slot = "focus" | "signature" | "affix";
const SLOT_WORDS: Record<Slot, string> = { focus: "Focus script", signature: "Signature script", affix: "Affix script" };

export interface GrimoireLite {
  id: string;
  name: string;
  skillLine: string;
  description: string;
  icon?: string | null;
  focus: ScriptLite[];
  signature: ScriptLite[];
  affix: ScriptLite[];
}

/**
 * The Library's scribing page. Scribing is each character's own
 * (game/scribing.ts), so every mark here is about named characters: with
 * nobody picked a script says how many of them know it, and a combination
 * how many could scribe it; with a character picked, the page is theirs.
 *
 * Clicking a script or the grimoire opens its window (ScribingWindow): what
 * it does and every character against it, those without it first. A script
 * is put into the combination from that window.
 */
export function ScribingMatrix({
  grimoires,
  scribes,
  book = [],
  initialWho = "",
}: {
  grimoires: GrimoireLite[];
  /** Every saved character's scripts and grimoires. Empty when no character has been saved yet. */
  scribes: Scribe[];
  /** Every script in the catalog. Used when a grimoire has no recorded compatibility. */
  book?: ScriptLite[];
  /** The character the address asked for, if any. */
  initialWho?: string;
}) {
  const saved = scribes.length > 0;
  const [who, setWho] = useState(initialWho);
  const index = useMemo(() => scribeIndex(scribes, who || null), [scribes, who]);
  // The window on a script or grimoire is about everyone, whoever the page is read for.
  const everyone = useMemo(() => scribeIndex(scribes), [scribes]);
  const [open, setOpen] = useState<{ kind: "grimoire" } | { kind: "script"; slot: Slot; script: ScriptLite } | null>(null);
  const one = who ? (index.scribes[0] ?? null) : null;
  const pick = (id: string) => {
    setWho(id);
    // Kept in the address, so a link or a reload opens the same character's page.
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("who", id);
    else url.searchParams.delete("who");
    window.history.replaceState(null, "", url);
  };
  const [grimId, setGrimId] = useState(grimoires[0]?.id ?? "");
  const grim = grimoires.find((g) => g.id === grimId) ?? grimoires[0];

  const [focus, setFocus] = useState<string>("");
  const [sig, setSig] = useState<string>("");
  const [affix, setAffix] = useState<string>("");
  const [knownOnly, setKnownOnly] = useState(false);

  const chosen: Record<Slot, string> = { focus, signature: sig, affix };
  const choose: Record<Slot, (id: string) => void> = { focus: setFocus, signature: setSig, affix: setAffix };

  const linked = !!grim && (grim.focus.length > 0 || grim.signature.length > 0 || grim.affix.length > 0);
  const ofSlot = (slot: "focus" | "signature" | "affix", linkedList: ScriptLite[]) =>
    linked ? linkedList : book.filter((s) => s.slot === slot);
  const focusList = grim ? ofSlot("focus", grim.focus) : [];
  const sigList = grim ? ofSlot("signature", grim.signature) : [];
  const affixList = grim ? ofSlot("affix", grim.affix) : [];

  const combos = useMemo(() => {
    if (!grim || !linked) return [];
    // Who can scribe each one: a character with this grimoire and all three scripts.
    const owners = index.whoOwns(grim.name);
    const out: { focus: ScriptLite; sig: ScriptLite; affix: ScriptLite; able: Scribe[] }[] = [];
    for (const f of grim.focus) {
      const withF = owners.filter((c) => index.knows(c, f.name));
      for (const s of grim.signature) {
        const withS = withF.filter((c) => index.knows(c, s.name));
        for (const a of grim.affix) {
          const able = withS.filter((c) => index.knows(c, a.name));
          if (knownOnly && able.length === 0) continue;
          out.push({ focus: f, sig: s, affix: a, able });
        }
      }
    }
    return out;
  }, [grim, index, knownOnly, linked]);

  type ComboColumn = "focus" | "signature" | "affix" | "you";
  const { sort, onSort } = useSort<ComboColumn>();
  const sortedCombos = useMemo(
    () =>
      sortRows(combos, sort, (combo, key) => {
        if (key === "focus") return combo.focus.name;
        if (key === "signature") return combo.sig.name;
        if (key === "affix") return combo.affix.name;
        return combo.able.length;
      }),
    [combos, sort],
  );

  const totalCombos = linked && grim ? grim.focus.length * grim.signature.length * grim.affix.length : 0;

  if (!grim) return <p className="text-sm text-fg-muted">No grimoires in the catalog yet.</p>;

  const selF = focusList.find((x) => x.id === focus);
  const selS = sigList.find((x) => x.id === sig);
  const selA = affixList.find((x) => x.id === affix);
  const picked = [selF, selS, selA].filter((x): x is ScriptLite => !!x);
  const owners = index.whoOwns(grim.name);
  const ableWithPicked = picked.length > 0 ? index.whoCanScribe(grim.name, picked.map((p) => p.name)) : [];
  const whose = one ? one.name : "someone";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StickyMenu className="flex flex-wrap items-center gap-2">
        <select
          value={grimId}
          onChange={(e) => {
            setGrimId(e.target.value);
            setFocus("");
            setSig("");
            setAffix("");
          }}
          className="rounded-lg border border-border bg-surface py-2 pl-2.5 pr-7 text-sm text-fg focus:border-accent focus:outline-none"
        >
          {grimoires.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} · {g.skillLine}
            </option>
          ))}
        </select>
        <span className="text-sm text-fg-muted">
          {linked ? `${totalCombos.toLocaleString("en-US")} possible combinations` : "Script book · combinations not scanned"}
        </span>
        {saved ? (
          <label className="ml-auto flex items-center gap-2 text-sm text-fg-muted">
            <span>Read for</span>
            <select
              value={who}
              onChange={(e) => pick(e.target.value)}
              aria-label="Whose scribing to show"
              className="rounded-lg border border-border bg-surface py-2 pl-2.5 pr-7 text-sm text-fg focus:border-accent focus:outline-none"
            >
              <option value="">Every character ({scribes.length})</option>
              {scribes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {saved && linked ? (
          <button
            onClick={() => setKnownOnly((v) => !v)}
            aria-pressed={knownOnly}
            title={`Only the combinations ${whose} can scribe: the grimoire and all three scripts on one character`}
            className={`rounded-lg border px-2.5 py-2 text-sm transition-colors ${
              knownOnly ? "border-accent/50 bg-accent-soft text-accent" : "border-border text-fg-muted hover:text-fg"
            }`}
          >
            {one ? "Can scribe" : "Someone can scribe"}
          </button>
        ) : null}
      </StickyMenu>

      <PageScroll>
      <div className="mb-5 rounded-xl border border-border bg-surface/70 p-4">
        <div className="flex items-center gap-2 text-fg">
          <button
            type="button"
            onClick={() => setOpen({ kind: "grimoire" })}
            title="What it does, and who has bought it"
            className="-m-1 flex items-center gap-2 rounded-lg p-1 text-left hover:bg-surface-2"
          >
            <GameIcon name={grim.name} icon={grim.icon ?? plannerGrimoireIcon(grim.name)} size={28} bare />
            <span className="font-medium">{grim.name}</span>
            <span className="text-sm text-fg-muted">· {grim.skillLine}</span>
          </button>
          {saved ? (
            <span className="ml-auto inline-flex items-center gap-1.5 text-sm text-fg-muted" title={one ? undefined : owners.length > 0 ? `Bought by ${nameList(owners)}` : "No character has bought this grimoire"}>
              <HaveMark state={one ? (owners.length > 0 ? "all" : "none") : haveState(owners.length, scribes.length)} have={owners.length} total={scribes.length} size={16} title={one ? (owners.length > 0 ? `${one.name} has this grimoire` : `${one.name} has not bought this grimoire`) : `Bought on ${owners.length} of ${scribes.length} characters`} />
              {one ? (owners.length > 0 ? "Has this grimoire" : "Not bought yet") : `On ${owners.length} of ${scribes.length} characters`}
            </span>
          ) : null}
        </div>
        {grim.description ? (
          <p className="mt-1 text-sm text-fg-muted">
            <EsoText text={grim.description} />
          </p>
        ) : null}
        {!linked && (
          <p className="mt-2 text-xs text-fg-subtle">
            These are the live scripts. This grimoire does not yet list which of them it accepts.
          </p>
        )}
      </div>

      {/* Builder */}
      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        <ScriptPicker title="Focus Script" scripts={focusList} value={focus} onOpen={(script) => setOpen({ kind: "script", slot: "focus", script })} index={index} one={one} />
        <ScriptPicker title="Signature Script" scripts={sigList} value={sig} onOpen={(script) => setOpen({ kind: "script", slot: "signature", script })} index={index} one={one} />
        <ScriptPicker title="Affix Script" scripts={affixList} value={affix} onOpen={(script) => setOpen({ kind: "script", slot: "affix", script })} index={index} one={one} />
      </div>

      {open?.kind === "grimoire" ? (
        <ScribingWindow
          name={grim.name}
          kind={`Grimoire · ${grim.skillLine}`}
          icon={grim.icon ?? plannerGrimoireIcon(grim.name)}
          text={grim.description}
          scribes={scribes}
          has={(c) => everyone.owns(c, grim.name)}
          words={{ without: "Not bought yet", with: "Bought", yes: "has bought it", no: "has not bought it" }}
          reading={who || null}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open?.kind === "script" ? (
        <ScribingWindow
          name={open.script.name}
          kind={SLOT_WORDS[open.slot]}
          icon={open.script.icon ?? plannerScriptIcon(open.script.name)}
          text={open.script.effect}
          scribes={scribes}
          has={(c) => everyone.knows(c, open.script.name)}
          words={{ without: "Not learned yet", with: "Learned", yes: "knows it", no: "has not learned it" }}
          reading={who || null}
          action={{
            label: chosen[open.slot] === open.script.id ? "Take out of the combination" : "Use in the combination",
            run: () => choose[open.slot](chosen[open.slot] === open.script.id ? "" : open.script.id),
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}

      {(selF || selS || selA) && (
        <div className="mb-6 rounded-xl border border-accent/40 bg-accent-soft p-4">
          <div className="text-sm font-medium text-fg">
            {grim.name}
            {selF ? ` · ${selF.name}` : ""}
            {selS ? ` · ${selS.name}` : ""}
            {selA ? ` · ${selA.name}` : ""}
          </div>
          <ul className="mt-2 space-y-1 text-sm text-fg-muted">
            {selF ? (
              <li>
                Focus — <EsoText text={selF.effect} />
              </li>
            ) : null}
            {selS ? (
              <li>
                Signature — <EsoText text={selS.effect} />
              </li>
            ) : null}
            {selA ? (
              <li>
                Affix — <EsoText text={selA.effect} />
              </li>
            ) : null}
          </ul>
          {saved ? (
            <p className="mt-3 text-sm text-fg-muted">
              {ableWithPicked.length === 0 ? (
                one ? (
                  `${one.name} cannot scribe this yet: ${[owners.length === 0 ? "the grimoire" : null, ...picked.filter((p) => !index.knows(one, p.name)).map((p) => p.name)].filter(Boolean).join(", ")} still to get.`
                ) : (
                  "No one character has the grimoire and all of these scripts."
                )
              ) : one ? (
                `${one.name} has the grimoire and ${picked.length === 1 ? "this script" : "these scripts"}.`
              ) : (
                <>
                  Has the grimoire and {picked.length === 1 ? "this script" : "these scripts"}:{" "}
                  {ableWithPicked.map((c, i) => (
                    <span key={c.id}>
                      {i > 0 ? ", " : ""}
                      <button type="button" onClick={() => pick(c.id)} className="hover:underline" style={{ color: classColor(c.className) }}>
                        {c.name}
                      </button>
                    </span>
                  ))}
                  .
                </>
              )}
            </p>
          ) : null}
        </div>
      )}

      {/* Full matrix — only when this grimoire has a recorded compatibility list. */}
      {linked && <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        All combinations ({combos.length})
      </h3>}
      {linked && <div className="max-h-[520px] overflow-y-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-bg-elev">
            <tr className="text-left text-xs font-medium">
              <th className="px-3 py-2">
                <SortHeader label="Focus" column="focus" sort={sort} onSort={onSort} />
              </th>
              <th className="px-3 py-2">
                <SortHeader label="Signature" column="signature" sort={sort} onSort={onSort} />
              </th>
              <th className="px-3 py-2">
                <SortHeader label="Affix" column="affix" sort={sort} onSort={onSort} />
              </th>
              <th className="px-3 py-2">
                <SortHeader label={one ? "Can scribe" : "Who can"} column="you" sort={sort} onSort={onSort} align="right" />
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedCombos.map((c, i) => (
              <tr key={i} className="border-t border-border/50 hover:bg-surface-2/40">
                <td className="px-3 py-1.5 text-fg">{c.focus.name}</td>
                <td className="px-3 py-1.5 text-fg-muted">{c.sig.name}</td>
                <td className="px-3 py-1.5 text-fg-muted">{c.affix.name}</td>
                <td className="px-3 py-1.5 text-right">
                  {!saved ? (
                    <span className="text-fg-subtle" title="No character saved yet">
                      ?
                    </span>
                  ) : c.able.length === 0 ? (
                    <span className="text-fg-subtle" title={one ? `${one.name} cannot scribe this yet` : "No one character has the grimoire and all three scripts"}>
                      —
                    </span>
                  ) : one ? (
                    <Check className="ml-auto h-4 w-4 text-ok" aria-label={`${one.name} can scribe this`} />
                  ) : (
                    <span className="inline-flex items-center justify-end gap-1 tabular-nums text-fg" title={`Can scribe it: ${nameList(c.able)}`}>
                      <Check className="h-3.5 w-3.5 text-ok" aria-hidden />
                      {c.able.length}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
      </PageScroll>
    </div>
  );
}

function ScriptPicker({
  title,
  scripts,
  value,
  onOpen,
  index,
  one,
}: {
  title: string;
  scripts: ScriptLite[];
  /** The script of this kind in the combination, if one is. */
  value: string;
  /** Open a script's window. */
  onOpen: (script: ScriptLite) => void;
  index: ScribeIndex;
  /** The character picked, or null when the page is read for everyone. */
  one: Scribe | null;
}) {
  const total = index.scribes.length;
  const saved = total > 0;
  const have = scripts.filter((s) => index.whoKnows(s.name).length > 0).length;
  return (
    <div className="rounded-xl border border-border bg-surface/70 p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {title}
        {saved && scripts.length > 0 ? (
          <span className="font-normal normal-case tracking-normal text-fg-muted">
            <span className="tabular-nums text-fg">{have}</span> of <span className="tabular-nums">{scripts.length}</span> {one ? "known" : "known by someone"}
          </span>
        ) : null}
      </div>
      <div className="space-y-1">
        {scripts.map((s) => {
          const knowers = index.whoKnows(s.name);
          const none = saved && knowers.length === 0;
          const say = !saved
            ? "No character saved yet"
            : one
              ? knowers.length > 0
                ? `${one.name} knows it`
                : `${one.name} has not learned it`
              : knowers.length === 0
                ? "No character knows it"
                : knowers.length === total
                  ? "Every character knows it"
                  : `Known by ${nameList(knowers)}`;
          return (
            <button
              key={s.id}
              aria-pressed={value === s.id}
              onClick={() => onOpen(s)}
              title={`${say}. Click for what it does and who has it.`}
              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors ${
                value === s.id ? "border-accent bg-accent-soft text-accent" : `border-border hover:bg-surface-2 ${none ? "text-fg-muted" : "text-fg"}`
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <GameIcon name={s.name} icon={s.icon ?? plannerScriptIcon(s.name)} size={22} bare />
                <span className="leading-snug">{s.name}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {saved && !one ? (
                  <span className="text-[12px] tabular-nums text-fg-muted">
                    {knowers.length}/{total}
                  </span>
                ) : null}
                <HaveMark state={!saved ? "unknown" : one ? (knowers.length > 0 ? "all" : "none") : haveState(knowers.length, total)} have={knowers.length} total={total} size={16} title={say} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
