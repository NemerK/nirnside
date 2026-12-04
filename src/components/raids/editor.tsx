"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { pageKey, raidState, RAID_LIMITS, RAID_TITLE_HINTS, readSeat, type CharacterOption, type PageOption, type Raid, type RaidPlan, type RaidSeat } from "@/lib/game/raids";
import { timeAgo } from "@/lib/format";
import { PieceList, ReadyMark, seatLine, seatState } from "./ready";
import { PANEL, PROBLEM_WORDS, whenWords } from "./words";

const FIELD = "w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-[14px] text-fg placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none";
const LABEL = "mb-1 block text-[12px] text-fg-subtle";
const PRIMARY = "inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-fg transition-colors hover:brightness-110 disabled:opacity-50";
const QUIET = "inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg disabled:opacity-50";
const CHIP = "rounded-md border px-2 py-1 text-[12px] leading-none transition-colors";

const BY_NAME =
  "This character's save is from before Nirnside Snapshot 0.9.59, so each piece is looked for by its name and trait among what the character carried. Log the character out once and Nirnside finds each piece by the game's own id, as Wizard's Wardrobe does.";

type Saving = "idle" | "saving" | "saved" | "error";

function planOf(raid: Raid | RaidPlan): RaidPlan {
  return { title: raid.title, day: raid.day, time: raid.time, repeat: raid.repeat, note: raid.note, seats: raid.seats };
}

/** One character going: who, which Wizard's Wardrobe page, which of its setups, and whether that gear is on them. */
function Seat({ seat, characters, taken, onChange, onRemove }: { seat: RaidSeat; characters: CharacterOption[]; taken: Set<string>; onChange: (next: RaidSeat) => void; onRemove: () => void }) {
  const ids = useId();
  const reading = useMemo(() => readSeat(seat, characters), [seat, characters]);
  const character = reading.character;
  const pages = useMemo(() => character?.pages ?? [], [character]);
  const page = reading.page;
  const zones = useMemo(() => {
    const by = new Map<string, { name: string; pages: PageOption[] }>();
    for (const p of pages) by.set(p.zone, { name: p.zoneName, pages: [...(by.get(p.zone)?.pages ?? []), p] });
    return [...by.values()];
  }, [pages]);

  const pickCharacter = (id: string) => onChange({ characterId: id, zone: null, pageId: null, pageName: "", setups: null });
  const pickPage = (key: string) => {
    const next = pages.find((p) => pageKey(p) === key);
    onChange(next ? { ...seat, zone: next.zone, pageId: next.pageId, pageName: next.pageName, setups: null } : { ...seat, zone: null, pageId: null, pageName: "", setups: null });
  };
  const picked = new Set(reading.setups.map((s) => s.index));
  const toggle = (index: number) => {
    if (!page) return;
    const all = page.setups.map((s) => s.index);
    const now = seat.setups == null ? new Set<number>([index]) : new Set(picked.has(index) ? [...picked].filter((i) => i !== index) : [...picked, index]);
    const whole = now.size === 0 || all.every((i) => now.has(i));
    onChange({ ...seat, setups: whole ? null : page.setups.filter((s) => now.has(s.index)).map((s) => ({ index: s.index, name: s.name })) });
  };
  const state = seatState(reading);
  const r = reading.readiness;

  return (
    <li className={`${PANEL} p-4`}>
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap gap-3">
        <div className="min-w-[14rem] flex-1">
          <label htmlFor={`${ids}c`} className={LABEL}>
            Character
          </label>
          <select id={`${ids}c`} value={character ? seat.characterId : ""} onChange={(e) => pickCharacter(e.target.value)} className={FIELD}>
            {character ? null : <option value="">No longer on the account</option>}
            {characters.map((c) => (
              <option key={c.id} value={c.id} disabled={taken.has(c.id) && c.id !== seat.characterId}>
                {c.name}
                {c.pages.length === 0 ? " (no setups saved)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[14rem] flex-1">
          <label htmlFor={`${ids}p`} className={LABEL}>
            Wizard&rsquo;s Wardrobe page
          </label>
          <select id={`${ids}p`} value={page ? pageKey(page) : ""} onChange={(e) => pickPage(e.target.value)} disabled={pages.length === 0} className={`${FIELD} disabled:opacity-60`}>
            <option value="">{pages.length === 0 ? "None in this character's save" : reading.problem === "page-gone" ? `${seat.pageName || "The linked page"} (no longer there)` : "Pick a page"}</option>
            {zones.map((z) => (
              <optgroup key={z.name} label={z.name}>
                {z.pages.map((p) => (
                  <option key={pageKey(p)} value={pageKey(p)}>
                    {p.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        </div>
        <button type="button" onClick={onRemove} className="mt-[22px] inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-md border border-border text-fg-subtle hover:border-border-strong hover:text-fg" aria-label={`Take ${character?.name ?? "this character"} off the raid`} title="Take off the raid">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {page && page.setups.length > 1 ? (
        <div className="mt-3">
          <div className={LABEL}>Setups to bring</div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => onChange({ ...seat, setups: null })} aria-pressed={seat.setups == null} className={`${CHIP} ${seat.setups == null ? "border-accent/60 bg-accent-soft text-accent" : "border-border text-fg-muted hover:text-fg"}`}>
              All {page.setups.length}
            </button>
            {page.setups.map((s) => {
              const on = seat.setups != null && picked.has(s.index);
              return (
                <button key={s.index} type="button" onClick={() => toggle(s.index)} aria-pressed={on} className={`${CHIP} ${on ? "border-accent/60 bg-accent-soft text-accent" : "border-border text-fg-muted hover:text-fg"}`}>
                  {s.name || `Setup ${s.index + 1}`}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="mt-4 border-t border-border/50 pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="min-w-0 text-[13px] text-fg-muted">{reading.problem ? PROBLEM_WORDS[reading.problem] : seatLine(reading)}</p>
          <ReadyMark state={state} className="text-[14px] font-medium" />
        </div>
        {reading.problem ? null : (
          <>
            <p className="mt-1 text-[12px] leading-relaxed text-fg-subtle">
              As of {character?.name}&rsquo;s last save{character?.lastSeen ? `, ${timeAgo(character.lastSeen)}` : ""}
              {r.by === "name" ? <span title={BY_NAME}>, matched by name</span> : null}.
            </p>
            <div className="mt-2">
              <PieceList readiness={r} />
            </div>
          </>
        )}
      </div>
    </li>
  );
}

/**
 * A raid's own page: when it is, who goes and what they bring. A raid
 * already on the calendar saves as it is changed; a new one is added with
 * its button.
 */
export function RaidEditor({ raid, draft, characters }: { raid: Raid | null; draft: RaidPlan; characters: CharacterOption[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const calendar = pathname.replace(/\/[^/]+\/?$/, "");
  const [plan, setPlan] = useState<RaidPlan>(() => planOf(raid ?? draft));
  const [saving, setSaving] = useState<Saving>("idle");
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const ids = useId();
  const dirty = useRef(false);

  const change = useCallback((patch: Partial<RaidPlan>) => {
    dirty.current = true;
    setPlan((p) => ({ ...p, ...patch }));
  }, []);

  // A raid on the calendar saves itself a moment after the last change.
  useEffect(() => {
    if (!raid || !dirty.current) return;
    const timer = setTimeout(async () => {
      dirty.current = false;
      const sent = plan;
      if (!sent.title.trim() || !sent.day || !sent.time) {
        setSaving("error");
        setError(!sent.title.trim() ? "Give the raid a name to save it." : "Pick the raid's day and time to save it.");
        return;
      }
      setSaving("saving");
      try {
        const res = await fetch(`/api/raids/${encodeURIComponent(raid.id)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(sent) });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(body.error ?? "Could not save the raid.");
        setError(null);
        setSaving("saved");
      } catch (err) {
        setSaving("error");
        setError(err instanceof Error ? err.message : "Could not save the raid.");
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [plan, raid]);

  const add = async () => {
    setSaving("saving");
    try {
      const res = await fetch("/api/raids", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(plan) });
      const body = (await res.json().catch(() => ({}))) as { error?: string; raid?: Raid };
      if (!res.ok || !body.raid) throw new Error(body.error ?? "Could not save the raid.");
      router.push(`${calendar}/${encodeURIComponent(body.raid.id)}`);
    } catch (err) {
      setSaving("error");
      setError(err instanceof Error ? err.message : "Could not save the raid.");
    }
  };

  const remove = async () => {
    if (!raid) return;
    try {
      const res = await fetch(`/api/raids/${encodeURIComponent(raid.id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not remove the raid.");
      router.push(calendar || "/raids");
    } catch (err) {
      setSaving("error");
      setError(err instanceof Error ? err.message : "Could not remove the raid.");
    }
  };

  const seats = useMemo(() => plan.seats.map((s) => readSeat(s, characters)), [plan.seats, characters]);
  const state = raidState(seats);
  const taken = new Set(plan.seats.map((s) => s.characterId));
  const free = characters.filter((c) => !taken.has(c.id));
  // The character added next: one with setups to link, if any is left.
  const nextUp = free.find((c) => c.pages.length > 0) ?? free[0];
  const setSeat = (i: number, next: RaidSeat) => change({ seats: plan.seats.map((s, at) => (at === i ? next : s)) });
  const valid = plan.title.trim() !== "" && plan.day !== "" && plan.time !== "";

  return (
    <PageFrame>
      <PageHeader
        title={plan.title.trim() || (raid ? "Raid" : "New raid")}
        subtitle={plan.day && plan.time ? whenWords(plan) : "Pick a day and a time."}
        action={
          <span className="flex items-center gap-4 text-[13px]">
            {raid ? (
              <span aria-live="polite" className={saving === "error" ? "text-danger" : "text-fg-subtle"}>
                {saving === "saving" ? "Saving…" : saving === "saved" ? "Saved" : saving === "error" ? error : ""}
              </span>
            ) : null}
            {plan.seats.length > 0 ? <ReadyMark state={state} className="text-[14px] font-medium" /> : null}
            <Link href="/raids" className="text-fg-muted hover:text-fg">
              Calendar
            </Link>
          </span>
        }
      />
      <PageScroll>
        <div className="flex flex-col gap-5 pb-8 lg:flex-row lg:items-start">
          <section aria-label="The raid" className={`${PANEL} shrink-0 p-4 lg:sticky lg:top-0 lg:w-[19rem]`}>
            <div className="flex flex-col gap-3.5">
              <div>
                <label htmlFor={`${ids}t`} className={LABEL}>
                  Name
                </label>
                <input id={`${ids}t`} type="text" value={plan.title} maxLength={RAID_LIMITS.title} onChange={(e) => change({ title: e.target.value })} list={`${ids}hints`} placeholder="Cloudrest, vSE prog, guild night" className={FIELD} autoFocus={!raid} />
                <datalist id={`${ids}hints`}>
                  {RAID_TITLE_HINTS.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <label htmlFor={`${ids}d`} className={LABEL}>
                    Day
                  </label>
                  <input id={`${ids}d`} type="date" value={plan.day} onChange={(e) => change({ day: e.target.value })} className={FIELD} />
                </div>
                <div>
                  <label htmlFor={`${ids}h`} className={LABEL}>
                    Time
                  </label>
                  <input id={`${ids}h`} type="time" value={plan.time} onChange={(e) => change({ time: e.target.value })} className={FIELD} />
                </div>
              </div>
              <div>
                <div className={LABEL}>Repeats</div>
                <div className="flex gap-1.5" role="group" aria-label="Repeats">
                  {(
                    [
                      ["none", "Just this once"],
                      ["weekly", "Every week"],
                    ] as const
                  ).map(([value, label]) => (
                    <button key={value} type="button" onClick={() => change({ repeat: value })} aria-pressed={plan.repeat === value} className={`${CHIP} px-2.5 py-1.5 text-[13px] ${plan.repeat === value ? "border-accent/60 bg-accent-soft text-accent" : "border-border text-fg-muted hover:text-fg"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor={`${ids}n`} className={LABEL}>
                  Note
                </label>
                <textarea id={`${ids}n`} value={plan.note} maxLength={RAID_LIMITS.note} onChange={(e) => change({ note: e.target.value })} rows={3} placeholder="Role, what to bring, who leads" className={`${FIELD} resize-y leading-relaxed`} />
              </div>
              {raid ? (
                <div className="border-t border-border/50 pt-3">
                  {removing ? (
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-fg-muted">
                      <span>Take it off the calendar for good?</span>
                      <button type="button" onClick={remove} className={`${QUIET} border-danger/50 text-danger hover:border-danger hover:text-danger`}>
                        Remove
                      </button>
                      <button type="button" onClick={() => setRemoving(false)} className={QUIET}>
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setRemoving(true)} className={QUIET}>
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove this raid
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 border-t border-border/50 pt-3">
                  <button type="button" onClick={add} disabled={!valid || saving === "saving"} className={PRIMARY}>
                    <Plus className="h-4 w-4" aria-hidden /> Add to the calendar
                  </button>
                  {saving === "error" && error ? (
                    <span role="alert" className="text-[13px] text-danger">
                      {error}
                    </span>
                  ) : !valid ? (
                    <span className="text-[13px] text-fg-subtle">Needs a name, a day and a time.</span>
                  ) : null}
                </div>
              )}
            </div>
          </section>

          <section aria-label="Who is going" className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[15px] font-medium text-fg">Who is going</h2>
              <button type="button" disabled={!nextUp || plan.seats.length >= RAID_LIMITS.seats} onClick={() => nextUp && change({ seats: [...plan.seats, { characterId: nextUp.id, zone: null, pageId: null, pageName: "", setups: null }] })} className={QUIET}>
                <Plus className="h-4 w-4" aria-hidden /> Add a character
              </button>
            </div>
            {seats.some((s) => !s.problem && s.readiness.by === "name") ? <p className="mb-3 max-w-[76ch] text-[13px] leading-relaxed text-fg-subtle">{BY_NAME.replace("This character's save is", "Where it says matched by name, the character's save is")}</p> : null}
            {plan.seats.length === 0 ? (
              <p className={`${PANEL} max-w-[70ch] p-4 text-[14px] leading-relaxed text-fg-muted`}>
                No one yet. Add the character you are taking, then link the Wizard&rsquo;s Wardrobe page it brings. Nirnside checks that page&rsquo;s gear against what the character had on it at its last save.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {plan.seats.map((s, i) => (
                  <Seat key={`${s.characterId}:${i}`} seat={s} characters={characters} taken={taken} onChange={(next) => setSeat(i, next)} onRemove={() => change({ seats: plan.seats.filter((_, at) => at !== i) })} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </PageScroll>
    </PageFrame>
  );
}
