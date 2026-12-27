import "server-only";
import { getAccount, getCharacters, getCharactersFull, getItems, getStickerbook } from "./db/queries";
import { listGoals } from "./db/goals";
import { craftingCharacters, dailiesCharacters, lightSubjects, motionCharacters, roster } from "./party/data";
import { CHARACTER_SECTIONS } from "./party/sections";
import { skyshardTallies } from "./party/skyshards";
import { libraryTallies } from "./party/library";
import { loadBuildPage } from "./builds/load";
import { buildGoalIndexes, loadPlannerData } from "./planner/data";
import { LIVE_HOOK } from "./db/live";
import { getPreferredLook } from "./db/look";

/**
 * After the database changes, read again what the next page is most likely
 * to ask for (owner, December 2026: "I want everything to work in an
 * instant"). What a page reads is remembered until the next write
 * (`db/index.ts`), so the first page after an import had to read and parse
 * everything again while the player waited. This does that reading in the
 * moments after the import instead, a step at a time with a pause between
 * steps so a page that is asked for meanwhile is answered first.
 *
 * First what every look's common pages use (the frame, the roster, a
 * character, the Planner), then the heavier pages opened less often
 * (Builds, the Library). A step that fails is skipped: a page will ask
 * again and say what is wrong.
 */
const STEPS: (() => unknown)[] = [
  getAccount,
  getCharacters,
  motionCharacters,
  dailiesCharacters,
  listGoals,
  lightSubjects,
  getCharactersFull,
  buildGoalIndexes,
  loadPlannerData,
  () => getItems(),
  // Last, the heavier pages opened less often: there is time for them once the rest is ready.
  getStickerbook,
  craftingCharacters,
  skyshardTallies,
  loadBuildPage,
  libraryTallies,
];

/** Between two steps, so requests get their turn. */
const PAUSE_MS = 20;

let timer: ReturnType<typeof setTimeout> | null = null;
let run = 0;

/** Ask for a warm-up once things have settled. Asking again starts the wait over and drops a run under way. */
export function warmSoon(delayMs = 1200): void {
  if (timer) clearTimeout(timer);
  run += 1;
  const mine = run;
  timer = setTimeout(() => {
    timer = null;
    const steps = [...STEPS];
    const next = () => {
      if (mine !== run) return;
      const step = steps.shift();
      if (!step) return;
      try {
        step();
      } catch {
        /* a page will ask again and report it */
      }
      const t = setTimeout(next, PAUSE_MS);
      t.unref?.();
    };
    next();
  }, delayMs);
  timer.unref?.();
}

/**
 * The pages most often opened first, for the look last used. Each is asked
 * for once, from this same server, a little after it starts: the first time
 * a page is asked for the server has to load that page's code, and this
 * way it has done so before the player clicks. Nothing is kept from the
 * answers, and a page that fails here fails the same way when opened.
 */
function firstPages(): string[] {
  const look = getPreferredLook();
  const first = safe(() => roster()[0]?.id, undefined);
  const id = first ? encodeURIComponent(first) : null;
  if (!look || look === "atlas") {
    return ["/dashboard", "/characters", ...(id ? [`/characters/${id}`] : []), "/planner", "/dailies", "/inventory", "/stickerbook", "/achievements", "/encyclopedia"];
  }
  const character = id ? CHARACTER_SECTIONS.map((section) => `/${look}/c/${id}${section.id ? `/${section.id}` : ""}`) : [];
  const sections = ["", "/characters", "/planner", "/dailies", "/inventory", "/collections", "/achievements", "/companions", "/skill-points", "/library", "/builds", "/raids", "/knowledge", "/setup"];
  // The front page and the roster first, then a character's pages, then every other section.
  return [...sections.slice(0, 2).map((s) => `/${look}${s}`), ...character, ...sections.slice(2).map((s) => `/${look}${s}`)];
}

function safe<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

let pagesWarmed = false;

async function warmPages(): Promise<void> {
  if (pagesWarmed) return;
  pagesWarmed = true;
  // Next sets PORT once it is listening; with none there is no address to ask.
  const port = Number(process.env.PORT);
  if (!Number.isInteger(port) || port <= 0) return;
  for (const path of safe(firstPages, [])) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, { headers: { "x-nirnside-warm": "1" }, redirect: "manual" });
      await res.arrayBuffer();
    } catch {
      return;
    }
  }
}

/** From now on, every change to the data (an import, a scan) is followed by a warm-up. Called once at start. */
export function warmAfterChanges(): void {
  (globalThis as unknown as Record<string, () => void>)[LIVE_HOOK] = () => warmSoon();
  warmSoon(2500);
  const t = setTimeout(() => void warmPages(), 6000);
  t.unref?.();
}
