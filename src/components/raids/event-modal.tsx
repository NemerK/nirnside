"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Bell, Pencil, Trash2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { ACTIVITY_KIND_LABEL, dayDistance, NOTIFY_CHOICES, notifyLabel, notifyWords, pageKey, RAID_LIMITS, raidKind, readSeat, type CharacterOption, type Day, type PageOption, type Raid, type RaidPlan, type RaidSeat, type SeatReading } from "@/lib/game/raids";
import type { RaidReading } from "@/lib/party/raids";
import { ActivitySearch } from "./activity-search";
import { askToNotify, notifyPermission, showTestNotification, type NotifyPermission } from "./notifier";
import { PieceList, ReadyMark, seatLine, seatState } from "./ready";
import { dayWords, whenWords } from "./words";
import { Ago } from "@/components/live-time";

const FIELD = "w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-[14px] text-fg placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none disabled:opacity-60";
const LABEL = "mb-1 block text-[12px] text-fg-subtle";
const PRIMARY = "inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-fg transition-colors hover:brightness-110 disabled:opacity-50";
const QUIET = "inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg disabled:opacity-50";
const CHIP = "rounded-md border px-2.5 py-1.5 text-[13px] leading-none transition-colors";

const BY_NAME = "This character's save is from before Nirnside Snapshot 0.9.59, so each piece is looked for by its name and trait among what the character carried. Log the character out once and Nirnside finds each piece by the game's own id, as Wizard's Wardrobe does.";

/** Why nothing will be shown in this browser, in words; null when it may notify. */
function blockedWords(perm: NotifyPermission, asked: boolean): string | null {
  if (perm === "granted") return null;
  if (perm === "unsupported") return "This browser cannot show notifications.";
  if (perm === "denied") return "Notifications from Nirnside are blocked in this browser. Allow them for this address in the browser's site settings, then try again.";
  return asked ? "The browser's question was closed without an answer, so nothing was turned on. Try again to be asked once more." : "This browser has not been allowed to show Nirnside's notifications yet.";
}

/**
 * "Notify me" on a run (owner, December 2026): ticking it is the only
 * thing that makes Nirnside ask the browser for permission. Once allowed,
 * the player picks the moments; unticking it turns them all off.
 */
function NotifyField({ id, title, notify, onChange }: { id: string; title: string; notify: number[]; onChange: (notify: number[]) => void }) {
  const [perm, setPerm] = useState<NotifyPermission>(() => notifyPermission());
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(false);
  const [tested, setTested] = useState<boolean | null>(null);
  // A browser may keep its question somewhere easy to miss; after a while, say where else to look.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = window.setTimeout(() => setSlow(true), 8_000);
    return () => window.clearTimeout(timer);
  }, [asking]);
  const on = notify.length > 0;

  /** The browser's own question, then the answer. */
  const ask = async (): Promise<NotifyPermission> => {
    if (perm === "granted" || perm === "unsupported") return perm;
    setSlow(false);
    setAsking(true);
    const answer = await askToNotify();
    setAsking(false);
    setAsked(true);
    setPerm(answer);
    return answer;
  };
  const toggle = async (next: boolean) => {
    setTested(null);
    if (!next) return onChange([]);
    if ((await ask()) === "granted") onChange([15]);
  };
  const pick = (minutes: number) => onChange(notify.includes(minutes) ? notify.filter((m) => m !== minutes) : [...notify, minutes]);
  const blocked = blockedWords(perm, asked);

  return (
    <div>
      <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-2 text-[14px] text-fg">
        <input id={id} type="checkbox" checked={on} disabled={asking} onChange={(e) => void toggle(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
        <Bell className="h-3.5 w-3.5 text-fg-muted" aria-hidden />
        Notify me
      </label>
      {asking ? (
        <p role="status" className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">
          Your browser is asking whether Nirnside may show notifications. Choose Allow.
          {slow ? " If you see no question, look for a bell or a padlock at the top of the window, or allow notifications for this address in the browser's site settings." : ""}
        </p>
      ) : null}
      {!asking && !on && asked && blocked ? (
        <p role="status" className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">
          {blocked}
        </p>
      ) : null}
      {on ? (
        <div className="mt-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="When to notify">
            {NOTIFY_CHOICES.map((minutes) => {
              const picked = notify.includes(minutes);
              return (
                <button key={minutes} type="button" onClick={() => pick(minutes)} aria-pressed={picked} className={`${CHIP} ${picked ? "border-accent/60 bg-accent-soft text-accent" : "border-border text-fg-muted hover:text-fg"}`}>
                  {notifyLabel(minutes)}
                </button>
              );
            })}
          </div>
          {blocked ? (
            <p role="status" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] leading-relaxed text-fg-muted">
              <span>{blocked}</span>
              {perm === "default" ? (
                <button type="button" disabled={asking} onClick={() => void ask()} className={QUIET}>
                  Allow notifications
                </button>
              ) : null}
            </p>
          ) : (
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] leading-relaxed text-fg-subtle">
              <span>Shown on this computer while a Nirnside window is open; minimized or behind the game is fine.</span>
              <button type="button" onClick={() => setTested(showTestNotification(title.trim()))} className="text-accent hover:underline">
                Send a test
              </button>
              {tested === true ? <span>Sent. If nothing appeared, check that Windows notifications are on for your browser.</span> : null}
              {tested === false ? <span className="text-danger">The browser would not show it.</span> : null}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** What a run notifies about, and whether this browser may: a line in the run's window. */
function NotifyLine({ notify }: { notify: number[] }) {
  const [perm, setPerm] = useState<NotifyPermission>(() => notifyPermission());
  if (notify.length === 0) return null;
  const blocked = blockedWords(perm, false);
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-fg-muted">
      <span className="inline-flex items-center gap-1.5">
        <Bell className="h-3.5 w-3.5" aria-hidden />
        Notifies you {notifyWords(notify)}.
      </span>
      {blocked ? <span className="text-fg-subtle">{blocked}</span> : null}
      {perm === "default" ? (
        <button type="button" onClick={() => void askToNotify().then(setPerm)} className={QUIET}>
          Allow notifications
        </button>
      ) : null}
    </p>
  );
}

/** One character on a run: its page, ready or not, and where each missing piece is. */
export function SeatCheck({ reading }: { reading: SeatReading }) {
  const state = seatState(reading);
  const character = reading.character;
  const r = reading.readiness;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0 text-[15px]">
          <span className="font-medium text-fg">{character?.name ?? "A character no longer here"}</span>
          {reading.page ? <span className="text-fg-muted"> · {reading.page.title}</span> : null}
        </div>
        <ReadyMark state={state} className="text-[14px] font-medium" />
      </div>
      <p className="mt-1 text-[13px] text-fg-muted">{seatLine(reading)}</p>
      {reading.problem ? null : (
        <>
          <p className="mt-0.5 text-[12px] leading-relaxed text-fg-subtle">
            As of {character?.name}&rsquo;s last save
            {character?.lastSeen ? (
              <>
                , <Ago at={character.lastSeen} />
              </>
            ) : null}
            {r.by === "name" ? <span title={BY_NAME}>, matched by name</span> : null}.
          </p>
          <div className="mt-2">
            <PieceList readiness={r} />
          </div>
        </>
      )}
    </div>
  );
}

/** A run on the calendar, opened: when it is, who goes, and what is missing where. */
export function RaidView({ reading, today, onEdit, onClose }: { reading: RaidReading; today: Day; onEdit: () => void; onClose: () => void }) {
  const raid = reading.raid;
  return (
    <Modal title={raid.title} onClose={onClose} maxWidthClass="max-w-xl">
      <div className="flex flex-col gap-4">
        <p className="text-[13px] text-fg-muted">
          {raidKind(raid.title) === "other" ? "" : `${ACTIVITY_KIND_LABEL[raidKind(raid.title)]} · `}
          {whenWords(raid)}
          {reading.next ? (
            <span className="text-fg-subtle">
              {" "}
              · {raid.repeat === "weekly" ? `next ${dayWords(reading.next)}, ` : ""}
              {dayDistance(reading.next, today)}
            </span>
          ) : (
            <span className="text-fg-subtle"> · over</span>
          )}
        </p>
        <NotifyLine notify={raid.notify} />
        {raid.note ? <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-fg">{raid.note}</p> : null}
        {reading.seats.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-3 py-2.5 text-[13px] leading-relaxed text-fg-muted">
            No character linked. Link a character and its Wizard&rsquo;s Wardrobe page, and the calendar checks that the page&rsquo;s gear is on the character.
          </p>
        ) : (
          reading.seats.map((s, i) => (
            <div key={i} className="border-t border-border/60 pt-4">
              <SeatCheck reading={s} />
            </div>
          ))
        )}
        <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
          <button type="button" onClick={onEdit} className={QUIET}>
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
          </button>
          <button type="button" onClick={onClose} className={PRIMARY}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}

const noSeat = (characterId: string): RaidSeat => ({ characterId, zone: null, pageId: null, pageName: "", setups: null });

/**
 * Add a run, or change one: what, when, and optionally the character
 * going and the Wizard's Wardrobe page it brings.
 */
export function RaidForm({ raid, day, characters, onSaved, onClose }: { raid: Raid | null; day: Day; characters: CharacterOption[]; onSaved: () => void; onClose: () => void }) {
  const ids = useId();
  const [plan, setPlan] = useState<RaidPlan>(() => (raid ? { title: raid.title, day: raid.day, time: raid.time, repeat: raid.repeat, note: raid.note, seats: raid.seats, notify: raid.notify } : { title: "", day, time: "20:00", repeat: "none", note: "", seats: [], notify: [] }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const change = (patch: Partial<RaidPlan>) => setPlan((p) => ({ ...p, ...patch }));

  const seat = plan.seats[0] ?? null;
  const reading = useMemo(() => (seat ? readSeat(seat, characters) : null), [seat, characters]);
  const pages = useMemo(() => reading?.character?.pages ?? [], [reading]);
  const zones = useMemo(() => {
    const by = new Map<string, { name: string; pages: PageOption[] }>();
    for (const p of pages) by.set(p.zone, { name: p.zoneName, pages: [...(by.get(p.zone)?.pages ?? []), p] });
    return [...by.values()];
  }, [pages]);
  // The form edits the one character; any others an older raid had are kept as they are.
  const setSeat = (next: RaidSeat | null) => change({ seats: next ? [next, ...plan.seats.slice(1)] : plan.seats.slice(1) });
  const pickPage = (key: string) => {
    if (!seat) return;
    const next = pages.find((p) => pageKey(p) === key);
    setSeat(next ? { ...seat, zone: next.zone, pageId: next.pageId, pageName: next.pageName, setups: null } : noSeat(seat.characterId));
  };
  const valid = plan.title.trim() !== "" && plan.day !== "" && plan.time !== "";

  const send = async (method: "POST" | "PUT" | "DELETE") => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(raid ? `/api/raids/${encodeURIComponent(raid.id)}` : "/api/raids", {
        method,
        headers: { "content-type": "application/json" },
        body: method === "DELETE" ? undefined : JSON.stringify(plan),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Could not save it.");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save it.");
      setBusy(false);
    }
  };

  return (
    <Modal title={raid ? "Change this run" : "Add to the calendar"} onClose={onClose} maxWidthClass="max-w-xl">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !busy) void send(raid ? "PUT" : "POST");
        }}
      >
        <div>
          <div className={LABEL}>What</div>
          <ActivitySearch value={plan.title} onChange={(title) => change({ title })} autoFocus={!raid} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
        <div className="flex gap-1.5" role="group" aria-label="Repeats">
          {(
            [
              ["none", "Just this once"],
              ["weekly", "Every week"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" onClick={() => change({ repeat: value })} aria-pressed={plan.repeat === value} className={`${CHIP} ${plan.repeat === value ? "border-accent/60 bg-accent-soft text-accent" : "border-border text-fg-muted hover:text-fg"}`}>
              {label}
            </button>
          ))}
        </div>

        <NotifyField id={`${ids}b`} title={plan.title} notify={plan.notify} onChange={(notify) => change({ notify })} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${ids}c`} className={LABEL}>
              Character <span className="text-fg-subtle/80">(optional)</span>
            </label>
            <select id={`${ids}c`} value={seat ? (reading?.character ? seat.characterId : "\u0000gone") : ""} onChange={(e) => setSeat(e.target.value ? noSeat(e.target.value) : null)} className={FIELD}>
              <option value="">No character</option>
              {seat && !reading?.character ? <option value={"\u0000gone"}>No longer on the account</option> : null}
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${ids}p`} className={LABEL}>
              Wizard&rsquo;s Wardrobe page <span className="text-fg-subtle/80">(optional)</span>
            </label>
            <select id={`${ids}p`} value={reading?.page ? pageKey(reading.page) : ""} onChange={(e) => pickPage(e.target.value)} disabled={!seat || pages.length === 0} className={FIELD}>
              <option value="">{!seat ? "Pick a character first" : pages.length === 0 ? "None in this character's save" : reading?.problem === "page-gone" ? `${seat.pageName || "The linked page"} (no longer there)` : "No page"}</option>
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
        {reading ? (
          <div className="-mt-1 flex items-baseline justify-between gap-4 text-[13px]">
            <span className="min-w-0 text-fg-muted">{seatLine(reading)}</span>
            <ReadyMark state={seatState(reading)} className="font-medium" />
          </div>
        ) : null}

        <div>
          <label htmlFor={`${ids}n`} className={LABEL}>
            Note <span className="text-fg-subtle/80">(optional)</span>
          </label>
          <textarea id={`${ids}n`} value={plan.note} maxLength={RAID_LIMITS.note} onChange={(e) => change({ note: e.target.value })} rows={2} placeholder="Role, what to bring, who leads" className={`${FIELD} resize-y leading-relaxed`} />
        </div>

        {error ? (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-fg-muted">
            {!raid ? null : removing ? (
              <>
                <span>Take it off the calendar for good?</span>
                <button type="button" disabled={busy} onClick={() => void send("DELETE")} className={`${QUIET} border-danger/50 text-danger hover:border-danger hover:text-danger`}>
                  Remove
                </button>
                <button type="button" onClick={() => setRemoving(false)} className={QUIET}>
                  Keep
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setRemoving(true)} className={QUIET}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className={QUIET}>
              Cancel
            </button>
            <button type="submit" disabled={!valid || busy} className={PRIMARY}>
              {raid ? "Save" : "Add to the calendar"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
