"use client";

import { useState, useSyncExternalStore, type Dispatch, type ReactNode, type SetStateAction } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Backpack,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  Crosshair,
  Landmark,
  Library,
  ListChecks,
  Monitor,
  Moon,
  Power,
  RefreshCw,
  Settings2,
  Shirt,
  Sun,
  SunMoon,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { LOOKS, menuPref, type LookId } from "@/lib/looks";
import { PREFERENCES, preferenceRow, type PreferenceId, type Preferences } from "@/lib/prefs/list";
import type { SettingCategoryId } from "@/lib/settings/catalog";
import { linesShown, type LinesShown } from "@/lib/aspect/lines";
import { DEFAULT_TRACKED } from "@/lib/party/daily-tracking";
import type { AetherMode } from "@/lib/aether/mode";
import type { MetroMode } from "@/lib/metro/mode";
import type { InkwashMode } from "@/lib/inkwash/mode";
import type { ModuleDef } from "@/lib/modules";
import type { Role } from "@/lib/roles/types";
import { applyAetherMode, rememberAetherMode } from "@/components/aether/mode-switch";
import { applyMetroMode, rememberMetroMode } from "@/components/metro/mode-switch";
import { CheckBox } from "@/components/check-box";
import { LOOK_MENU_CHANGED } from "@/components/look-links";
import { applyInkwashMode, rememberInkwashMode } from "@/components/inkwash/mode-switch";
import { useTheme, type Theme } from "@/components/theme-provider";
import { ProfileSettings } from "@/components/profile-settings";
import { RoleManagerModal } from "@/components/role-manager";
import { RoleBadge } from "@/components/role-badge";
import { SetupPanel } from "@/components/setup-panel";
import { HealthPanel } from "@/components/health-panel";
import { NON_AFFILIATION_NOTICE } from "@/components/about-panel";
import { UpdateStatus } from "@/components/app-update";
import { WhatsNewWindow } from "@/components/whats-new-window";
import { Ago } from "@/components/live-time";
import { askToNotify, notifyPermission, showTestNotification, type NotifyPermission } from "@/components/raids/notifier";
import { Chip, Facts, Row, Segmented, Switch, useSettings } from "./parts";
import { KeepSkillExample, LookWindow, MenuExample, ModeExample, SoundExample, TickExample, TodayExample, ToastExample } from "./previews";
import { LinesExample } from "./lines-example";
import type { SettingsData } from "./data";

/**
 * The page of each category. A page lists its own things first, then every
 * yes-or-no choice `prefs/list.ts` files under it (`Choices`), so a choice
 * added there shows here with nothing more written.
 */

async function send(url: string, method: "POST" | "PUT", body: unknown): Promise<boolean> {
  try {
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return res.ok;
  } catch {
    return false;
  }
}

const noop = () => () => {};

/* ---- The yes-or-no choices of a category, each with its example where one is drawn ---- */

type SetPrefs = Dispatch<SetStateAction<Preferences>>;

function Choices({ category, prefs, setPrefs }: { category: SettingCategoryId; prefs: Preferences; setPrefs: SetPrefs }) {
  const router = useRouter();
  const { play } = useSettings();
  const [busy, setBusy] = useState<PreferenceId | null>(null);

  async function choose(id: PreferenceId, next: boolean) {
    setBusy(id);
    setPrefs((p) => ({ ...p, [id]: next }));
    const ok = await send("/api/preferences", "POST", { [id]: next });
    if (!ok) setPrefs((p) => ({ ...p, [id]: !next }));
    else router.refresh();
    setBusy(null);
  }

  const example = (id: PreferenceId, on: boolean): { show: ReactNode; caption: string } | null => {
    if (id === "planTicks") return { show: <TickExample withPlan={on} />, caption: "A made-up character. The ticks are worked out by the same rule as yours." };
    if (id === "keepSkill") return { show: <KeepSkillExample keep={on} />, caption: "Going from one character to the next on Skills." };
    if (id === "sounds") return { show: <SoundExample on={on} onPlay={() => play("on", true)} />, caption: on ? "This is as loud as it gets." : "Off. The button still lets you hear it." };
    return null;
  };

  return (
    <>
      {PREFERENCES.filter((p) => p.category === category && !preferenceRow(p)).map((p) => {
        const on = prefs[p.id];
        const ex = example(p.id, on);
        return (
          <Row key={p.id} id={p.id} title={p.label} words={p.description} control={<Switch on={on} label={p.label} busy={busy === p.id} onChange={(next) => choose(p.id, next)} />} show={ex?.show} showCaption={ex?.caption} />
        );
      })}
    </>
  );
}

/* ---- Look and feel ---- */

const LOOK_NOTES: Partial<Record<LookId, string>> = {
  party: "Party is a night look and has no light side. Aether, Inkwash and Atlas have both.",
  orrery: "Orrery is the night sky and has no light side. Aether, Inkwash and Atlas have both.",
  lorebook: "Lorebook is torchlit and has no light side. Aether, Inkwash and Atlas have both.",
  prism: "Prism is lit by each class's own light and has no light side. Aether, Inkwash and Atlas have both.",
  aspect: "Aspect is lit by each class's own light and has no light side. Aether, Inkwash and Atlas have both.",
  pulsar: "Pulsar is a console in the dark and has no light side. Aether, Inkwash and Atlas have both.",
};

export function LookPane({ data, prefs, setPrefs }: { data: SettingsData; prefs: Preferences; setPrefs: SetPrefs }) {
  const router = useRouter();
  const { look, play } = useSettings();
  const [moving, setMoving] = useState<LookId | null>(null);
  const [ink, setInk] = useState<InkwashMode>(data.inkwashMode);
  const [aether, setAether] = useState<AetherMode>(data.aetherMode);
  const [metro, setMetro] = useState<MetroMode>(data.metroMode);
  const [menuBusy, setMenuBusy] = useState<string | null>(null);
  const { theme, setTheme } = useTheme();
  const shown = linesShown(prefs);

  /** One choice of three, kept as two switches (prefs/list.ts): both off is the class's picture alone. */
  async function showLines(next: LinesShown) {
    const before = { linesSigns: prefs.linesSigns, linesDesign: prefs.linesDesign };
    const change = { linesSigns: next === "signs", linesDesign: next === "design" };
    setPrefs((p) => ({ ...p, ...change }));
    const ok = await send("/api/preferences", "POST", change);
    if (!ok) setPrefs((p) => ({ ...p, ...before }));
    // The stage reads the choice from its look's frame: drawn again in place, where Settings is open in Aspect or Prism.
    else router.refresh();
  }
  const prefersDark = useSyncExternalStore(
    (changed) => {
      const q = window.matchMedia("(prefers-color-scheme: dark)");
      q.addEventListener("change", changed);
      return () => q.removeEventListener("change", changed);
    },
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => true,
  );

  async function wear(next: LookId) {
    if (next === look || moving) return;
    play("choose");
    setMoving(next);
    // Remembered first, as a look's own switcher does, then this same page opens in the look.
    await send("/api/look", "PUT", { look: next });
    // Another look is another document (its own typefaces and frame): the router loads it whole.
    router.push(`${next === "atlas" ? "" : `/${next}`}/setup?s=look`);
  }

  const inkModes = [
    { value: "light" as const, label: "Light", icon: <Sun className="h-3.5 w-3.5" aria-hidden />, title: "Dark text on a light page: the easiest to read for most eyes" },
    { value: "auto" as const, label: "Auto", icon: <SunMoon className="h-3.5 w-3.5" aria-hidden />, title: "Follow this computer's light or dark setting" },
    { value: "dark" as const, label: "Dark", icon: <Moon className="h-3.5 w-3.5" aria-hidden />, title: "Light text on a dark page: gentler in a dark room" },
  ];
  const atlasModes = [
    { value: "light" as const, label: "Light", icon: <Sun className="h-3.5 w-3.5" aria-hidden /> },
    { value: "system" as const, label: "Auto", icon: <Monitor className="h-3.5 w-3.5" aria-hidden />, title: "Follow this computer's light or dark setting" },
    { value: "dark" as const, label: "Dark", icon: <Moon className="h-3.5 w-3.5" aria-hidden /> },
  ];
  const dark =
    look === "inkwash"
      ? ink === "dark" || (ink === "auto" && prefersDark)
      : look === "aether"
        ? aether === "dark" || (aether === "auto" && prefersDark)
        : look === "metro"
          ? metro === "dark" || (metro === "auto" && prefersDark)
        : look === "atlas"
          ? theme === "dark" || (theme === "system" && prefersDark)
          : true;

  return (
    <>
      <Row id="look" title="Look" words="Ten looks over the same account: nothing but the appearance changes, and every page has its place in each. Nirnside opens in the one you used last, and any of them can always be opened from here.">
        <div className="set-looks" role="radiogroup" aria-label="Look">
          {LOOKS.map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={l.id === look} className="set-look" disabled={!!moving} onClick={() => wear(l.id)}>
              <LookWindow look={l.id} />
              <strong>
                {l.label}
                {l.id === look ? <Check className="h-4 w-4 text-accent" aria-label="In use" /> : moving === l.id ? <span className="text-[11px] font-normal text-fg-subtle">Opening…</span> : null}
              </strong>
              <span className="set-look-words">{l.blurb}</span>
            </button>
          ))}
        </div>
      </Row>

      <Row
        id="lookMenu"
        title="Looks in the Look menu"
        words="Which looks every Look menu offers. The one you are using is always in its own menu, and a look left out is still here above whenever you want it."
      >
        <div className="flex flex-wrap gap-2" role="group" aria-label="Looks in the Look menu">
          {LOOKS.map((l) => {
            const id = menuPref(l.id) as PreferenceId;
            const on = prefs[id];
            return (
              <button
                key={l.id}
                type="button"
                aria-pressed={on}
                aria-busy={menuBusy === id}
                className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 text-[14px] ${on ? "border-accent bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`}
                onClick={async () => {
                  play(on ? "off" : "on");
                  setMenuBusy(id);
                  setPrefs((p) => ({ ...p, [id]: !on }));
                  const ok = await send("/api/preferences", "POST", { [id]: !on });
                  if (!ok) setPrefs((p) => ({ ...p, [id]: on }));
                  else window.dispatchEvent(new Event(LOOK_MENU_CHANGED));
                  setMenuBusy(null);
                }}
              >
                {l.label}
                <CheckBox state={on ? "done" : "open"} title={on ? `${l.label} is in the menu` : `${l.label} is not in the menu`} />
              </button>
            );
          })}
        </div>
      </Row>

      <Row
        id="mode"
        title="Light or dark"
        words={
          look === "inkwash"
            ? "Inkwash is made for long reading, and no one setting suits every eye. Auto follows this computer."
            : look === "aether"
              ? "Aether has a light side and a dark one, and moves the same in both. Auto follows your computer."
              : look === "metro"
              ? "Metro by day, or the night service. Auto follows your computer."
              : look === "atlas"
              ? "Atlas by day or at night. Auto follows this computer."
              : LOOK_NOTES[look]
        }
        control={
          look === "inkwash" ? (
            <Segmented
              label="Light or dark"
              value={ink}
              options={inkModes}
              onChange={(next) => {
                setInk(next);
                applyInkwashMode(next);
                rememberInkwashMode(next);
              }}
            />
          ) : look === "aether" ? (
            <Segmented
              label="Light or dark"
              value={aether}
              options={inkModes}
              onChange={(next) => {
                setAether(next);
                applyAetherMode(next);
                rememberAetherMode(next);
              }}
            />
          ) : look === "metro" ? (
            <Segmented
              label="Light or dark"
              value={metro}
              options={inkModes}
              onChange={(next) => {
                setMetro(next);
                applyMetroMode(next);
                rememberMetroMode(next);
              }}
            />
          ) : look === "atlas" ? (
            <Segmented label="Light or dark" value={theme} options={atlasModes} onChange={(next: Theme) => setTheme(next)} />
          ) : undefined
        }
        show={look === "inkwash" || look === "aether" || look === "metro" || look === "atlas" ? <ModeExample look={look} dark={dark} /> : undefined}
        showCaption={dark ? "In use: light text on a dark page." : "In use: dark text on a light page."}
      />

      <Row
        id="borrowedLines"
        title="Borrowed skill lines"
        words="In Aspect and Prism, how a character who plays skill lines from other classes is drawn. A character playing their own three lines always has their class's picture."
        show={<LinesExample shown={shown} />}
        showCaption={
          shown === "design"
            ? "A made-up Templar who plays Aedric Spear, Dawn's Wrath and the Nightblade's Assassination: the three as one design."
            : shown === "signs"
              ? "The same made-up Templar: their class's picture, and the three lines as signs under the name."
              : "A made-up Templar who plays a Nightblade's line: their class's picture, as it has always been."
        }
      >
        <Segmented
          label="Borrowed skill lines"
          value={shown}
          options={[
            { value: "class" as const, label: "Class picture", title: "Their class and role, whatever lines they play: as it has always been" },
            { value: "signs" as const, label: "With line signs", title: "The class's picture, and their three lines as small signs under their name" },
            { value: "design" as const, label: "One design", title: "Their three lines drawn together as one picture, in place of the class's" },
          ]}
          onChange={showLines}
        />
      </Row>

      <Choices category="look" prefs={prefs} setPrefs={setPrefs} />
      <p className="set-note">Motion follows this computer: where Windows is set to show fewer animations, Nirnside shows none of its own.</p>
    </>
  );
}

/* ---- Skills ---- */

export function SkillsPane({ prefs, setPrefs }: { prefs: Preferences; setPrefs: SetPrefs }) {
  return (
    <>
      <Choices category="skills" prefs={prefs} setPrefs={setPrefs} />
      <p className="set-note">The gear beside &ldquo;Skill lines&rdquo; on a character&apos;s Skills page sets the tick too.</p>
    </>
  );
}

/* ---- Sections ---- */

const MODULE_ICONS: Record<string, LucideIcon> = {
  focus: Crosshair,
  planner: ListChecks,
  characters: Users,
  inventory: Backpack,
  stickerbook: BookMarked,
  knowledge: BookOpen,
  styles: Shirt,
  dailies: CalendarDays,
  houses: Landmark,
  achievements: Trophy,
  encyclopedia: Library,
};

export function SectionsPane({ modules, hidden, setHidden }: { modules: ModuleDef[]; hidden: string[]; setHidden: Dispatch<SetStateAction<string[]>> }) {
  const router = useRouter();
  const { play } = useSettings();
  const [busy, setBusy] = useState(false);

  async function save(next: string[]) {
    const before = hidden;
    setBusy(true);
    setHidden(next);
    const ok = await send("/api/modules", "POST", { disabled: next });
    if (!ok) setHidden(before);
    else router.refresh();
    setBusy(false);
  }

  return (
    <Row
      id="modules"
      title="Sections in the menu"
      words="Turn off what you are done with. A section that is off leaves the menu and nothing else: nothing is deleted, and its page still opens from a link."
      control={
        hidden.length ? (
          <button
            type="button"
            className="set-link"
            onClick={() => {
              if (busy) return;
              play("on");
              void save([]);
            }}
          >
            Show all {modules.length}
          </button>
        ) : undefined
      }
      show={<MenuExample items={modules.map((m) => ({ id: m.id, label: m.label, on: !hidden.includes(m.id), icon: iconOf(m.id) }))} />}
      showCaption={hidden.length ? `The menu, with ${hidden.length} left out.` : "The menu, with everything in it."}
    >
      <ul className="set-list">
        {modules.map((m) => {
          const on = !hidden.includes(m.id);
          return (
            <li key={m.id} data-on={on ? "" : undefined}>
              <span className="set-list-icon" aria-hidden>
                {iconOf(m.id)}
              </span>
              <span className="min-w-0">
                <strong>{m.label}</strong>
                <span className="set-list-words" title={m.description}>
                  {m.description}
                </span>
              </span>
              <Switch on={on} label={`Show ${m.label}`} busy={busy} onChange={(next) => save(next ? hidden.filter((id) => id !== m.id) : [...hidden, m.id])} />
            </li>
          );
        })}
      </ul>
    </Row>
  );
}

function iconOf(id: string) {
  const Icon = MODULE_ICONS[id] ?? Settings2;
  return <Icon aria-hidden />;
}

/* ---- Dailies ---- */

export function DailiesPane({ data, tracked, setTracked }: { data: SettingsData; tracked: string[] | null; setTracked: Dispatch<SetStateAction<string[] | null>> }) {
  const router = useRouter();
  const { play } = useSettings();
  const [busy, setBusy] = useState(false);
  const now = tracked ?? DEFAULT_TRACKED;
  const groups = [...new Set(data.trackables.map((t) => t.group))];
  const own = Object.keys(data.tracking.characters).length;

  async function save(next: string[] | null) {
    const before = tracked;
    setBusy(true);
    setTracked(next);
    const ok = await send("/api/daily-tracking", "PUT", { scope: "account", keys: next });
    if (!ok) setTracked(before);
    else router.refresh();
    setBusy(false);
  }

  // In the order the game lists them, whatever order they were ticked in.
  const ordered = (keys: Iterable<string>) => {
    const set = new Set(keys);
    return data.trackables.filter((t) => set.has(t.key)).map((t) => t.key);
  };
  const labels = data.trackables.filter((t) => now.includes(t.key)).map((t) => t.label);

  return (
    <Row
      id="tracking"
      title="Dailies to track"
      words="What a character's Today lists, for every character. A character that plays differently can have its own list, set from Today on its own page."
      control={
        tracked ? (
          <button
            type="button"
            className="set-link"
            onClick={() => {
              if (busy) return;
              play("choose");
              void save(null);
            }}
          >
            Back to the usual set
          </button>
        ) : undefined
      }
      show={<TodayExample labels={labels.slice(0, 6)} more={Math.max(0, labels.length - 6)} />}
      showCaption="A character's Today. The first is ticked to show a done one."
    >
      {groups.map((g) => {
        const inGroup = data.trackables.filter((t) => t.group === g);
        const all = inGroup.every((t) => now.includes(t.key));
        return (
          <div key={g} className="set-group">
            <div className="set-group-head">
              <h4>{g}</h4>
              {inGroup.length > 1 ? (
                <button
                  type="button"
                  className="set-link"
                  onClick={() => {
                    if (busy) return;
                    play(all ? "off" : "on");
                    const keys = new Set(now);
                    for (const t of inGroup) {
                      if (all) keys.delete(t.key);
                      else keys.add(t.key);
                    }
                    void save(ordered(keys));
                  }}
                >
                  {all ? "None" : "All"}
                </button>
              ) : null}
            </div>
            <div className="set-chips">
              {inGroup.map((t) => (
                <Chip
                  key={t.key}
                  on={now.includes(t.key)}
                  busy={busy}
                  onChange={(next) => {
                    const keys = new Set(now);
                    if (next) keys.add(t.key);
                    else keys.delete(t.key);
                    void save(ordered(keys));
                  }}
                >
                  {t.label}
                </Chip>
              ))}
            </div>
          </div>
        );
      })}
      <p className="set-note">
        {own ? `${own} ${own === 1 ? "character has" : "characters have"} a list of their own, which this does not change.` : "No character has a list of its own yet."} After the daily reset a daily is unknown again
        until that character next saves.
      </p>
    </Row>
  );
}

/* ---- Profile and roles ---- */

export function ProfilePane({ roles }: { roles: Role[] }) {
  const { play } = useSettings();
  const [managing, setManaging] = useState(false);
  return (
    <>
      <Row id="pictures" title="Profile picture and banner" words="Shown on your profile in Party, Orrery, Lorebook and Inkwash. The pictures stay on this computer.">
        <ProfileSettings />
      </Row>
      <Row
        id="roles"
        title="Roles"
        words="What a character does. Tank, Healer and Damage Dealer are built in and stay; add your own beside them. Each has a color and an icon you pick, and targets in the Planner can be set for a role. The Aspect look draws a character by the built-in role you give them."
        control={
          <button
            type="button"
            className="set-btn"
            onClick={() => {
              play("choose");
              setManaging(true);
            }}
          >
            Manage roles
          </button>
        }
      >
        {roles.length ? (
          <div className="flex flex-wrap gap-1.5">
            {roles.map((r) => (
              <RoleBadge key={r.id} role={r} />
            ))}
          </div>
        ) : (
          <p className="set-note" style={{ margin: 0 }}>
            No roles yet. A role is given to a character from its role menu on the roster.
          </p>
        )}
      </Row>
      {managing ? <RoleManagerModal roles={roles} onClose={() => setManaging(false)} /> : null}
    </>
  );
}

/* ---- Notifications ---- */

const PERMISSION_WORDS: Record<NotifyPermission, string> = {
  granted: "This browser may show Nirnside's reminders.",
  default: "Not asked yet. Nirnside asks only when you tick Notify me on a run, or here.",
  denied: "This browser was told not to show them. To change that, allow notifications for this page in the browser's site settings, then come back.",
  unsupported: "This browser cannot show notifications.",
};

export function NotificationsPane() {
  const { look, play } = useSettings();
  const first = useSyncExternalStore(noop, notifyPermission, () => "unsupported" as const);
  const [asked, setAsked] = useState<NotifyPermission | null>(null);
  const [sent, setSent] = useState<boolean | null>(null);
  const permission = asked ?? first;
  const calendar = look === "atlas" ? "/raids" : `/${look}/raids`;

  return (
    <Row
      id="notify"
      title="Calendar reminders"
      words="A run on the calendar can remind you before it starts. Each run has its own Notify me box, where you pick the moments. A reminder is shown by this computer from an open Nirnside window; nothing is sent anywhere."
      control={
        permission === "default" ? (
          <button
            type="button"
            className="set-btn"
            data-kind="go"
            onClick={async () => {
              play("choose");
              setAsked(await askToNotify());
            }}
          >
            Allow reminders
          </button>
        ) : permission === "granted" ? (
          <button
            type="button"
            className="set-btn"
            onClick={() => {
              play("choose");
              setSent(showTestNotification("Nirnside"));
            }}
          >
            Send a test
          </button>
        ) : undefined
      }
      show={<ToastExample off={permission !== "granted"} />}
      showCaption={permission === "granted" ? "Roughly how Windows shows one." : "How one would look, once allowed."}
    >
      <Facts
        items={[
          ["This browser", PERMISSION_WORDS[permission]],
          ...(sent != null ? ([["Test", sent ? "Sent. Look where Windows shows notifications." : "The browser would not show it."]] as const) : []),
        ]}
      />
      <p className="set-note">
        <Link href={calendar} className="underline underline-offset-2">
          Open the calendar
        </Link>{" "}
        to add a run or turn its reminders on.
      </p>
    </Row>
  );
}

/* ---- Game and addons ---- */

export function GamePane({ data }: { data: SettingsData }) {
  const plan = data.plan;
  const skipped = plan?.skipped === "sample" ? "Nothing is written while Nirnside shows its sample data." : plan?.skipped === "no-roster" ? "No characters have been read yet." : plan?.skipped === "no-addon" ? "The Snapshot addon is not installed in any AddOns folder yet." : null;
  return (
    <>
      <div className="set-embed">
        <SetupPanel initial={data.status} part="connect" />
      </div>
      <Row
        id="plan"
        title="The plan in the game"
        words={
          <>
            Your skill-line targets are handed to the Snapshot addon, which can draw them in the game&apos;s Skills window: the plan&apos;s own bar under the game&apos;s. Type <code className="rounded bg-surface-2 px-1">/nirnplan</code> in the
            game&apos;s chat to turn it on or off there; it is off until you do. <code className="rounded bg-surface-2 px-1">/nirnplan check</code> says what it has loaded.
          </>
        }
      >
        <Facts
          items={
            !data.planHasLines
              ? [["Now", "No skill-line targets set, so there is nothing to hand over. Set one in the Planner."]]
              : !plan
                ? [["Now", "Not written yet. It is written when a target changes."]]
                : skipped
                  ? [["Now", skipped]]
                  : [
                      ["In the game", `${plan.lines} ${plan.lines === 1 ? "line" : "lines"} for ${plan.characters} ${plan.characters === 1 ? "character" : "characters"}, in ${plan.folders.length} AddOns ${plan.folders.length === 1 ? "folder" : "folders"}`],
                      ["Written", <Ago key="at" at={Math.round(plan.at / 1000)} />],
                      ["The game has it", "From its next login or /reloadui."],
                      ...(plan.errors.length ? ([["Could not write", plan.errors.join("; ")]] as const) : []),
                    ]
          }
        />
      </Row>
      <div className="set-embed">
        <SetupPanel initial={data.status} part="upload" />
      </div>
    </>
  );
}

/* ---- Data health ---- */

export function DataPane({ data }: { data: SettingsData }) {
  const router = useRouter();
  const { play } = useSettings();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const source = data.status.dataSource;

  async function again() {
    setBusy(true);
    setDone(false);
    play("choose");
    const ok = await send("/api/setup", "POST", { action: "rescan" });
    setDone(ok);
    if (ok) {
      play("on");
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <>
      {data.health.length ? (
        <div id="health" className="set-embed">
          <HealthPanel checks={data.health} />
        </div>
      ) : (
        <Row id="health" title="Data health" words="Nothing to check yet: no save has been read." />
      )}
      <Row
        id="rescan"
        title="Read the save again"
        words="Nirnside reads the game's save by itself within seconds of a logout or /reloadui. This reads it once more now."
        control={
          <button type="button" className="set-btn" aria-busy={busy || undefined} onClick={() => (busy ? undefined : void again())}>
            <RefreshCw className={busy ? "animate-spin" : ""} aria-hidden />
            {busy ? "Reading…" : done ? "Read again" : "Read it now"}
          </button>
        }
      >
        <Facts
          items={[
            ["Reading", source ? (source.kind === "sample" ? "Nirnside's sample account" : source.path) : "Nothing yet"],
            ["Last read", source?.at ? <Ago key="at" at={Math.round(source.at / 1000)} /> : "Never"],
            ["Characters", String(data.account.characters)],
          ]}
        />
      </Row>
    </>
  );
}

/* ---- Updates and about ---- */

const PRIVACY_URL = "https://github.com/NemerK/nirnside/blob/main/PRIVACY.md";
const SOURCE_URL = "https://github.com/NemerK/nirnside";

export function AboutPane({ data, prefs, setPrefs }: { data: SettingsData; prefs: Preferences; setPrefs: SetPrefs }) {
  const { play } = useSettings();
  const [reading, setReading] = useState(false);
  const [sure, setSure] = useState(false);
  const [stopped, setStopped] = useState(false);
  const update = data.status.update;

  return (
    <>
      <Row
        id="update"
        title="Updates"
        words={
          update.store
            ? "This copy came from the Microsoft Store, which updates it for you."
            : "When a newer version is published, it installs in this window: Nirnside downloads it and comes back on the new version. Starting from the shortcut updates too. Your account is never overwritten by an update, and nothing is uploaded."
        }
        control={update.store ? undefined : <UpdateStatus className="text-[13px] text-fg-muted" />}
      >
        <Facts
          items={[
            ["This version", update.sha ? update.sha.slice(0, 7) : "Not known"],
            ["From", update.store ? "Microsoft Store" : `${update.repo}${update.source === "git" ? " (git pull of main)" : ` @ ${update.ref}`}`],
            ...(update.skipped && !update.store ? ([["Updates", "Skipped on this computer."]] as const) : []),
          ]}
        />
      </Row>

      <Row
        id="news"
        title="What's new"
        words={
          data.news.length > 0
            ? `What changed in Nirnside, newest first. The newest: ${data.news[0].title}.`
            : "This version came with no list of changes."
        }
        control={
          data.news.length > 0 ? (
            <button
              type="button"
              className="set-btn"
              onClick={() => {
                play("open");
                setReading(true);
              }}
            >
              Read the list
            </button>
          ) : undefined
        }
      />
      {reading ? (
        <WhatsNewWindow
          items={data.news}
          since={false}
          onClose={() => {
            play("back");
            setReading(false);
          }}
        />
      ) : null}
      <Choices category="about" prefs={prefs} setPrefs={setPrefs} />

      <Row id="privacy" title="Privacy and source" words="Your account data stays on this computer. Nothing is uploaded. Nirnside is free: no price, no ads, no paid features.">
        <Facts
          items={[
            [
              "It connects to",
              <span key="hosts">
                GitHub for updates, and public icon hosts for pictures.{" "}
                <a href={PRIVACY_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  What Nirnside connects to
                </a>
              </span>,
            ],
            [
              "Free software",
              <span key="source">
                Under the GNU Affero General Public License:{" "}
                <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  the source code
                </a>
              </span>,
            ],
          ]}
        />
        <p className="set-note">{NON_AFFILIATION_NOTICE}</p>
      </Row>

      <Row
        id="stop"
        title="Stop Nirnside"
        words="Stops the program running in the background and closes the launcher. Start it again from its shortcut. Nothing is lost."
        control={
          <button
            type="button"
            className="set-btn"
            data-kind="danger"
            disabled={stopped}
            onClick={() => {
              if (!sure) {
                play("choose");
                setSure(true);
                window.setTimeout(() => setSure(false), 4000);
                return;
              }
              play("back");
              setStopped(true);
              fetch("/api/shutdown", { method: "POST" }).catch(() => {});
            }}
          >
            <Power aria-hidden />
            {stopped ? "Stopping…" : sure ? "Click again to stop" : "Stop Nirnside"}
          </button>
        }
      />
    </>
  );
}
