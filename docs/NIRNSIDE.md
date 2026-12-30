# Nirnside: how it works and how to work on it

This is the guide for anyone changing Nirnside, people and AI assistants
alike. Read it before any change. The hard product rules are in
`.cursor/rules/nirnside.mdc`; where this guide and those rules differ, the
rules win. The game model's detail is in `docs/game-model.md`.

---

## 1. What Nirnside is

Nirnside is an out-of-game companion for The Elder Scrolls Online. It shows
one player's own account: characters, gear, skills, research, collections,
inventory, dailies. Alongside that it has a library of the live game: sets,
skills, Champion Points and scribing. Under both sits a model of how the
game works, so every page reads the same answers.

- **Local first.** It runs on the player's own computer: a Next.js app over
  a SQLite database, started by the Windows launcher `Nirnside.exe`. No
  account data leaves the device.
- **Ten looks, one app.** *Prism* (Aether's map and flying cards, with
  Aspect's characters, `/prism`), *Aspect* (every character in their
  class's and role's own light, `/aspect`), *Pulsar* (a ship's console in the void: a
  scanner over everything on a timer, `/pulsar`), *Metro* (Nirnside as a
  transit system: lines,
  stations and a departure board, light and dark, `/metro`), *Aether* (one
  space you move through: a map to
  dive into and cards that fly, light and dark, `/aether`), *Party*
  (character first, under `/party`),
  *Orrery* (the night sky, time as its axis, `/orrery`), *Lorebook* (stone,
  iron and bronze, `/lorebook`), *Inkwash* (made for the eyes: ink on
  paper, light and dark, `/inkwash`) and *Atlas* (the original). They share
  one database and one game model, and each links to the others
  (`src/lib/looks.ts`). Nirnside opens in the look used last, and in
  Orrery until one has been chosen (owner, 29 December 2026: "Orrery is
  default for now"; `DEFAULT_LOOK`). **The player chooses which looks the
  Look menu offers** (same day: "which themes you want in your selection
  tab"): Prism, Aspect, Aether and Orrery until they say otherwise, the
  other six kept in Settings, where every look can always be worn (§7, "What the
  looks share"). No look was removed for this. An earlier
  look, *Ledger* (sage paper, a teal accent), was removed in November 2026;
  its `/ledger` addresses redirect to Party's. Do not bring it back under
  another name.
- **Later: a web version** with profiles, friends and sharing chosen
  modules. The owner approved the direction; details come first. See §9.

---

## 2. How data gets in

```
ESO client ──(public API)──▶ Nirnside addons ──(SavedVariables .lua)──▶ Nirnside app
                                   ▲                                        │
              Wizard's Wardrobe ───┘ (read in game, optional)               ▼
                                                              import → SQLite → game model → pages
```

1. **The addons** (`addon/`) run inside the game and read ESO's public API:
   - `NirnsideSnapshot` reads the account and characters at logout or
     `/reloadui`; it also draws the plan in the Skills window when asked
     to (`/nirnplan`, below);
   - `NirnsideCatalog` reads the game's catalog, only when the player types
     `/nirncatalog`, AFK. Optional since December 2026: Nirnside ships its
     own scan (see "The catalog Nirnside publishes" in §3).
2. **SavedVariables.** An addon's only storage. ESO holds it in memory and
   writes it to disk at a reload, a zone change with a loading screen, a
   logout or a quit. A crash or Alt+F4 can skip that, or cut the file
   short partway: such a file cannot be read, so Nirnside keeps the save
   before it and says so in every frame and in Data health
   (`snapshot/whole-file.ts`, `SaveUnread`). Everything Nirnside knows is
   therefore **"as of the last save"**.

   **Nirnside keeps the last save it could read** (owner, December 2026:
   best practice, and nothing killed). The game keeps one save file and no
   earlier copy, and the addon keeps every character's last reading inside
   it; a cut file takes all of that, because the game cannot read it
   either and starts the addon from nothing. So after every save read
   whole, a packed copy goes to `data/saves/` (`snapshot/kept.ts`), and a
   copy that describes characters a later save has nothing for is set
   aside rather than replaced (`kept-plan.ts`). Data health offers to put
   a copy back. That is the one time Nirnside writes into SavedVariables,
   and it holds to this:
   - only on the player's click, after asking whether the game is closed;
   - only a file the game itself wrote, byte for byte, checked against the
     hash it was kept under;
   - only over a file that is worse (unreadable, or missing characters),
     and never one that changed in the last two minutes;
   - the file it replaces is kept too, and the swap is one rename.
3. **Import** (`src/lib/db/import.ts`). The app finds the file
   (`src/lib/snapshot/locate.ts`; the search rules are locked, see the rules
   file), parses the Lua (`lua-parser.ts`), validates it
   (`snapshot/schema.ts`, Zod) and writes SQLite.
4. **The game model** (`src/lib/game/`) turns rows into meaning: what an item
   is, what a set comes in, what a character can craft, what a bar's weapons
   allow.
5. **Pages** (`src/app`, `src/components`) ask the model and the database.
   They never re-derive game rules themselves.
6. **Open windows keep themselves current.** The importer watches the
   file, so a logout or `/reloadui` is imported within seconds, and every
   open window redraws from it with no reload (see "Live" in §7's table).

**One thing goes the other way: the plan** (owner, December 2026). The
Planner's skill-line targets are written to `Plan.lua` in the Snapshot
addon's own folder (`goals/game-plan.ts` makes the text,
`party/game-plan.ts` writes it: whole or not at all, and only when it
would differ). The game loads it with the addon, so the game has the plan
**as of its last login or /reloadui**. With `/nirnplan` the addon draws it
in the Skills window (`PlanMarks.lua`; see "The plan in the game" in §7).
The file is written again whenever a target, a role or the roster changes
(`planChanged` in `db/plan-changed.ts`), into every `AddOns` folder that
has the addon. It names a line as that character's own save names it,
because a save carries a line's name and not its id, and gives the line's
last rank where Nirnside knows it.

Other addons: Nirnside Snapshot declares `## OptionalDependsOn:
WizardsWardrobe`, so it loads after Wizard's Wardrobe and copies the
setups the player has open. Those are **another addon's record of the
player's plans**, not the game's state (see §4). For each piece of a
setup it also saves whether that very item is on the character, in the
bank or neither, found by the unique id Wizard's Wardrobe keeps. Every
gear item in the bags carries that same unique id, so a piece that is
not on its character can be found on another one.

---

## 3. Where things are stored

SQLite, one file per install (`data/nirnside.db`; `NIRNSIDE_DB` overrides
it). Tables fall into three groups:

| Group | Tables | On import |
| --- | --- | --- |
| **The account** (replaced by each scan) | `characters`, `items`, `stickerbook`, `achievements`, `completed_achievements`, `character_completed_achievements`, `meta['account']` | Deleted and rewritten in one transaction, so no stale rows survive |
| **What Nirnside has learned** | `catalog` (game catalog), `rank_gains` (skill-line ranks that rose between two saves), `curse_records` (the last reading of each Vampire or Werewolf line a character was seen with) | Merged: better sources win, gaps fill in, nothing is forgotten |
| **The item index** | `game_items` | Brought in line with the scan: what the account holds plus the set collection's pieces, each filed in its place |
| **What the player set** | `goals`, `roles`, `character_roles`, `gear_builds`, `raids`, `gallery_photos`, `gallery_places`, `gallery_covers`, `profile_media`, `meta` keys (`party-profile`, `daily-tracking`, `preferences`, `whats-new`, …) | Never touched by an import |

Beside the database, `data/saves/` holds the kept copies of the save file
itself (§2): the last one read whole, a fuller one where the latest lost
characters, the last three files a copy was put back over, and the last
save from before the addon's books (`before-books`, kept once).

**The catalog Nirnside publishes** (owner, December 2026). The app ships
one scan of the live game, `data/catalog/published.json.gz`, so the Library
is full from the first start and nobody has to scan. It is loaded once per
published file (`loadPublishedCatalog`), as source `published`:

- a player's own scan of the same patch wins over it, field by field;
- between two reads of the game, the newer patch wins, so the published
  scan of a new patch replaces a player's scan of the old one, and an old
  scan file still lying in SavedVariables cannot undo that (`replaces` in
  `src/lib/catalog/schema.ts`);
- its tooltip numbers are as the game showed them to the character that
  scanned (a skill's damage is that character's), and the UI says so
  (`SourceBadge`, `PUBLISHED_SCAN_NOTE`). A character's own pages are not
  affected: they show what that character's save carries;
- no player's scan or save is ever collected. The published scan is the
  owner's, made with `npm run catalog:publish -- <NirnsideCatalog.lua>`,
  which leaves the scanner's account out and stops if it finds it inside.

A skill an older scan filed under the name of a morph the scanner had
taken is removed when the catalog is healed (`dropMorphStrays` in
`catalog/heal.ts`): only where another skill of the same line lists it as
a morph, and it has none of its own.

**Completed achievements are what the save says** (owner, December 2026:
Maelstrom tracking must be proper). Most achievements are the account's;
some are each character's own (a Maelstrom Arena clear), and the game
answers for the character logged in. The addon keeps every character's
own list in SavedVariables, so a save holds all of it, and the import
rewrites the two completed tables from it. Nirnside adds no memory of its
own on top: it used to, and a wrong entry could then never leave. Whose
an achievement is comes from the game (`GetAchievementPersistenceLevel`,
on each record since Snapshot 0.9.65); where it is each character's own,
the board says how many characters have it and who (`characterBound` in
`game/pithka.ts`). It is never guessed.

**A curse once seen stays shown** (owner, December 2026). The game shows
the Vampire and Werewolf lines only while the curse is on, and keeps their
progress for when it returns; a save carries a line only while the game
shows it. So each import keeps the last reading of every curse line it
carries (`curse_records`, `db/curses.ts`), and a character's Skills page
shows the line from the save with **Active** beside it, or, where the save
has none, the kept reading with **Not active** and the date it was read
(`game/curses.ts`, `readCurses`). A kept reading is a past save, shown as
one, never the game's state. The addon's own vampire and werewolf flags
were never true before Snapshot 0.9.73, so the import sets them from the
lines (`withCurseFlags`).

**A vampire's stage is read from the save's effects** (30 December 2026).
The game's API has no answer for the stage, and the addon asked for one
all the same, so every save said stage 0 and pages showed "Vampire 0".
The game shows the stage as an effect on the character ("Vampire Stage
2"), and a save carries a character's effects by ability id, so the
import reads it there (`vampireStageOf` in `game/curses.ts`, with where
each id is from), and stored vampires were read again from their own
saves once (`healVampireStages`). It is the stage at the save. Where a
save shows none, a page says "Vampire" and no stage (`vampireWords`):
never "stage 0".

**What is kept belongs to one account.** Nirnside holds one account: its
@name on one megaserver. The level-ups (`rank_gains`) and the curse
readings (`curse_records`) are what is kept of its progress across
imports, and a save from another account
(another name, or the same name on the other megaserver) forgets them
first (`sameAccount` in `src/lib/snapshot/same-account.ts`). The catalog
and what the player set are not touched.

**Data health says only what is so** (December 2026). Settings' check on
what Nirnside holds (`game/health.ts`) names a mistake only when it is
one, and asks the player to do something only when doing it helps. Two
things the game gives one name, each under its own id, are two things. A
cap the game gave no answer for is noted as a reference value, with
nothing to do. A value the game gave is still checked for sense before it
is believed (`game/rules.ts` lists three that were not what they were
taken for).

Schema changes go in `src/lib/db/index.ts` (`migrate`). Write them as
idempotent `CREATE … IF NOT EXISTS`, plus a guarded column or table
migration, so an old database upgrades in place.

### Speed

**What is read is remembered until the database changes** (owner,
December 2026: "I want everything to work in an instant"). Every page
used to read the same rows and parse the same megabytes of JSON again:
the roster, the account, each character's save. None of it changes
between two writes, and writes are rare (an import, a target set). So:

- **One connection and one memory for the whole server**
  (`src/lib/db/index.ts`, kept on `globalThis` because the server's code
  is built into several bundles). `remember(key, read)` answers from
  memory until the database's token moves; the token is SQLite's own
  (`PRAGMA data_version` and `total_changes()`), so a write by anything,
  this server or another program, is seen, and nothing has to remember to
  say "I changed something".
- **Two kinds of answer.** `rememberData` is for a reader of what an
  import or a scan writes and nothing else (the tables in the first three
  groups above, and `meta['account']`): it outlives a change to the
  player's settings, so setting a target does not make twenty saves be
  parsed again. `remember` is for everything else. A writer of settings
  runs inside `settingsWrite` (targets, roles, raids, builds, `setMeta`).
  A write nobody declared forgets everything, so leaving a writer out
  costs speed and never truth. In doubt, use `remember`.
- **Never write into a remembered answer.** It is shared by every page
  that asks. Build a new array or object from it. Only what depends on
  the database alone is remembered: nothing that reads the clock, a file
  or the request. Nothing is kept inside a transaction.
- **Kept once, not once per question.** What can be asked in endless
  ways is not remembered per question. The items are parsed once, and
  every filter or search is a quick query that picks from those same rows
  (`db/items.ts`); an answer kept for each search typed would have held
  megabytes each.
- **`NIRNSIDE_GUARD=1` finds a writer.** With it, a remembered answer
  cannot be changed and an attempt is logged with where it came from,
  even where the page swallows the error. Run the tests and the pages
  with it after adding a remembered reader (§8). Never on in a release.
- **Warm before the click** (`src/lib/warm.ts`). After start and after
  every import or scan, the readers every page shares are read again in
  the background. Once after start, Nirnside also asks its own first
  pages from itself (`127.0.0.1`), so the server has loaded their code
  before the player clicks.
- **The window opens on a page that is there** (owner, 28 December 2026:
  after an update Nirnside was "kinda blank … until I restart"). A server
  answers `/api/health` the moment it listens, but a second and a half
  later it reads the last save, which holds it for seconds, and its first
  page also waits for that page's code to load. Whatever opened or
  reloaded the window on the health check alone left the player looking
  at the last frame of a screen that had already taken its way out: an
  empty sky. So `/api/ready` answers only once the start is over
  (`setup/settled.ts`) and the front page of the look last used has been
  drawn once (`firstPageDrawn` in `warm.ts`), and both doors wait for it
  behind their picture: the launcher before it says ready (`firstPage` in
  `installer/run.go`, 45 seconds at most), and the update screen before
  it reloads, which then also asks for the very page it is on
  (`pageDrawn` in `lib/ui/updating.ts`). Neither can fail on it: past the
  limit, or with an older app that has no such address, the window opens
  as before. `/api/health` stays cheap and touches nothing.
- **A page sends what it shows.** The recipe book is fetched once by the
  browser under its stamp (`/api/recipe-book`, `useRecipeBook`), not sent
  with every crafting page. The Craft page sends four tallies a character
  and the lists of the one that is open (`lib/knowledge/view.ts`,
  `lib/party/knowledge.ts`); choosing another puts them in the address
  and the page answers with theirs. Before sending a list to the browser,
  ask whether the page draws all of it.
- **No placeholder page between two pages.** There is no `loading.tsx`.
  A click keeps the page that is there until the new one is drawn, which
  takes tens of milliseconds; React keeps a placeholder it has shown for
  300 ms before it may be replaced (`FALLBACK_THROTTLE_MS` in the React
  Next ships), which was longer than the page took to come. A page that
  is slow gets a line across the top of the window after 150 ms, and one
  that never comes is loaded as a document, once (`NavWait`, in every
  frame through `Live`). Do not add a `loading.tsx` back.
- **Small things.** Pages are not compressed (`compress: false`: the
  browser is on the same computer). GitHub is asked for a new version
  about once a minute while a window is open, and no longer again on
  every click (`app-update.tsx`). An icon no mirror has is not asked for
  again for fifteen minutes.

Measured on the owner's data (20 characters) in December 2026: a click
to the drawn page went from 783 ms on average to 142 ms, and no page
takes the server more than 80 ms once warm. What is still heavy is in
`docs/notes.md`.

---

## 4. The principles

These come from the owner and apply to every change.

1. **The game is the truth.** Ranked by trust for "how the game is":
   - `game`: our addon read it from the API;
   - `catalog`: the in-game catalog scan (the player's own, else the one
     Nirnside publishes);
   - `addon`: another addon's data;
   - `player`: typed in Nirnside;
   - `reference`: documentation or shipped seed data.

   Keep each fact's source (`FactSource` in `src/lib/game/addons.ts`) and
   show unverified facts as such.
2. **One source for every fact. No duplicates.** A game fact (a slot list,
   a trait list, a skill category order, a rule) lives once, in
   `src/lib/game/`. Before writing a list of game things anywhere else,
   look there. If it's missing, add it there and import it. Found a copy?
   Move it onto the model in the same change.
3. **Learn from the game; don't guess.** Prefer having the addon report a
   fact (a constant, a flag, the game's own count) over working it out.
   When a rule is uncertain or patch-dependent (how perfected and normal
   set pieces combine, exact Mundus values), don't encode it. Record what
   the game says instead.
4. **Verify before encoding.** A rule the API doesn't spell out needs a
   source:
   - official ZOS patch notes, or an API dump (UESP esodata, the ESOUI
     API txt);
   - then UESP;
   - then well-known community guides.

   Cite it in the module's header comment. A test-server change isn't live
   until live patch notes say so.
5. **Link by the game's IDs.** Item id, set id, ability id, collectible id.
   Names are for display; when only a name exists, go through the model's
   parsers (`parsePieceType`, `canonicalTrait`, `styleKey`, …).
6. **Every fact is "as of the last save".** Count timers down from the save
   (`countDown`). Treat dailies as unknown once a reset has passed. Show
   when data was saved. On screen, time never stands still: a label that
   counts time is one of the live ones (`Ago`, `TimeLeft`, `Until`,
   `Countdown`), never a string the server formatted once.
7. **Plans aren't state.** Wizard's Wardrobe setups, targets and builds are
   intentions. Compare them with the game's state (`readSetup`); never
   show them as what the character is wearing.
8. **Never harm play.** Addon work happens only at logout, reload or on
   request, never in combat. Guard every API call (`safe`, `pcall`) so a
   missing function or constant on some client just leaves a field out.
   What the addon draws (the plan's marks) changes nothing the game drew,
   is put away in combat, and is off until the player asks for it.

---

## 5. The game model (`src/lib/game/`)

The full map, with sources, is in `docs/game-model.md`. In short:

| Area | Module | Answers |
| --- | --- | --- |
| Equipment | `equipment.ts` | What a piece is (weight, slot, weapon), its craft, research line, trait family; worn slots |
| Traits, quality | `traits.ts`, `quality.ts` | The 27 traits in research order; qualities and their colors |
| Sets | `set-profile.ts` | What a set comes in (weights per slot, jewelry, weapons, shape) |
| Worn gear | `loadout.ts` | Set counts per bar, two-handers as two, armor per weight |
| Research | `research.ts` | Traits per piece, can a character craft it, idle slots |
| Motifs | `motifs.ts` | Chapters and pieces, styles a character can craft, motif and outfit link |
| Characters | `character.ts` | Races, alliances, Any Race Any Alliance, racial lines |
| Classes | `classes.ts` | Class lines, own, borrowed and swapped-out lines, which class lines a save shows equipped, subclassing rules, Class Mastery |
| Champion Points | `champion.ts` | Constellations, cap, slots, unslotted slottables |
| Weapons and armor lines | `weapon-lines.ts` | What each bar's weapons make, which abilities work there |
| Curses | `curses.ts` | Vampire and Werewolf: which line is a curse, whether a save says it is on, what to keep of it, and what a character shows once cured |
| Scribing | `scribing.ts` | Who knows a script, who has a grimoire, and who can scribe a combination: each character judged by themselves |
| Mundus, food | `mundus.ts`, `food.ts` | Blessings with the game's own text, buffs |
| Collectibles | `collectibles.ts` | The Collections tree and what is unlocked; each collectible's source in the game's words, where the game gives one |
| Companions, houses | `companions.ts`, `houses.ts` | Each companion: what the account shares, what is each character's own, its keepsake; every house with the game's source line, and which are owned |
| Skyshards | `skyshards.ts` | Every zone's skyshards with the game's hint, which each character has absorbed or only seen, and the skill points they make |
| Skill points | `skill-points.ts`, `skill-point-quests.ts`, `skill-point-dungeons.ts` | What a character has earned (the game's own total) and where it came from: levels, skyshards, Alliance War rank, the quests that reward a point, every group dungeon (its story quest) and public dungeon (its group event) and Maelstrom Arena, with what they do not account for shown as not placed |
| Buffs, riding, stats | `buffs.ts`, `riding.ts`, `stats.ts` | Lasting buffs and riding lessons, counted down from the save; the character sheet and every value, worded as the game shows it |
| Where items belong | `item-category.ts` | The game's inventory tabs; `itemPlace` files every item |
| Skills | `skills.ts`, `skill-caps.ts`, `class-mastery.ts`, `vengeance.ts` | Categories and order, rank caps, Class Mastery, lines left out |
| Crafts, recipes | `tradeskills.ts`, `recipes.ts` | The seven crafts in the game's order; every recipe and plan, known and craftable per character |
| Dailies | `daily-reset.ts`, `pledges.ts`, `pledge-objectives.ts`, `world-bosses.ts`, `zone-dailies.ts`, `writs.ts`, `riding.ts` | The reset clock, pledges, world bosses, zone dailies, crafting writs, riding lessons |
| Account | `currencies.ts`, `pithka.ts`, `mythics.ts`, `outfits.ts`, `transmute.ts` | Wallet, content achievements, mythics, outfit styles filed as the game's outfit window files them, crystal costs |
| Game rules | `rules.ts` | The game's caps, timers and costs from the save; reference values only until a save carries them |
| Addons | `addons.ts`, `setups.ts`, `setup-ready.ts` | What addons are, sources and freshness, Wizard's Wardrobe setups, and whether a setup's gear is on the character |
| Calendar | `raids.ts` | The calendar of raids and dungeons: the trials, arenas and dungeons to pick from and the search over them, when a run falls, the character going and the Wizard's Wardrobe page it brings, ready or not |
| Everything at once | `understand.ts` | `readCharacter(c, classLines(), abilityLines())` |
| The item index | `item-index.ts`, `db/game-items.ts` | Every item the account holds, by item id, in its place; set profiles |
| Catalog lookups | `db/game-knowledge.ts` | Class → lines; ability → line |

Modules in `src/lib/game/` are pure. They take data and return answers,
with no database access, so they can be tested and later run anywhere,
including a server. Database access lives in `src/lib/db/`.

---

## 6. How to add or change game knowledge

1. **Look first.** Search `src/lib/game/` and `docs/game-model.md`.
2. **Find the source.** Prefer the game: can the addon read it? If not,
   find documentation (see principle 4). Note it.
3. **Write it in the model**, as data plus small pure functions. Put the
   source and anything uncertain in the header comment.
4. **Test it.** Add cases to the matching `*.test.ts` and register new test
   files in `package.json`'s `test` script.
5. **Connect it.** If it describes a character, add it to `readCharacter`
   with its `provenance`. If a page had its own copy, replace the copy.
6. **Document it** in `docs/game-model.md`: what's known, where it comes
   from, what isn't encoded and why.

### When the addon must report something new

- Add the field in Lua with every call guarded. Check that the constants
  exist before comparing.
- Add it to `snapshot/schema.ts` as **optional**, with a comment saying
  which addon version writes it. Old saves must still parse.
- Bump `## Version` and `## AddOnVersion` in the addon's `.txt`.
- Never add work that runs during play, and never touch guild or house
  banks (rules file §3).
- **Say a thing once.** A save's size is how long the game takes to write
  it at logout, and a game closed in that time leaves the file cut short
  (§2). What is the same for every character (the game's lists, names and
  texts) is saved once for the account, and a character carries only what
  is its own. Recipes and motifs are kept that way since Snapshot 0.9.67
  (`sv.recipeBook`, `sv.motifBook`; a character's `recipesKnown`,
  `motifStyles`, `motifsKnown`), which took a real save from 88 to 42 MB;
  `snapshot/shared-books.ts` gives each character its lists back before
  the schema sees the save, so nothing after it changes. When the addon
  changes how stored characters are kept, it checks each one against the
  new form before giving up the old, and leaves alone what does not match.

---

## 7. The interface (Party look)

- Fonts: Marcellus for display, Sora for body. Tokens are on `html.party`
  in `src/app/party.css`.
- **Color means something:**
  - the accent is soft violet;
  - meters are neutral grey;
  - gold only for gold amounts and legendary items;
  - target tiers: violet mandatory, blue extra, slate completionist;
  - Champion Points: green Craft, blue Warfare, red Fitness;
  - crafts: one hue each (`--craft-*`, `tradeskillColor`): steel
    blacksmithing, leather clothing, green woodworking, blue enchanting,
    pink alchemy, orange provisioning, teal jewelry;
  - item quality uses the game's colors (`--q-*` in `src/app/quality.css`,
    shared by every look).
- Follow Atlas's structure for what goes where: account-wide vs
  per-character. Give it character, not just modernization.
- **Easy to read:** little scrolling, one click to what you need, no walls
  of repeated text. Prefer grids and visual tiles.
- **One page, one subject** (owner, December 2026). A page about
  everyone lists everyone and nothing else; what belongs to one character
  opens as that character's own page, reached by a link, with the
  character bar, its tabs and the switcher around it. Never put one
  character's detail under the roster's table on the same sheet. A new
  kind of per-character page is a section in `CHARACTER_SECTIONS`
  (`lib/party/sections.ts`), which the Party, Orrery, Lorebook and Inkwash tabs and
  the module page all read; Atlas gets a page of its own under the
  overview's address, and `lib/party/links.ts` sends that address to the
  section. Inside such a page, a rail down the side navigates its parts
  (the skill lines, the skill points ledger). A character's page keeps the
  view picked on it in its address (which part, which filter, which
  line), and **switching character keeps the page and that view**
  (`useKeptView`, read by every look's character bar and by `[` and `]`);
  changing section drops it. On Skills that view includes **the skill
  picked and the form of it being read** (owner, December 2026: going
  through the roster should show who has what with no more clicks). The
  book writes its pick into the address in place (`skill`, `morph`); a
  skill is kept under its base form's name, because two characters can
  have taken different morphs of it (`lib/skills/pick.ts`). Picking
  another line drops it. The player can turn this off in Settings.
- **A skill says when it is done** (owner, December 2026: a tick on a
  skill that is done, and a mark outside it when the skill and both of its
  morphs are). Done is the save's answer and nothing else
  (`lib/skills/done.ts`): a form is done when the save shows it at its
  last rank, and the game keeps a rank for each of a skill's three forms,
  taken or not. In the skill book each form and each passive carries the
  tick box (`CheckBox`); the skill's row in the list carries the whole
  skill's mark (`HaveMark`: green when all three forms are done, a ring
  filled as far as they are); and the line's heading counts the skills
  done in every form. Purchased stays its own fact beside it.
  **A line says when it is finished** (owner, December 2026: a checkmark
  on finished skill lines, per character). Finished is every active and
  ultimate skill of the line done in every form (`lineFinished`,
  `saveLineDone`). **Passives are not counted** (owner, December 2026:
  "only active skills and their morphs"): a passive has no progress of
  its own, it becomes purchasable as the line's rank rises, so it keeps
  its own tick in the skill book and a line of passives alone carries no
  mark. Finished is another fact than the line's
  own rank: a line at 50 can still have morphs to level. The same
  `HaveMark` stands after the line's rank in a character's list of lines
  (every look's rail, and Atlas's skill book) and in the line's heading,
  and the roster's Skill lines grid puts a small green check in the cell
  of every character who has finished that line
  (`lib/party/skills-done.ts`); the cell's green fill stays what it was,
  the rank against the cap or the target.
  **The player may count the plan into that tick** (owner, 27 December
  2026: a setting, the default staying as above). With the
  `planTicks` on, a line is ticked by the first of these that applies
  (`lineComplete` in `lib/skills/complete.ts`): the plan's extra rank
  reached; else the plan's mandatory rank reached; else, for a line no
  target covers, its last rank reached with every active skill done in
  every form (a line of passives alone: its last rank). Where a plan
  covers the line its skills are not asked for as well. One function
  gives the tick in either way (`lineTick`), and everything that draws
  it reads that (`lib/party/line-ticks.ts` for a character's pages,
  `LineCell.tick` in the grid), so no two places can disagree. The gear
  beside "Skill lines" on a character's Skills page sets it
  (`LineTickSetting`), as does Settings; the grid's legend says which rule
  is on.
- **Three roles are Nirnside's own** (owner, 30 December 2026: "Nirnside
  should have Tank, Healer, Damage Dealer (or DD) as official ranks that
  cannot be deleted, and then we can create subthemes for each"). Every
  install has them (`OFFICIAL_ROLES` in `lib/roles/types.ts`, ensured by
  `lib/db/roles.ts`); they cannot be deleted or renamed, and their colour
  and icon are still the player's to change. A role the player had already
  made under one of their names (Tank; Healer; DPS, DD, Damage) became the
  official one where it stood, with its characters, targets, colour and
  icon kept. Roles of the player's own making stay beside them, as before.
  **Which role a character plays is still the player's word, never the
  game's**: no save says it. A look may draw by it (Aspect does:
  `officialRoleOf`, the first official role given to a character), and
  nothing reads it as the game's state.
- **A role carries the icon its player picks** (owner, December 2026:
  an assortment befitting the game, heavy armor for a tank, dual wield
  swords for a damage dealer, and so on). Roles are the player's own
  labels, so the icon is theirs to choose and says nothing about the
  game. The icons are listed once, by id and group (`lib/roles/icons.ts`:
  Tank, Damage, Healer, Support, Trades and travels, Marks), and **drawn
  for Nirnside** (`components/role-icon.tsx`): line drawings in the ink of
  where they stand, tinted by the role's color. None is the game's
  artwork and none is fetched; a new one is original shapes, and an id
  that has shipped is never renamed. A role's name only suggests one
  (`suggestedRoleIcon`); a role has none until the player picks, and then
  its mark is the icon in place of the color dot (`RoleMark`, `RoleBadge`,
  and `RoleMarks` on every look's roster). Roles are made, colored and
  given icons in one window (`RoleManagerModal`), opened from "Manage
  roles" in any character's role menu.
- **Settings is one place, and it takes the whole window** (owner, 28
  December 2026: the settings were primitive; make them modern like the
  update screen, with an operating system's navigation and animations,
  "maybe even a tiny sound"; and "anything adjustable should be in its
  own category and changeable from there", with "a display next to each
  one to display how it would look"). The page is `/setup` in every look
  (the menu calls it Settings), one page re-exported by each, drawn by
  `components/settings/space.tsx`:
  - **Categories down the side, one adjustable thing a row.** The
    categories and everything in them are listed once, in
    `lib/settings/catalog.ts`: the rail, the search box and a link that
    opens Settings at one thing (`/setup?s=skills#planTicks`) all read
    it. A page lists its own things first, then every yes-or-no choice
    filed under it. **Anything the player can adjust has a row here**,
    also when it can be changed where it shows (the gear on Skills, a
    look's own switcher, Today's list): a new adjustable thing is not
    done until it is in the catalog. Nothing is in two places in
    Settings, and Atlas's older settings window is a link to it.
  - **A yes-or-no choice is a line in `lib/prefs/list.ts`**, with its
    words, what it is until chosen, and its `category`. The answers are
    kept in `meta['preferences']` (`lib/prefs/store.ts`). With a category
    it shows in Settings as a switch with nothing more written; read it
    where it applies.
  - **An example beside the choice**, where there is something to show
    (`components/settings/previews.tsx`), drawn live from the choice.
    Where a rule decides the picture the rule itself is asked: the ticks
    in the Skills example come from `lineTick`. The characters in an
    example are made up, and its caption says so. Each look's small
    window is in that look's real colours (`scripts/settings.test.mjs`
    reads them from the stylesheets).
  - **It wears the look it was opened in.** `settings.css` has no colour
    of its own (the same test holds it to that): only the look's tokens,
    radii and typefaces, so it is glass in Orrery, iron in Lorebook and
    ink on paper in Inkwash. It stands where the page stands, inside
    the look's frame, and covers the window from there; the frame is not
    shown meanwhile, and whatever around the page would pin a fixed box
    to itself (a frame's frosted glass, a page's arrival) lets go while
    Settings is open (`.set-anchor` in `settings.css`). It is **not put
    on the body by a portal**: a node added to the body while the page
    was still being taken over from the server made React throw the page
    away and draw it again, in Atlas, now and then. The server sends
    Settings whole, so nothing flashes. The frame's update button is not
    seen meanwhile, so it is in Settings too (Updates and about).
  - **Motion says where you are**: a highlight that glides between
    categories, a page that comes from below when reached going down the
    list and from above going up, rows a beat apart, switches that
    settle, an example that answers its switch. Inkwash, the still look,
    keeps only the fades; reduced motion stills everything.
  - **Keys, as a console's settings take them**: up and down move
    through the categories, right or Enter goes into the page, left
    comes back, "/" searches, Escape leaves, to the page Settings was
    opened from. The category is kept in the address in place, so
    Settings is one step of the window's history. A control that is
    saving is busy, never disabled: a disabled button drops the
    keyboard's focus.
  - **The sounds are made here** (`lib/settings/sound.ts`): short tones
    from the browser's own synthesizer, no file shipped or fetched and
    nobody's recording. Quiet (a test caps the volume), played only in
    Settings and only in answer to a key or a click, and one switch
    turns them off (`sounds`). On is two notes up and off two notes
    down. They shipped unheard: a sandbox has no ears, so what they
    are like is the owner's to say (`docs/notes.md`).
  - **With nothing read from the game yet, Settings opens on Game and
    addons**, which is where that is mended; a read that fails must not
    stop the page opening (`safe` in the page).
- **What's new, on opening** (owner, 28 December 2026: on login, show
  what came with every update since the player last used Nirnside). The
  entries are the hand-written ones in `data/whats-new.json`, the same
  file the launcher shows the newest five of. A moment after a window
  opens, every look's frame (`WhatsNew`, through `Live`) shows the ones
  above the entry this install saw last, under their days, in one window
  with one button. Its rules (`lib/whats-new/since.ts`):
  - **what was seen is remembered on closing**, not on showing, as the
    key of the newest entry (`meta['whats-new']`, one of the player's own
    settings). A window shut with it still open shows it again;
  - **nothing is new to somebody who has just arrived**: a new install
    is shown nothing and only remembers. An install that already holds an
    account but has never been shown anything gets the newest five, once;
  - an entry seen last that is no longer in the list (long away, or its
    title was mended) falls back to "everything from a later day", never
    the whole list again;
  - it knows no versions: an entry is in the file from the release it
    describes, so "above the one I saw" is "what came since";
  - the player can turn it off (`whatsNew`, in Settings under Updates and
    about), and what comes meanwhile then counts as seen, so turning it
    on again does not pour out a history. The whole list can be read
    there at any time ("Read the list");
  - it never opens over the update screen: the window is about to reload
    and shows it then.
- **The app moves the way Settings moves** (owner, 28 December 2026:
  Settings' animation style for the rest of the app; "I don't mean change
  how Orrery looks, just the animation style and how smooth it feels").
  One mover in every frame (`Motion` in `components/motion.tsx`, through
  `Live`; the rule and the timings in `lib/ui/motion.ts`, which a test
  holds to Settings' own):
  - **the highlight glides.** In every menu and row of tabs the mark on
    the current link flies from the link that had it to the one that has
    it now. What flies is a copy of the link's own box with nothing in it,
    so the look's rules draw it; the link puts its own mark away for the
    flight and has it back when the copy lands;
  - **the page arrives from the side moved towards**: down a menu, from
    below; up it, from above; along a row of tabs, from that side; nowhere
    a menu shows (another character on the same tab), it rises. Its blocks
    come a beat apart. A menu that was there before and leads where it
    led stays put with what stands above it, so a character's bar and
    tabs do not arrive again with every tab;
  - **a choice glides too** (owner, 28 December 2026: "do the chips and
    switches"). Where one of a set is on and another takes its place (a
    table's filter chips, Today and Zones, the row picked in a list of
    skills) the mark flies between them the same way. Nothing changes
    address there, so the page is watched for it: in one change, one
    thing stops being the pressed, selected, checked or current one and
    another near it starts. A switch that stands alone does not glide:
    there is nowhere to come from;
  - **it is told nothing by the looks.** A menu is a `nav` with an
    `aria-label`, its current link the one with `aria-current="page"`, and
    the page is what stands in `[data-arrive]` in the frame. A new row of
    tabs joins in by being written that way. **A chosen option says that
    it is chosen** (`aria-pressed` on a button, `aria-selected` on a tab,
    `aria-current="true"` on a link that picks a view): that is what a
    screen reader is told and what the mover watches, so a set of chips
    drawn with a colour alone neither glides nor speaks;
  - **windows and menus open and close the same way everywhere**
    (`motion.css`): a window (`Modal`) and the search rise into place, a
    side panel (`Sheet`) slides in, and what drops open under a button
    comes down a little (`nirn-drop`, and any menu or list of choices).
    **Whatever closes one, it goes out with motion** (owner, 28 December
    2026: "do the side panels thingy"): its cross, Escape, the page behind
    it, a button inside it or a save that went through. Nothing is asked
    of any of them: when the thing leaves the page, a copy of it as it
    stood is left for a sixth of a second, marked as leaving, and plays
    the way out (`useLeaving`, `lib/ui/leave.ts`). The copy can be neither
    clicked nor focused;
  - **nothing looks different at rest, and nothing is held afterwards.**
    `motion.css` has no colour, size or type of its own; every animation
    lets go of its element when it ends, and a block moves by `translate`
    so its own transform is kept. No page is drawn anew to be animated:
    the templates that did that are gone, and a redraw in place, a filter
    or a sort is not an arrival;
  - **still where stillness is asked for**: nothing moves with reduced
    motion; Inkwash keeps one short fade; Settings keeps its own way in;
    the first page of a window is simply there. Nobody waits for it: the
    last block has begun within a third of a second.
- **The gallery is one library with many places** (owner, 29 December
  2026: a dedicated space for each character and each house, a general
  gallery of the whole account, "a whole professional gallery system for
  proper personalization"; private now, built to be shared later). Its
  rules are in `lib/gallery/rules.ts`:
  - **a picture is the account's, once.** It is *placed* in any number of
    spaces (`gallery_places`: a character's, a house's; an album the
    player names is the next kind). The general gallery is **the wall**:
    every picture whose "show on the wall" is on. So what is added to one
    character is on the wall too, with no copy, and taking a picture out
    of a space does not delete it. The same file given twice is one
    picture, only placed again (its fingerprint decides);
  - **a picture carries** the player's caption, the day it was taken (a
    screenshot is named by its moment; any other file says when it was
    last changed), a star, and the wall switch. **A space has** a cover
    picture, which is one of its own, and its own order;
  - **one component draws every gallery** (`components/gallery/gallery.tsx`):
    the wall (`/gallery`, one page re-exported by every look, in every
    menu and on Aether's map), a character's space (the "Gallery" section
    of a character, a line in `CHARACTER_SECTIONS`; `/characters/[id]/gallery`
    in Atlas) and a house's (`/houses/[id]`, and the window `GalleryLink`
    opens). Chips for all, starred and off the wall; whose pictures; the
    order (newest, oldest, starred first, and in a space the player's
    own, set by dragging). A picture opens large over the whole window:
    arrows step, Space plays a slideshow, S stars, and everything about it
    is said at the side, where it is also placed elsewhere, made a cover,
    or deleted (in two steps: it is for good);
  - **the browser makes each picture's small copy** for the wall when the
    picture is added, because the app ships nothing that can resize an
    image (`sharp` is left out of the bundle). A picture that has none
    gets one the first time it is seen. The picture itself is kept as it
    was given, byte for byte;
  - **the files stand beside the database** (`data/gallery/`), are served
    only as what the library says they are, and never leave the computer.
    The old limit of twenty a gallery is gone; one picture may be 40 MB
    (a 4K screenshot);
  - what comes next, in order, is in `docs/notes.md`: picking from the
    game's own Screenshots folder (the owner said yes to Nirnside reading
    it; it is not built yet), covers around the app, albums, and
    screenshots that sort themselves by who was played.
- **A yes or no is a tick box, after the name** (owner, December 2026).
  In a list of things that are done or not (a dungeon's quest, a skyshard,
  a daily), the name comes first and the box stands after it at the row's
  end: ticked green is done, empty is not, dashed is "no save says". One
  component draws it (`CheckBox`, `src/components/check-box.tsx`).
  Progress that comes in parts (17 of 18) is `HaveMark`'s ring.
- **Every table sorts like a spreadsheet.** Click a column header to sort
  by it, again to reverse, a third time to go back to the page's own order;
  blanks stay at the bottom. Use `SortableTable` (server or client pages) or
  `SortHeader` with `useSort` (client boards). A figure sits under its own
  column's header, never at the edge where it reads as the next column's.
- **Every table filters the same way.** Give a `SortableTable`'s rows
  `tags` and the table `filters`, and a row of chips above it picks
  between them (one at a time, with counts; a filter no row is under is
  not offered). Any table with ten rows or more also gets a search box
  over its rows' text. A client board that keeps its own rows draws the
  same bar (`FilterBar`); lists that are not tables (cards) offer the same
  chips as links. The filters themselves are defined once, beside the
  data they describe (`COMPANION_FILTERS`, `ROSTER_FILTERS`), and a list's
  own order puts what still needs doing first.
- **The Library says what you have.** One mark everywhere (`HaveMark`): a
  filled green check is had, a ring filled part-way is in progress, an
  empty ring is not had, a dotted ring is "no save says". Each page
  groups things the way the game does, heads every group with "x of y",
  and offers the same have and missing chips (`haveFilters`); the front
  page counts each part (`libraryTallies`). "Have" is always the game's
  answer (pieces in the set collection, a line a character discovered, a
  script a character knows), never a guess. What each character has for
  themselves is never shown as the account's: **scribing is each
  character's own** (`game/scribing.ts`), so the Scribing page says how
  many characters know a script and who, can be read for one picked
  character, and counts a combination only for a character who has the
  grimoire and all of its scripts. Clicking a script or the grimoire
  opens its window (owner, December 2026; `ScribingWindow`): what it does
  in the game's words, then every character against it, **those who do
  not have it first** (`standings`), each with the tick box after the
  name. A script is put into the combination from that window.
- **Collections is the account; the Library is the game.** Collections
  shows the player's own Collections window as the game does: the set
  collection, outfit styles, collectibles (what the game hides until
  owned stays hidden) and the houses owned, unlocked first. The Library
  shows everything a scan read, with what the account has marked on it,
  the hidden-until-owned collectibles included. A thing with a page in
  both is one component given a different scope (`CollectiblesSection`'s
  `everything`, `OutfitBook`), never two copies.
- **Sort as the game sorts, and gather the strays.** Categories and
  sub-categories keep the game's index order; inside one, unlocked first,
  then the game's sort order, then name. Sub-categories holding a single
  thing are gathered into one group at the end (`foldSingles`), each tile
  saying where it is from.
- **Outfit styles are a book of icons** (`OutfitBook`): Armor Styles and
  Weapon Styles down the side with their slots, the chosen slot as a grid
  under the game's headings (Light, Medium, Heavy, Undaunted, Signature;
  Axe, Sword…). Pointing at an icon names it in the bar above the grid;
  clicking lights it and keeps it there.
- **Everything fits its space.** No table or panel scrolls sideways or
  cuts its text at any window width from 1180px up. When a grid has more
  characters than lines, put the characters down the side. A wide table
  drops its least-needed columns in a narrow window (as the Library's
  Houses table does) and keeps them in the row's title.
- **The Planner is a progression board** (owner, December 2026: it must
  feel alive, show the whole account at once, and tell reaching the goal
  from reaching the preferred goal). A target can ask for two ranks,
  mandatory and an extra one above it, and every (character, target) is a
  step in one of five states: short, mandatory reached with extra to go,
  complete, not discovered, no save (`lib/goals/standing.ts`). Four views
  of the same plan (`components/targets/`):
  - *Standings* first: the account's two gauges, **Almost there** (steps a
    short push finishes), **Level-ups** (ranks that rose between saves),
    and every character ranked, with a pip for each target;
  - *The plan*: the targets themselves, by who they are for and then as
    the game's Skills window groups lines. A target that asks for a line's
    last rank is a chip; one that asks for less, or for an extra rank, is
    a tile showing the span of the line it asks for;
  - *By target*: who stands where on each line, and who is short, by name;
  - *Grid*: the cell-by-cell table, for changing a target.

  One bar draws a step everywhere (`ThresholdBar`): it fills in the
  mandatory color up to a solid mark, then in the extra color up to a
  dashed mark, and turns green when nothing is left. Clicking a character
  opens a window with all of their steps; a character's Skills rail draws
  the same bar on the lines a target covers. Never call a step done at
  the mandatory rank while an extra rank is still ahead.

  **Ability targets are picked as the game's Skills window lays a line
  out** (owner, December 2026: icons, easy to work with, select all).
  Under *Edit targets → Abilities* a line opens as a board
  (`AbilityBoard`, laid out by `abilityBoard` in `lib/goals/ability-board.ts`):
  Ultimate, Active and Passive, each skill a row of its first form and
  its two morphs, every tile an icon with a tick. Tick any number, or all
  of a group or of the line, and set one target for everything ticked
  (who, reached when, priority); doing it again changes those targets
  rather than doubling them (`setGoal`). Its rules:
  - **Reached when** is the player's choice per target: *it is purchased*
    or *it is at its last rank*. A target keeps that as a rank (1 and 0),
    so nothing about ranks is encoded;
  - **a skill's first tile is the skill in any form.** A character who
    took a morph has the skill, so a target on the first form is met by a
    morph of it (`matchAbility`); a target on a morph is that morph only.
    "All" ticks first forms and passives, never both morphs of a skill: a
    character can have one, and a plan must be one somebody can finish;
  - **not purchased is said as that** (`notPurchased`, `stepWhere`),
    everywhere a step is named, and is never "one rank to go". A rank the
    game remembers on an ability that is not purchased (a respec keeps
    it) is not progress and is not shown as any;
  - **"Who" is only who can have it.** For a class's line or ability the
    editor offers that class alone (and says so), never the other
    classes. The editor belongs to what is listed beside it: opening
    another tab or another line closes it (`onBrowse`), so one line's
    "Who" is never read as another's (owner, December 2026).
- **The plan in the game** (owner, December 2026: a target set here
  should show in the game's own interface, mandatory and extra in their
  own colors, both where both are set; and nothing may spoil the
  interface for anyone). `PlanMarks.lua` in the Snapshot addon draws this
  character's targets in the Skills window, held against the rank the
  game gives at that moment (a plan beside the state, principle 7):
  - *keyboard, the selected line's header:* **the plan's own bar, under
    the game's** (owner, December 2026: it should be on the bar, not small
    at the side). The game's bar is only the way to the next rank, so a
    target has no true place on it; the plan's bar is the whole line, from
    0 to its last rank, drawn as the Planner's `ThresholdBar` draws a
    step: filled in violet up to a solid mark at the mandatory rank, in
    blue from there towards a broken mark at the extra rank, green once
    nothing is left. Its key stands to the right, "Mandatory 4" and
    "Extra 7", each green with a tick once reached. The line's last rank
    comes with the plan (the third number of a line in `Plan.lua`);
  - *gamepad:* the same bar under the bar in the selected line's footer,
    and its key in one line above;
  - *the lists of lines are left alone*, keyboard and gamepad. The
    keyboard's list carried small numbers left of each name at first; the
    owner saw them beside the bar and wanted the bar alone (December
    2026). Do not bring them back.

  Its rules are in the file's header and in the rules file (§4): labels of
  its own only, `SecurePostHook` only, everything in `pcall`, put away in
  combat, nothing with the window closed, no hook and no control without a
  plan for this character. **Off until the player types `/nirnplan`**; the
  Planner says so once the game has the plan. **`/nirnplan check`** says
  in one line of chat what is loaded and drawn and the last mistake it
  caught: nobody can watch this file run but the player, so that line is
  how a fault is found. Whatever it draws that is not text says where it
  stands in the game's drawing order (layer and level). **It does not
  count on being the only addon in the window**: the header is followed
  through the game's global function that fills it
  (`ZO_SkillLineInfo_Keyboard_Refresh`), the window's opening through its
  scene's callback, and the window's own functions only as a third way,
  because another addon's function put on the window itself is called in
  place of anything hooked on its class afterwards. Where each mark stands was
  worked out from the game's interface files (cited in the header) and
  run against stand-ins (`scripts/addon-checks/plan-marks.lua`); a change
  to it is checked the same way and then seen in the game before the
  default is ever turned on. The owner has seen the keyboard's bar in the
  game (0.9.71); the gamepad's has not been seen by anyone.
- **The plan reads the same on every page** (owner, December 2026: the
  plan must be connected to the roster). One loader reads it
  (`loadPlan`, and `characterPlan` for one character, in
  `lib/party/plan.ts`), and nothing else works out who has met what:
  - the roster's **Plan** view is a card a character (`PlanCards`): their
    tallies, then what is left to mandatory, to extra, not discovered and
    done. The older **Skill lines** grid stays beside it for every line,
    targeted or not, and for setting a target cell by cell; its green
    means every rank asked for, and a cell at mandatory with extra ahead
    is tinted in the extra color;
  - a character's Overview shows the same body (`CharacterPlan`, one
    component for Party, Orrery, Lorebook and Inkwash), then the
    unfinished lines no target covers;
  - the front pages' counts are the same tallies (`planProgress`).
- **Grids light where you are.** In a grid with characters across and
  lines down, hovering a cell lights its row and column (`data-crosshair`
  on the table; `useCrosshair` in every shell, `crosshair.css`).
- **The hovered item** (anything with a skill or set card: `.nirn-tip-target`)
  gets a soft fill and one hairline inside its own box, never a ring that a
  clipping list could cut. Add `nirn-tip-room` where the content starts at
  the box's very edge and the container has padding to spare.
- Atlas links are mapped to Party pages by the shell (`toPartyHref`).

### The Orrery look

Orrery (`src/app/(orrery)/orrery`, `src/components/orrery`, `src/app/orrery.css`)
takes time as its axis: in the Elder Scrolls the sky is where the game keeps
its clocks (the Mundus stones and Champion constellations are stars).

- The home is a 24-hour **sky dial** (`sky-dial.tsx`): the daily reset at
  the top, time clockwise, the day so far as a brighter arc, "now" as a
  hand. Moments to come sit on the ring where they will happen; characters
  sit on an inner ring where they last saved. Every dot is a link with a
  title, so it works with no script.
- What's in motion comes from one pure, tested model, `lib/orrery/events.ts`
  (`readSky`): research finishing, riding lessons opening, buffs running
  out, the reset, each counted from the character's last save (principle
  6). A timer that passed while logged out is "ready", never negative.
  `motionCharacters()` (lib/party/data.ts) loads only those fields.
- Deep indigo night, not black: a fixed sky with a horizon glow and a still
  star field, panes of frosted glass. Starlight is the accent (what you can
  act on), aurora is ready or done, ember is danger, gold is only gold.
  Outfit, a geometric sans, for names, pane titles and figures, Figtree to
  read. (Outfit replaced Bodoni Moda in December 2026, when the owner
  asked for a better face; Bodoni's hairlines broke up on the dark sky.) Beyond what every look does when a page changes (§7, "The app moves the way Settings moves"), the one orchestrated motion is the dial drawing itself, once, when
  the window opens, in under a second; coming back to the page shows it
  at once (owner, December 2026: everything in an instant; `LiveSkyDial`
  marks the document). Reduced motion turns it off.
- Sections live in a floating dock at the foot of the window; a strip of
  readouts (reset, last save, account) runs across the top. Character
  pages show the roster as a constellation of crests (`[` and `]` step
  along), their Champion Points as a ring by discipline.
- Addresses mirror Party's under `/orrery`; `toOrreryHref` maps Atlas and
  Party links. The deep tools (inventory, Library, Planner, Settings, Craft, a
  character's sub-pages) are Party's pages, re-exported in the Orrery frame.

### The Lorebook look

Lorebook (`src/app/(lorebook)/lorebook`, `src/components/lorebook`,
`src/app/lorebook.css`) is the look in the game's own register: dark high
fantasy, not a historical manuscript. It gathers what the other looks
introduced. Dark only (torchlit).

- **Materials.** A hall of dark stone (`.lore-hall`), an iron frame, panels
  as iron plates with a bronze bracket at each corner (`.lore-panel`, one
  SVG border image), dividers that fade out. Radii are squared for every
  shared board. **Parchment** is kept for what you read as a book: the
  Library sits on `.lore-parchment`, which re-scopes the tokens so anything
  inside is ink on vellum without knowing it.
- **Bronze and gold are different things** (owner, November 2026: bronze
  trim allowed in this look). Bronze (`--bronze*`, muted and brown) is the
  frame's metal and the accent: trim, rules, what is selected. Coin gold
  (`--gold`, bright yellow) is still only gold amounts and legendary items.
  Green is ready, red is danger only, steel is information.
- **Type.** Cinzel (Roman inscriptional capitals) for titles, set in
  capitals with wide tracking; Sofia Sans Semi Condensed to read.
- **Banners.** Every character hangs under their alliance's war banner: the
  alliance color (`ALLIANCE_ACCENT`) as swallow-tailed cloth on a bronze
  rod, their class crest on it (`Banner`).
- **Ornament is drawn for Nirnside** (the lozenge rule, the brackets, the
  banner). Never copy ZeniMax's logo or artwork; the crests and item icons
  are the game's own, read from the player's install as everywhere else.
- **The frame** (sidebar): search, the chapters (a bronze lozenge and a low
  glow on the current one, like the game's menus), the whole company one
  click away with a filter, and two counts on every page (timers that ran
  out, research slots idle). A trail across the top says where you are,
  with the reset countdown and last save. Character pages have tabs,
  previous and next character links, and `[` / `]`.
- The first page leads with **Needs your hand** (what's ready, idle
  research, dailies left, most urgent first) and **The day ahead**, Orrery's
  model (`readSky`) ruled flat as a line from reset to reset (`day-line.tsx`).

### The Inkwash look

Inkwash (`src/app/(inkwash)/inkwash`, `src/components/inkwash`,
`src/app/inkwash.css`) has a different purpose from the other looks
(owner, December 2026): whatever is on the page, it should be easy to look
at for a long time, for as many eyes as possible, and a pleasure besides.
The stylesheet's header gives each rule with its source; in short:

- **An ink painting.** The interface is ink on paper by day and chalk on
  a dark sheet by night, and has no color of its own. **The accent is the
  ink itself**: what is selected is shown by ink and weight, never by a
  hue. Color appears only where it means something (done, danger, a
  timer, gold, an item's quality, a class). The one hue that means
  nothing, **indigo**, is kept for the pictures: the scenes are printed
  in indigo washes and a graded wash of sky stands at the top of every
  page. The Nirnside mark is the painting's seal.
- **Light and dark, both.** No one polarity suits every eye, so the look
  follows the computer's setting until the player picks (`ModeSwitch`:
  Light, Auto, Dark). The choice is a cookie (`lib/inkwash/mode.ts`), so
  the server draws the right mode and nothing flashes; on Auto a line in
  the page's head settles it before the first paint.
- **The palette is held to numbers by a test**
  (`lib/inkwash/palette.test.ts` reads the stylesheet): no pure black or
  white; body text between 10:1 and 14:1 and at least APCA Lc 75 on every
  ground; quieter text at least 4.5:1; every color that speaks at least
  4.5:1 on every ground; the signals at one lightness; the grounds free of
  color; nothing saturated on the dark ground. Change a color and the
  test says whether it still holds.
- **Never color alone.** Done, not done and unknown differ in shape (the
  tick box); the signal hues are bluish green, vermilion and blue, which
  stay apart for every kind of color vision.
- **Type.** Atkinson Hyperlegible Next for everything, made with the
  Braille Institute so that no letter or figure is mistaken for another
  (its zero is slashed on purpose). Figures are tabular everywhere.
- **Still.** No pattern lies under text, the scene behind a heading is
  fainter than in the other looks, and a new page settles in with one
  short fade.
- **The frame.** A rail down the side that always names every section,
  with a brush stroke beside where you are; a quiet strip across the top
  with where you are, the reset, the last save, the light and dark switch
  and the look menu. The first page is the whole account at a glance:
  what waits for you, what is coming, then **every section as a plate**
  with its scene and one line of where it stands.
- Every other page is Party's or Atlas's, re-exported in the Inkwash
  frame; `toInkwashHref` maps links. Class and alliance colors are given
  as ink for paper through `--class-*` and `--alliance-*`, which
  `classColor` and `ALLIANCE_ACCENT` read with the game's hue as the
  fallback, so the other looks are unchanged.

### The Aether look

Aether (`src/app/(aether)/aether`, `src/components/aether`,
`src/lib/aether`, `src/app/aether.css`) is the look that is felt in the
moving (owner, 28 December 2026). He asked for a look that "feels like a
super modern OS"; a desktop with a dock was drawn first and sent back:
"when I said OS I don't mean the look, more so the feel when navigating
stuff". Of zooming in and out, one big map and a stack of cards he took
all three ("Mix them, go wild") and had the look started over around that.
**Do not bring the desktop back**: no dock, no windows with title bars.

- **One space, no menu.** Every address is a *place* with a depth
  (`lib/aether/places.ts`): 0 is **the map**, every part of Nirnside as a
  tile with one live glance at it (`map.tsx`, drawn by the layout and kept
  mounted under everything, so coming back to it is at once); 1 is a part;
  2 something inside a part (a character, the Library's sets); 3 something
  inside that. A character is one place whatever tab of theirs is open.
  Whatever is open is a **card** over the map.
- **No tile is empty** (owner, 29 December 2026: "a tiny icon on top left,
  while the actual block itself is empty"). A tile is its sign and name,
  the one figure it says first, then a line for each further thing worth
  knowing (the purse under the gold, who has research slots idle, the
  runs after the next one), and the part's own scene (`components/art`)
  faint in its foot, in the part's colour. Everything on it is a read the
  app already has and remembers. Lines that do not fit a small window are
  left out whole, never cut through (`.aether-lines` wraps them out of
  sight). A new part gets a tile with all three.
- **The two places alone decide the move** (`moveBetween`), whatever
  caused it, a click, a key, the search or the browser's back. That is
  what makes it one space: the same two places always move the same way.
  - *open*: the camera dives into the map at the tile clicked and the
    place grows out of that tile;
  - *close*: the place shrinks back into its tile and the map comes back
    around it;
  - *push* and *pop*: the same, one level down, into and out of the row or
    crest that was clicked;
  - *glide*: a neighbour (the next part, the next character) comes in from
    the side it stands on;
  - *leap*: anywhere else (the search, a link across parts);
  - *stay*: a tab or a view inside the same place. Nothing flies, and the
    app's own page arrival runs as in every look.
- **It answers in the frame of the click** (`engine.ts`, plain DOM outside
  React). At the click the page that is there is copied as it stands (a
  *still*, as `lib/ui/leave.ts` copies a closing window) and a card for the
  place asked for takes off at once: its still from the last visit, or its
  *face* (the empty card with its name where the heading will stand) when
  it has not been seen. When the page has come and the flight has landed,
  the card fades into the real page, scrolled where the still was. So a
  place you come back to is where you left it, its lists too. A move nobody announced has
  no still to fly: the real page arrives in the direction of its move.
- **The cards.** The places opened lately (eight at most, each once,
  remembered for the session) are cards. The cards button in the strip or
  the key left of 1 fans them out (`fan.tsx`), each showing its still;
  the one chosen grows from where it lies; Delete puts one away.
- **The ways around**, all of them also on the screen: the *trail* above a
  card names every place it lies on and comes back out to it; a part's
  neighbours peek in at the card's sides; Escape comes out one level; M is
  the map; Ctrl with an arrow glides to a neighbour; `[` and `]` step
  characters; on the map the arrows step from tile to tile and a tile
  leans towards the pointer.
- **What the engine holds to** (its header says why):
  - **nothing is held at rest.** A still is `inert` and hidden from a
    screen reader and lives only for a flight or in the fan; the real card
    carries no transform, filter or containment (`sheet.test.ts` holds the
    stylesheet to that), so a window, a menu or Settings inside it stands
    where it should;
  - **a flight is a transform and an opacity, and nothing else** (owner,
    29 December 2026: "optimize performance and animations"). Those two
    the browser moves on its compositor, off the thread the page is built
    on, so a flight stays smooth while the page it flies to is being
    built. A card is cropped to the thing it grows out of by two boxes,
    an outer one that cuts and an inner one that undoes the squeeze
    (`growFrames`), not by a clip path, which was painted again every
    frame; where a thing turns about is set on the thing, never in a
    frame; the map is drawn once and only moved (`will-change`) while the
    camera dives. `flight.test.ts` and `sheet.test.ts` hold all of this;
  - **the real page is drawn under the card before the card fades**, so
    the work of drawing a whole page happens behind a picture that stands
    still;
  - **only what is seen is copied.** A still leaves out what lies below
    the card's foot, so a table of two thousand rows costs its forty in
    view and a click never stalls on a copy. Past `STILL_LIMIT` elements
    in view the place's face flies instead;
  - **nothing moves at rest.** The field stands still, and a new place's
    light fades in over the last one's (an opacity): no animation in the
    stylesheet runs forever but the line on a face that is waiting;
  - **a flight cannot strand the window.** One whose page never comes is
    put away after eight seconds, and `NavWait` loads the address;
  - reduced motion: no flights, no leaning tiles, no drifting field.
    Settings keeps its own way in, so nothing flies to or from it;
  - a link that must not start a flight (it opens a window, not a page)
    stands in `data-no-flight`.
- **The app's own arrival stands back** when the card itself moved: the
  shell marks the page `data-arrive-hold` and `Motion` leaves it alone.
- **The look is quiet on purpose**: plain, solid plates on a field of soft
  light that takes the colour of where you are. Nothing is frosted (that is
  Orrery). Each part has a colour of its own (`.aether-app-…`), a place's
  sign only (its chip, its tile's wash, the field); none is gold, and it
  says nothing about the game. Red Hat Display for names, titles and
  figures, Red Hat Text to read (SIL Open Font License, bundled).
- **Light and dark, both**, as Inkwash: the computer's setting until the
  player picks (`AetherModeSwitch`, a cookie, `lib/aether/mode.ts`), drawn
  by the server. `sheet.test.ts` holds every text colour to 4.5:1 on every
  ground in both.
- **The frame serves two looks**: Aether, and Prism ("The Prism look"),
  which is this frame at its own addresses with Aspect's stage on a
  character's card. With nothing said, the shell, the map and the engine
  are Aether's, exactly as they were.
- The pages inside the cards are Party's and Atlas's, re-exported;
  `toAetherHref` maps links. Checking a change to the flights takes a
  browser: nothing in `npm test` sees a card fly (`docs/notes.md`).

### The Prism look

Prism (`src/app/(prism)/prism`, `src/components/prism`, `src/lib/prism`,
`src/app/prism.css`) is Aether and Aspect as one (owner, 30 December 2026,
with both in front of him: "we should hybridize the Aether with the
Aspect. Where we keep Aspect's special effects for characters, on Aether's
App like experience … make it as a fourth thingy, rather than replacing
any, so we have leeway to change or cancel").

- **It has almost nothing of its own, on purpose.** Prism is:
  - *Aether, whole*: the map under everything, the cards, the flights,
    the trail and the fan. The same shell, map and engine, told which look
    they are in (`look="prism"`, `AetherMap root`); a place's key carries
    its look's first address, so one set of rules serves both
    (`SPACE_ROOTS`, `mapOf`, `isSettings` in `lib/aether/places.ts`). The
    document carries both names (`aether prism`), so every rule of
    `aether.css` holds;
  - *Aspect's stage on a character's card*: the same component
    (`AspectStage`, given Prism's root by `components/prism/stage.tsx`),
    the same pictures (`aspect-fx.css`) and the same stage sheet
    (`aspect-stage.css`, which takes each frame's measures as variables:
    `--stage-top`, `--stage-side`, `--stage-above`, `--stage-screen`).
    What the stage needs from the look around it comes through one
    provider (`AspectFrameProvider` in `components/aspect/frame.tsx`).

  `prism.css` is only where the two meet, and every rule in it is under
  `html.prism`. **To cancel Prism**, take out its three folders, that
  file, and its lines in `lib/looks.ts`, `lib/prefs/list.ts`,
  `next.config.ts` and Settings' small window: Aether and Aspect lose
  nothing. **A change to Aether's frame or engine, or to Aspect's stage,
  is a change to Prism too**, and is checked in both.
- **Where they meet:**
  - a character's card is darker than Aether's other cards
    (`--stage-ground`): a class's light needs the dark. The part's scene
    stands back there, where the picture is;
  - the field behind a character's card, and that card's face in flight,
    take the class's light (the shell's `lights`, the engine's optional
    `light`), where Aether's take the Roster's colour;
  - the stage is its own layer order on a card (`isolation`), so what the
    picture puts behind the page is above the card's ground. That holds
    nothing: no transform, filter or containment;
  - **the picture waits for the card to land**: while a flight is on its
    entrance is paused, so it plays where it can be seen. A card in flight
    or in the fan is a still, and Aether stills every animation in one, so
    it shows the picture as drawn;
  - one typeface more than Aether, for one thing: Cinzel for the name on
    the stage.
- **Dark only**, as Aspect: Aether's night, with no light and dark
  switch. Its cards are remembered apart from Aether's
  (`nirnside:prism-cards`).
- The rules of both looks apply as they stand ("The Aether look", "The
  Aspect look"). `lib/prism/sheet.test.ts` holds the meeting to the
  above, and holds Aether to being as it was with nothing new asked of it.
  Checking it takes a browser, as for Aether's flights.

### The Aspect look

Aspect (`src/app/(aspect)/aspect`, `src/components/aspect`,
`src/lib/aspect`, `src/app/aspect.css`, `src/app/aspect-fx.css`) shows
every character in their class's and role's own light (owner, 30 December
2026, having sent Pulsar back: "something futuristic, sleek, but stick to
the ESO theme somehow … we enter Templar screen, it gives me cool Templar
animations, suitable for ESO, likewise for other classes"). He chose it
from a prototype, asked for each class to be true to what it does in the
game, then for three pictures a class, one for each of Nirnside's own
roles (§7, "Three roles are Nirnside's own").

- **A character's page is a stage** (`AspectStage` in `character-bar.tsx`):
  their emblem in a ring, their class and role, their name large, and
  around it what that class does in that role. The character's pages are
  tabs under it, and the page itself follows. The twenty-one pictures,
  each after abilities players of that class and role really use:

  | Class | Damage Dealer | Tank | Healer |
  | --- | --- | --- | --- |
  | Templar | jabs, a blazing spear, the sigil and the beam of light | a sun shield and a ring of fire about them, a rune on the ground | wide circles of light on the ground, light falling |
  | Dragonknight | the lash of flame, a fist of stone, a standard planted where they stand, its ring about them | wings, talons from the ground, a chain | cracked earth, a shell of stone, ash |
  | Sorcerer | lightning, bound daggers, a crystal, a pool of storm | a field of negation, a hexagon ward | a winged summon and its tethers |
  | Nightblade | crossed strikes, a mark, a spectral bow and its arrow | a dome of shadow, smoke, an after-image | siphoning strands, a path of dark |
  | Warden | a bear, a diving bird, a netch, a fissure of ice | frost, ice crystals, a slab of ice, sleet | a vine, a lotus, mushrooms, a grove |
  | Necromancer | a flaming skull, a running skeleton, a colossus' hand | a scythe, bone, a totem | tethers, wisps, a hooded spirit |
  | Arcanist | a tome and its pages, an eye, the beam, tentacles | tentacles, runes, a ward | a cascade, spinning blades of light, two gates |

- **The class is the save's; the role is the player's word.** The class
  is what the character's save names (`aspectClass`), whatever lines they
  have subclassed into. The role is the first of Nirnside's three the
  player gave them (`officialRoleOf`); with none, the class alone is
  drawn. No save says what role a character plays, and the look never
  pretends one does (principle 7).
- **The stage stands in two frames**: here on the open night, and in
  Prism on one of Aether's cards ("The Prism look"). So its sheet is its
  own file (`aspect-stage.css`), with each frame's measures as variables,
  and what it needs from the frame comes through `AspectFrameProvider`.
- **Where the pictures live.** `components/aspect/fx-data.ts` holds one
  string of markup a class with every role's picture in groups (`data-l`
  says which roles a group is for), and `aspect-fx.css` styles them. Both
  were written out once from the prototype the owner chose from and are
  edited by hand from now on. Everything is under `.afx` and every
  animation is named `afx-…`, so nothing there can touch the app. A
  picture is placed from the emblem's centre (`--ex`, `--ey`), which is
  why the hero's geometry in `aspect.css` is fixed numbers.
- **Its rules** (`lib/aspect/sheet.test.ts` and `classes.test.ts` hold the
  stylesheets and the markup to them):
  - **drawn for Nirnside**, after what a class does in the game: plain
    shapes. None of the game's artwork, class icons or ability icons, and
    the Arcanist's runes are invented marks, not the game's glyphs. The
    markup carries no script, link or fetched picture;
  - **the effects never take a click and never cover a window.** They are
    a layer beside the page that takes no pointer. Most are behind the
    page; the few marked `over` (embers, motes) pass in front of it and
    stay under the strip, every window, every menu and Settings;
  - **they are the first screen of a character's page and no more**, and
    scroll away with it: a long table is read on plain night;
  - **nothing around the page holds it**: no transform, filter,
    containment or layer order on the frame, the stage or the page. One
    thing is frosted, the strip, and it stands beside the page;
  - **a class's light is that class's sign and nothing else.** It lights
    the stage, the hero, the tabs under it and a crest on the first page.
    The interface's own accent is starlight everywhere. The Templar's
    light is sunlight, which is why it is kept to the picture: gold is
    still only gold amounts and legendary items;
  - **the entrance plays when the character or their role changes**, not
    for every tab (the layer is keyed by both);
  - reduced motion: every effect stands still, as drawn. The player can
    also turn off the drifting ones (`aspectAmbient`, in Settings under
    Look and feel).
- **A curse has its own marks, on the emblem's ring** (owner, 30 December
  2026: "a vamp animation and a werewolf animation somewhere as well,
  that doesn't interfere with any of the themes"). A vampire's ring
  has fangs at its head, is ringed in blood that runs from its foot,
  glows with a slow heartbeat, and lets bats go: a burst with the
  entrance, then a few among the drifting effects. It is loud on purpose
  (owner, same day, of the first, a thin crescent: "not enough of an
  indicator for vamp"). A werewolf's has a moon behind it with a wolf
  howling against it, its call going out in rings, and claw marks across
  it. He asked for a wolf as well as claws and moon, and sent back the
  first ("it looks like it has an ant eater"), so it was drawn again as a
  head should be: a thick muzzle with a fang, the jaw open, an ear up, a
  lit eye, a mane. It is Nirnside's own drawing (`AspectCurse` in `character-bar.tsx`, `.afx-curse` at the
  foot of `aspect-fx.css`). The curse is also said in words beside the
  class, with a vampire's stage where the save shows one
  (`vampireWords`). The blood stops short of the rule under the hero:
  nothing of a curse hangs over the tabs. **Every picture drawn for a
  character works with both curses** (owner, same day: "they all should
  work with werewolf and vampire"): whatever is drawn now or later, for a
  class, a role or a mix of skill lines, leaves the ring and the sky at
  its shoulder to the curse's marks. The ring is the one place every class and role shares
  and no picture fills, so the marks sit with all twenty-one. Whether a
  character is cursed is the save's answer (their Vampire or Werewolf
  line), unlike the role, which is the player's word.
- **A character who plays borrowed skill lines is drawn as the player
  chooses** (owner, 30 December 2026: "we should have both options to
  select from. Original (which is current version, absolutely fantastic),
  and the new one"; then a third, "just having icons to represent the
  skill lines", and "most importantly … a setting to turn this effect
  off"). Settings has it as one choice of three ("Borrowed skill lines",
  under Look and feel; two switches underneath, `linesSigns` and
  `linesDesign`, read by `linesShown`):
  - *Class picture*: their class and role as above, whatever lines they
    play. This is what nobody choosing gives, and it is "off".
  - *With line signs*: the class's picture untouched, and their three
    lines named under their name by small signs (`LineSigns`), the leading
    line first, each in the light of the class its line comes from. The
    row hangs under the facts and takes no room: the hero stands exactly
    as it does without it.
  - *One design*: the three lines as one picture in place of the class's
    (`components/aspect/one.ts`). The leading line is the **spine**: what
    the character plants where the strike lands. One partner stands
    **behind** it and the other **crosses** it. About the emblem is what
    they do with the leading line in their role: a damage dealer casts or
    throws it at the strike, a tank wears it, a healer lays it down; with
    no role, the line's plain aura. The strike lands again every eight
    seconds. All 3,591 sets of three the game allows are drawn, each in
    four ways.

  Its rules (`lib/aspect/lines.ts`, `lines.test.ts`, `one.test.ts`):
  - **which three is the save's answer**, as of their last save
    (`equippedClassLines` in `game/classes.ts`, kept by the importer in
    the roster's `classLines` column). A character playing their own
    three, one whose save does not say (an older addon wrote no flags),
    and one whose line names are not known here (a new line, a save in
    another language) always have their class's picture. Nothing is
    guessed;
  - **the leading line is one of their own**, because the emblem is their
    class. With two of their own equipped, the one that serves the role
    the player gave them leads (a line's `role` in `LINES`: Nirnside's own
    reading of the builds players run, used for this alone, and never the
    game's state); with no role, or no such line, the first as the save
    lists them. Which partner stands behind and which crosses is each
    line's own wish (`PLACE`, `places`);
  - **only the lines they have are drawn.** A role never brings in a line
    the character does not play: about the emblem are the leading line's
    own pieces alone, and each partner brings only its own;
  - **the class pictures are not copied.** The design takes pieces of
    `fx-data.ts` by their place there, so a piece changed there changes
    here; `one.test.ts` names every place, and says what to look at when
    a piece is added or moved. The drawings made for it (a sign and two
    forms for each of the twenty-one lines, eight spines) are in
    `one-data.ts`, written out once from the prototype the owner chose
    from and edited by hand from now on: Nirnside's own, none of them the
    game's icon;
  - **nothing of the stage's UI changes** (owner: "please do not change
    the existing UI, it's great"): the hero, the rule and the tabs stand
    where they did, and the design works with both curses, as every
    picture must;
  - **the strike lands clear of the name**: 708 to the right of the
    emblem in a narrow frame, and up to 300 further in a wide one (`--sx`
    in `aspect-stage.css`, from the frame's `--stage-wide`). The owner's
    characters have long names, and the prototype's had short ones.
- **The frame is quiet on purpose**: a strip with the readouts, every
  section in one row under it, smoked glass on a still night. Cinzel for
  names and titles, Outfit to read (both already bundled). Dark only.
- **The first page is the company** (`home.tsx`): every character as a
  crest in their class's light with their role and what is ready for
  them, then what is on a timer (`readSky`) and how every part stands
  (`partStatus`).
- The pages inside are Party's and Atlas's, re-exported in the Aspect
  frame; `toAspectHref` maps links. A character's Overview hides its own
  copy of the name there (`data-character-name`): the stage says it.
- **Not built yet**, in the order agreed with the owner ("we can continue
  changing stuff after"): the first page as a night sky of the
  characters; a small sign of its own on each account page (a skyshard's
  beam on Skill points, sparks on Craft, a constellation on the Library, a
  sunrise on Dailies, a campfire on Companions). See `docs/notes.md`.

### The Pulsar look

Pulsar (`src/app/(pulsar)/pulsar`, `src/components/pulsar`,
`src/lib/pulsar`, `src/app/pulsar.css`) is Nirnside on a ship's console
(owner, 29 December 2026, having seen Metro: "I was hoping a wild crazy
futuristic sci-fi look, something like Orrery but very different"). It is
Orrery's subject, time, seen from the other end: Orrery is a quiet night
sky with time round a dial; Pulsar is a console in the void with a
scanner turning over everything on a timer.

- **The scope** (the first page; `lib/pulsar/scope.ts` lays it out, pure
  and tested; `components/pulsar/scope.tsx` draws it). **Time is distance
  and the character is the bearing.** Every character has a spoke of
  their own round the circle, their name on the rim; a thing on a timer
  is a blip on its character's spoke, as far from the middle as it is
  from now. So one look says who has something waiting and who is about
  to:
  - what is ready sits at the core's edge, one round blip a character
    with the count in it, and the core says how many in all;
  - what is coming is a diamond further out. The distance is a logarithm
    of the time left (`scopeRadius`): the next hour gets as much room as
    the next month, because that is how much it matters. The rings are
    1h, 6h, 1d, 7d and 30d; anything later sits on the rim;
  - the daily reset is the whole account's, so it is a ring, not a blip,
    and closes in on the core as it nears;
  - blips that would land on each other step aside along the spoke;
  - it is `readSky`, as on every look's first page, counted from each
    character's last save (principle 6). Every spoke's name and every
    blip is a link with a title, and they are Next's links, so they open
    in place (a plain link inside a drawing loads the whole window again,
    as `useLookLinks` leaves it alone).
- Beside the scope, **Contacts** is the same things as a list (ready
  first, then soonest, counting live), and under both, **Systems** is how
  every part stands (`partStatus`, the read Metro's Service shares) in a
  console's three words: Nominal, Needs you, No signal, each in a plate of
  its own shape, the plain fact under the part's name.
- **The frame** is a console: readouts across the top (reset, last save,
  account), every section down the side with its group's name, and the
  page in a viewport with a bracket at each corner.
- **What it is made of**: the void, with a floor of light running to a
  horizon behind everything; projected light, so hairlines and corner
  brackets, nothing frosted (that is Orrery) and nothing rounded. Two
  lights: cyan is the console's own (the accent: where you are, what you
  can act on), violet the second trace (the reset's ring, a riding
  lesson). Green is ready, red is danger only, gold is only gold. Oxanium,
  a squared face drawn for readouts, for names, titles and figures; Exo 2
  to read (both SIL Open Font License, bundled).
- **Motion**, beyond what every look does (§7, "The app moves the way
  Settings moves"):
  - *the beam* turns over the scope, one turn in eight seconds. It is the
    one thing that moves at rest, and it is one layer;
  - *a line of light* passes once down the viewport when the page
    changes: the console reading the new page in;
  - *the console starts up* when the window opens: its line draws across
    the top, the sections come in, the scope's rings open from the core.
    The scope opens once a window (`ScopeDrawn` marks the document, as
    Orrery's dial does), so coming back to it shows it at once.
- **Its rules** (`lib/pulsar/sheet.test.ts` holds the stylesheet to them):
  - **every moving thing is a transform or an opacity**, and only the
    beam runs forever;
  - **nothing around the page holds it**: the frame and the viewport
    carry no transform, filter or containment, so a window, a menu or
    Settings inside stands where it should. The void is a layer beside
    the page, never around it;
  - every text colour and every light that says something is at least
    4.5:1 on every ground; none of the console's lights is a yellow;
  - **never colour alone**: ready is round and coming is a diamond, and a
    part's state is a word;
  - reduced motion: the beam stands still, no line passes, nothing
    starts up;
  - **drawn for Nirnside, and nobody's console.** Nothing of any film's,
    series' or game's interface is copied (no named ship's panels, no
    borrowed lettering or layout), and nothing of the game's.
- Dark only: a projection needs the dark, as Lorebook needs its torches.
- The pages inside are Party's and Atlas's, re-exported in the Pulsar
  frame; `toPulsarHref` maps links.

### The Metro look

Metro (`src/app/(metro)/metro`, `src/components/metro`, `src/lib/metro`,
`src/app/metro.css`) is Nirnside as a transit system (owner, 29 December
2026: "an entirely new weird design that works in terms of user
experience … go completely wild without my input, something that is
really catchy and different"; and, of Aether, "keep Aether as is, and do
something completely brand new"). The idea: a companion app is a
wayfinding problem, and nothing has solved wayfinding better than a
transit system. So the look takes a transit system's whole language, and
every piece of it does a job:

- **Lines and stations.** Each group of pages is a *line* with a colour
  of its own (Account, Characters, Catalog, Planning, System:
  `lib/metro/lines.ts` reads them from `PARTY_NAV`, so a new page is a
  new station with nothing written here); each page is a *station*; the
  first page is the interchange, **Central**. The roster's characters are
  stops on the Characters line, after the Roster. The rail down the side
  is the network as a list, and on a character's page it shows their stop
  with the one before and the one after.
- **The nameplate.** Every station's page stands under a plate in its
  line's colour: the line, the station, and the station before and after
  it, each one click away. That is the whole of "where am I and what is
  next to here", answered once, the same way, on every page
  (`whereOn` in `lib/metro/network.ts`).
- **Central** (`home.tsx`) is three boards:
  - *Departures*: what is on a timer, soonest first, as a departure
    board (due, service, calling at, status). It is `readSky`, as on every
    look's first page: what ran out is "Ready … Arrived", what is coming
    counts down live, the reset is one row for all lines;
  - *Service*: how every part stands, in a transit system's three words
    (`SERVICE_WORDS`): **Good service**, **Needs you** (idle research
    slots, plans unmet, tracked dailies left), **No reading** (no save
    says). It is `partStatus` (`lib/party/part-status.ts`), the one read
    of how each part stands, which Pulsar's Systems shares. The plain fact stands beside it, and what needs you is first.
    The words differ in shape as well as colour (a solid plate, an
    outline, a dashed outline);
  - *The network*: the whole app as a transit map (`layNetwork`, pure and
    tested): every line leaves Central on a diagonal and then runs level,
    stations of all lines stand in the same columns, and every station is
    a link. Each line's name stands before it, level with it.
- **Its rules:**
  - **a line's colour is a place's sign and nothing else**, as Aether's
    part colours are: it says nothing about the game, none is gold or
    yellow, white is readable on every one, and each stands out from the
    page in both modes (`lib/metro/sheet.test.ts` holds the stylesheet to
    all of it, and every text colour to 4.5:1 on every ground);
  - **the words are a transit system's only where they are plainer than
    ours.** "Reset in", "Last save", a page's own name and everything
    inside a page are said as everywhere else. A station is never renamed
    to be clever;
  - **nobody's sign is copied.** The mark is Nirnside's own. No ring with
    a bar through it, no transit authority's lettering, map or colours:
    the lines' colours are picked for contrast here, and the map is the
    plain idea of a schematic map (45 degrees and level), which is
    nobody's. The test forbids the word "roundel" in the stylesheet;
  - **square and flat**: signage, not glass. Radii are 2 to 5 pixels,
    nothing is frosted and nothing floats; one typeface, Overpass (SIL
    Open Font License, bundled), a signage face, for everything;
  - **the board is dark in both modes**, as a departure board is, with
    its own inks (`--board*`);
  - **motion is the app's own** (§7, "The app moves the way Settings
    moves") and one thing more: a station's name flips in on its plate
    like a board's flap when the station changes. Reduced motion stills
    it.
- **Light and dark, both**, as Inkwash and Aether: the computer's setting
  until the player picks (`MetroModeSwitch`, a cookie,
  `lib/metro/mode.ts`), drawn by the server.
- The pages inside are Party's and Atlas's, re-exported in the Metro
  frame; `toMetroHref` maps links. **Aether is not touched by any of
  this**: Metro has its own files throughout.

### Art

Nirnside's art is drawn for Nirnside (`src/components/art/`, `src/app/art.css`):
small night landscapes built from plain silhouettes, one for each part of
the app (`sceneFor` maps an address to its scene: two moons over the
mountains, a camp for Companions, a manor for houses and collections, a
summit for Achievements, a road at dawn for Dailies, standards for the
roster and for raids, a forge for Craft, a tower for the Library, a star chart for
planning, a hoard for the inventory).

- **It never takes room or clicks.** A scene stands behind a page's
  heading, in the top corner of the content (`AreaScene` in the Party,
  Orrery and Lorebook shells), and in the empty foot of Party's sidebar
  when the window is tall enough (`SideScene`). Orrery also has the land
  under its sky along the foot of the window (`Horizon`). Atlas stays
  plain: its headings carry controls where a scene would stand.
- **A scene has no colors of its own.** Its ink is `currentColor` and its
  lights are `--art-glow`; each look tints it (violet dusk, starlight,
  bronze etching in art.css; indigo washes in inkwash.css). Gold is never
  used.
- **Never copy the game's artwork** or ZeniMax's marks, and never ship
  them. A new scene is original shapes only, added to `scenes.tsx` and
  `area.ts`.
- **The mark** is a standing stone with a constellation alight on its
  face, under a night sky: indigo, starlight and one green (owner's pick,
  27 December 2026, from four rounds on the "Nirnside logo directions"
  canvas; he wanted something of ESO and its constellations. It replaced
  a nirnroot sprig, which had replaced a gold mark; gold is for gold).
  It is Nirnside's own drawing of a stone and stars. **ESO's emblem, or
  anything made to look like it, is never the mark** (the owner asked;
  it is ZeniMax's trademark, and a companion wearing it reads as
  official).
  - `src/app/icon.svg` is the source. `scripts/icon-small.svg` is the
    same mark for 32 pixels and under: the stone and its light, with what
    is too fine for that size left out and the rest drawn heavier.
  - `scripts/make-icon.mjs` makes every icon file from the two: the
    shortcut's `nirnside.ico`, the browser tab's `favicon.ico`, and the
    icon inside `Nirnside.exe` (`installer/rsrc_windows_amd64.syso`);
    `scripts/make-store-art.mjs` makes the Store's pictures.
  - `NirnsideMark` (and its `small`) and the launcher's window (its
    header, and its own icon from the small drawing) draw the same
    shapes; `scripts/mark.test.mjs` holds them to that.

### The launcher's window

What `Nirnside.exe` shows while it installs, updates and starts the app
(owner, December 2026: a state-of-the-art launcher with good animations).
One page, `installer/launcher.html`, served by the launcher itself.

- **One picture, and it is the progress bar.** A night sky fills the
  window, a great orrery turns in it, and the land lies along the foot.
  The orrery's outer ring fills as the work goes, turns green when
  Nirnside is ready and ember when something failed. The words are few: a
  headline at the left, "What's new" under it, one button at the lower
  right, two chips and a details panel (where it is installed, the log).
- **A doorway, not a stop.** Once ready it opens Nirnside by itself after
  a little over a second (`OPEN_AFTER_MS`), by diving through the middle of
  the orrery; the button is for the impatient. Do not make the player
  click to get in every day. **Ready means the first page is drawn**, not
  only that the app answers (§3, "The window opens on a page that is
  there"): the dive ends on an empty sky, and nobody should be left
  looking at it.
- **Drawn for Nirnside**, as the app's scenes are: plain shapes, nothing
  of the game's and nothing of another launcher's. No gold. Motion is one
  arrival, the slow sky, and the way out; reduced motion stills all of it.
- **It asks nobody for anything it draws.** Its two typefaces (Outfit and
  Figtree, SIL Open Font License, `installer/fonts/`) are inside the
  launcher and served from `/font/`; its icon is inside the page. A test
  holds the page to loading nothing from outside
  (`installer/news_test.go`).
- **What's new is written by hand and ships with the app.**
  `data/whats-new.json` goes into the bundle and the launcher reads it
  from disk (`installer/news.go`), so it asks no host and always describes
  the version installed. The file is a log, newest first: a short title
  and one plain sentence each, no pull request numbers, forty entries at
  most (`scripts/whats-new.test.mjs` holds it to that). The launcher shows
  the newest five; the app shows a player what came since they were last
  here ("What's new, on opening", above). **When a change is one a player
  would notice, add its entry at the top in the same pull request**; the
  oldest goes only once there are forty. An entry is told from the others
  by its day and its title, so a title that has shipped is left as it is.
- **Looking at it without installing:** `npm run launcher:preview` writes
  one file to open in any browser, with a stand-in for the launcher's
  program and a strip that picks a normal start, an update, a first
  install or an error (`scripts/launcher-preview/`). To see the page as
  the launcher really serves it:
  `NIRNSIDE_LAUNCHER_HOLD=60 go -C installer test -run TestTheLauncherServesItsWindow`
  prints its address and keeps serving.
- **The update screen in the app is the same picture** (owner, 27
  December 2026: the updating screen should be the new one, like the
  launcher, so it feels alive). While an update downloads and the app
  restarts, the app's own window shows `UpdateScreen`
  (`src/components/update-screen.tsx`, styles in `update.css`): the sky,
  the orrery whose outer ring fills as far as the launcher says, the
  land; green and a dive through the orrery once the new version has
  drawn this page (not when it first answers: §3, "The window opens on a
  page that is there"), ember when it failed. Its colours are the launcher's in every
  look; its words take the look's typefaces. **A figure is shown only
  where the launcher gives one**: with no launcher to ask, a light
  circles the ring and no percent is drawn. `scripts/update-screen.test.mjs`
  holds it to the launcher's shapes and colours, so the two are changed
  together.
- **Its place on the taskbar is Nirnside's own** (owner, 27 December
  2026: the icons are super low res on Windows' start bar). The window is
  Edge's, opened with `--app`, and Edge builds such a window's taskbar
  icon from the 16 pixel favicon scaled up: no favicon or manifest
  changes that. So when the window opens, the launcher starts itself
  again as a helper (`Nirnside.exe --taskbar-identity`,
  `installer/taskbar_windows.go`) that gives that one window an identity
  of its own: an Application User Model ID (`NemerK.Nirnside`) and the
  relaunch command, name and icon beside it. The taskbar then draws
  `nirnside.ico` at its own size, names the button Nirnside, and pinning
  it pins `Nirnside.exe`. **The icon file is the app's own**
  (`app\nirnside.ico`, replaced with every update; `currentIcon` in
  `installer/icon.go`), for the taskbar and for the shortcut alike. An
  install that began long ago can still hold a `nirnside.ico` in the
  install folder itself, as old as that install: looked at first, it put
  a mark two logos old on the owner's taskbar the day this shipped. It
  is never preferred, and the launcher brings it up to the app's own at
  each start (`refreshOldIcon`), because a shortcut made back then still
  points at it. With no app installed yet, the icon inside
  `Nirnside.exe` is used. Its rules:
  - **only Nirnside's window** (`judgeWindow` in `installer/taskbar.go`,
    tested): Edge's, titled "Nirnside…", and carrying the ID Edge gives
    an app window on `127.0.0.1`. A normal Edge window with Nirnside in a
    tab carries Edge's own ID and is never named;
  - **never in the launcher's way**: the helper is another process that
    lives about a minute, so a fault in it cannot stop Nirnside opening;
  - **not in a Store install** (`taskbarOff`), and
    `NIRNSIDE_NO_TASKBAR_IDENTITY=1` turns it off anywhere;
  - `Nirnside.exe --taskbar-identity look` says what it sees and changes
    nothing; `report` says what it did. Both print only where there is
    somewhere to print (a console build, or output sent to a file).

  It was seen on a real Windows before it shipped (a GitHub runner; what
  was seen is in the file's header and in `docs/notes.md`). A change to
  it is looked at the same way: nobody's taskbar can be seen from a test.
- Any change under `installer/` makes a new `Nirnside.exe`, which every
  install then fetches (§8), so bump `launcherVersion` with it. In a Store
  install the same page shows with no install and no update to offer.

### What the looks share

Write these once; a new look lays them out.

| Piece | Where |
| --- | --- |
| The list of looks, `lookHref(root)` (the link rule), and `LOOK_ROOTS` (every look's first address but Atlas's: what a frame, the art and Settings ask to know which look an address is in) | `src/lib/looks.ts` |
| Class and alliance colors: the game's hues, which a look may replace with its own (`--class-templar`, `--alliance-pact`, …), as Inkwash does for paper | `classColor` in `src/lib/classes.ts`, `ALLIANCE_ACCENT` in `src/lib/format.ts` |
| Link interception, search keys, the look switcher | `src/components/look-links.tsx` |
| The look Nirnside opens in: the one used last. Being in any look but Atlas remembers it (`useRememberLook`); Atlas is remembered when it is chosen from a switcher (a `data-look` link saves first, then opens). The answer is kept in `meta['look']` and in a cookie, and the front door (`/`, which the launcher opens) redirects on the cookie in `next.config.ts` before anything is drawn. With no cookie the front door's page asks the database; **with no look ever chosen it opens `DEFAULT_LOOK`** (Orrery, the owner's word; one constant). Atlas chosen is a choice: its cookie keeps the player on Atlas's home | `src/lib/looks.ts`, `src/lib/db/look.ts`, `src/app/api/look`, `next.config.ts`, `src/app/(atlas)/page.tsx` |
| **Which looks the Look menu offers** (owner, 29 December 2026). Each look has a yes-or-no choice (`menuPref`: `menuMetro`, `menuOrrery`, …; what it is until chosen is `LOOKS_IN_MENU`: Prism, Aspect, Aether and Orrery in, the rest out; Metro and then Pulsar each held the third place for a day and came out when the owner asked for something else). One rule gives the list (`looksInMenu`): the looks chosen, **and always the look in use**, so nobody is left without their own in the menu. Every frame's switcher reads it (`LookMenu`; Party's and Atlas's own lists through `useOtherLooks`), asked once a window and again when Settings changes it (`LOOK_MENU_CHANGED`). Settings sets it ("Looks in the Look menu", under Look) and is where every look can be worn whatever the menu holds; the menu ends in a link there. **A look left out of the menu is not retired**: its pages, its addresses and a player who opens in it are untouched. A new look is a line in `LOOKS` and one in `LOOKS_IN_MENU` | `src/lib/looks.ts`, `src/components/look-links.tsx`, `src/components/settings/panes.tsx`, `src/lib/prefs/list.ts` |
| The frame's account and roster read | `src/lib/party/shell.ts` |
| How every part stands, in one line each: whether it needs the player, and the one fact to say first (`partStatus`, `partsInOrder`). Metro's Service and Pulsar's Systems both read it, so they cannot disagree | `src/lib/party/part-status.ts` |
| A character's overview, read once (`characterOverview`) | `src/lib/party/character.ts` |
| Roster rows | `src/lib/party/overview.ts` |
| A table whose columns sort on click and whose rows filter by chips and search (`SortableTable`, `lib/ui/row-filter.ts`); `SortHeader`, `lib/ui/column-sort.ts` and `FilterBar` for client boards | `src/components/sortable-table.tsx`, `filter-bar.tsx` |
| "Do I have it?": states, tallies, groups and filters (`lib/ui/have.ts`), the mark and the count (`HaveMark`, `HaveCount`), and the Library's reads (`librarySets`, `librarySkillLines`, `libraryTallies`) | `src/components/have.tsx`, `src/lib/party/library.ts`, `src/components/library/` |
| What's on a timer (`readSky`) | `src/lib/orrery/events.ts` |
| Skill points: the overview (one row a character: earned, skyshards, quests, dungeons; `board.tsx`, one page re-exported by every look) and one character's own pages (`character.tsx`: the ledger of sources down the side, then skyshards, quests, group or public dungeons). The character's pages are the "Skill points" section of a character in Party, Orrery and Lorebook and `/skill-points/[id]` in Atlas. Every roster shows skyshards absorbed (`skyshardTallies`) | `src/components/skyshards/`, `src/lib/party/skyshards.ts`, `src/app/(atlas)/skill-points`, `src/app/(party)/party/c/[id]/[module]` |
| The Planner (one page, re-exported by Orrery, Lorebook and Inkwash; Atlas keeps its older planner): the standing model, the four views, the character window and the threshold bar; the level-ups an import records (`rankGains`, `db/gains.ts`) | `src/lib/goals/standing.ts`, `src/components/targets/`, `src/lib/progress/gains.ts`, `src/app/(party)/party/planner` |
| The plan on the roster and on a character: the one loader (`loadPlan`, `characterPlan`), the roster's Plan cards (`RosterPlan`, `PlanCards`), a character's plan (`CharacterPlan`), and the body and marks they share (`PlanBody`, `PlanTallies`, `marks.tsx`) | `src/lib/party/plan.ts`, `src/components/plan/` |
| The Calendar of raids and dungeons (`calendar.tsx`: what is next, the month, everything as a table), one page re-exported by every look. By the owner's wish (December 2026) a run has no page of its own: adding and changing one is a window over the calendar (`RaidForm`: what to run, picked by search from the model's trials, arenas and dungeons or named freely; when; optionally a character and its Wizard's Wardrobe page), and clicking a run opens a window that says ready, or where each missing piece is (`RaidView`). Builds are made in Wizard's Wardrobe only: a run links a page and holds no gear. Ready or not is the tick box (`ReadyMark`), drawn only where a character and a page are both linked. **Notifications** (owner, December 2026): a run has a "Notify me" box, and ticking it is the only thing that makes Nirnside ask the browser's permission; the player then picks the moments. Every look's frame carries the notifier beside `Live` (`RaidNotifier`), which shows each one from an open window; nothing is sent anywhere, and a run with notifications carries a bell | `src/components/raids/`, `src/lib/party/raids.ts`, `src/lib/db/raids.ts`, `src/app/(atlas)/raids`, `src/app/api/raids` |
| The gallery: the rules (`lib/gallery/rules.ts`), the library (`lib/db/gallery.ts`), the spaces a picture can be placed in (`lib/gallery/subject.ts`), the one component and its styles, and the wall's page (§7, "The gallery is one library") | `src/lib/gallery/`, `src/lib/db/gallery.ts`, `src/components/gallery/gallery.tsx`, `src/app/gallery.css`, `src/app/(atlas)/gallery`, `src/app/api/gallery` |
| The Companions page and the Library's Houses and Companions (one page each, re-exported by every look) | `src/components/companions/`, `src/lib/party/companions.ts`, `src/app/(atlas)/companions`, `src/app/(atlas)/encyclopedia/` |
| Collectibles (a Collections tab in Party, Orrery, Lorebook and Inkwash, its own page in Atlas, and the Library's page with `everything`) and the Collections tabs' bodies and leads | `src/components/collectibles/`, `CollectionBody` in `party/scope-sections.tsx`, `COLLECTION_LEAD` in `party/areas.ts` |
| The outfit book (Collections and the Library) | `src/components/outfit-book.tsx`, `src/lib/party/outfit-book.ts`, `readOutfitBook` in `game/outfits.ts` |
| Settings: the whole-window space, its parts, examples and pages; the catalog, the choices and the sounds (§7, "Settings is one place") | `src/components/settings/`, `src/app/settings.css`, `src/lib/settings/`, `src/lib/prefs/`, `src/app/(atlas)/setup` |
| What's new on opening: the rule (`newsSince`), the file and what was seen (`read.ts`), the window (`WhatsNewWindow`, also opened from Settings) and what opens it in every frame (`WhatsNew`, in `Live`) | `src/lib/whats-new/`, `src/components/whats-new.tsx`, `whats-new-window.tsx`, `src/app/api/whats-new`, `data/whats-new.json` |
| How the app moves: the highlight that glides in every menu and row of tabs, the page that arrives from the side moved towards, windows and menus that open and close (§7, "The app moves the way Settings moves") | `src/components/motion.tsx`, `src/lib/ui/motion.ts`, `src/app/motion.css`, `src/components/modal.tsx` |
| The update check and the in-window update (`useAppUpdate`): Atlas shows a bar across the top (`AppUpdate`); Party, Orrery, Lorebook and Inkwash show a green button in their frame while an update is ready (`UpdateButton`, `update.css`): top right in Orrery and Lorebook, above Search in Party's rail. While it installs, every look shows the launcher's picture (`UpdateScreen`; §7, "The launcher's window") | `src/components/app-update.tsx`, `src/components/update-screen.tsx`, `src/app/update.css` |
| **Live** (owner, December 2026: everything works live, like a proper app). Three parts. (1) *New data:* the importer bumps a revision in the database on every import, catalog scan or clearing (`bumpLive`); each look's frame carries `<Live />`, which asks `/api/live` every two seconds while the window is in view and redraws the page in place (`router.refresh()`: scroll, open windows and typed text stay) when the revision moved. (2) *Time passing:* the frame also knows the next moment the picture changes by itself (`liveState`: the soonest of `readSky`'s moments, which always include the reset, and midnight) and redraws when it passes. (3) *Text that counts time* runs on one shared clock in the browser (`useNow`): `Ago`, `TimeLeft`, `Until`, `Away`, `Countdown`, `ResetCountdown`, and the dial and day line (`LiveSkyDial`, `LiveDayLine`). A window out of view does nothing and catches up when looked at. There is no blind periodic redraw: some pages are megabytes. **A redraw is never asked of a server that has not just answered**: asked of one that is gone, Next loads the address as a document and the window ends on the browser's "can't reach this page" with nothing to bring it back. So `/api/live` is asked first every time, also for a moment that has passed, and while the window installs an update nothing is asked at all (`isUpdating` in `lib/ui/updating.ts`) | `src/components/live.tsx`, `live-refresh.tsx`, `live-time.tsx`, `live-sky.tsx`, `src/lib/party/live.ts`, `src/lib/db/live.ts`, `src/app/api/live` |
| What a click shows while its page is on the way: nothing for a page that comes at once, a line across the top after 150 ms, one real reload for a page that never comes (`NavWait`, drawn by `Live` in every frame). There is no placeholder page (§3, "Speed") | `src/components/nav-wait.tsx` |
| Meter, Ring, time in words; the live countdown | `src/components/gauges.tsx`, `countdown.tsx` |
| Board and data-table styles | `src/app/boards.css` |
| The row-and-column crosshair on grids | `src/components/crosshair.tsx`, `src/app/crosshair.css` |

---

## 8. Building, testing and shipping

- **Before every commit:**
  - `npx tsc --noEmit` (the Windows build type-checks everything, including
    tests);
  - `npm test`;
  - `NIRNSIDE_GUARD=1 npm test` as well, after touching anything that is
    remembered (§3, "Speed");
  - lint the files you touched (`npx eslint <files>`).
- **Check visual changes in the browser.** Run `next build`, then `next
  start` with `NIRNSIDE_DB` pointing at a copy of a test database.
  Screenshots help.
- **Branches and pull requests:**
  - work on a branch, never on `main`;
  - check the commit holds every file you meant to include (`git show --stat`);
  - build a clean checkout before pushing (a `git worktree` with
    `node_modules` hard-linked);
  - open a pull request; the Check workflow runs typegen, tsc and tests.
- **After a live patch** (patch day):
  1. Set `## APIVersion` in both addon manifests to the new API version
     and bump their versions, or the game lists them as out of date.
  2. Scan the new patch in game (`/nirncatalog` while AFK, then
     `/reloadui`), on the character who knows the most recipes: the food
     list is the dishes that character knows. Scans of one patch add up
     when published, so a second character's scan fills in more.
  3. Run `npm run catalog:publish -- <path to NirnsideCatalog.lua>` and
     commit `data/catalog/published.json.gz`. A test holds the file to one
     whole scan with nothing of the scanner's account in it.
  4. Update the live patch named in the rules file (§1), merge, and upload
     the addons to ESOUI.

  Nirnside reminds whoever runs it: from the first save made on a new
  patch, the Library and Settings' data health say the catalog is one patch
  behind (`catalogBehind` in `game/health.ts`, `CatalogPatchNotice`). For a
  player the next Nirnside update clears it; for the owner it is the cue
  to scan and publish.
- **What's new.** A change a player would notice gets a line at the top
  of `data/whats-new.json` in the same pull request (§7, "The launcher's
  window"). It is what the player reads when they open Nirnside after the
  update (§7, "What's new, on opening"), so it says what changed for
  them, in their words.
- **Release.** Merging to `main` runs *Pack download*. It builds the
  ready-to-run Windows bundle (`scripts/make-bundle.mjs`), tests it, and
  publishes it with a manifest at the `latest` release. The launcher
  verifies and installs it, and players get it on restart. The release
  also carries the two addons as zips for ESOUI
  (`scripts/make-addon-zips.mjs`). The app installs and updates the addons
  itself, and never puts an older one over a newer one, since Minion may
  have updated it first (`addonAction`). Player data
  lives in `data/` outside the bundle and is never shipped.
- **The Microsoft Store build** (`docs/store.md`). The same launcher and
  app in one package, which Microsoft signs: the one free download
  Windows does not warn about. The *Store package* workflow builds it on
  Windows and installs and starts it there before it counts as built. In
  that build the launcher downloads nothing and the app does not look for
  updates (`installer/store.go`, `NIRNSIDE_STORE`): a Store app is updated
  only through the Store. **Whatever is added to an update or install
  path must do nothing in a Store install**, and whatever the app writes
  goes under its data folder, never beside its own files, which a package
  cannot write to. `Nirnside.exe` itself is the same file, byte for byte,
  until `installer/` changes (`docs/code-signing.md`).

---

## 9. Toward a web version

Nothing here is built yet. The owner approved the direction in November
2026, and the rules file (§3) now records it: private accounts, sharing
chosen modules, and one published catalog for everyone.
The research and the plan, step by step, are in `docs/going-live.md`; what
is still open with the owner is marked there.

**What would go where.** The layout already separates these:

| Kind | Today | On the web |
| --- | --- | --- |
| **Game rules** (`src/lib/game/`) | Code | The same code, run on the server and in the browser. Rules stay code, not database rows |
| **Game knowledge** (`catalog`) | Per-install SQLite | Nirnside's published scan, stored once for everyone; a player's own scan on top of it, theirs alone. No player's scan is collected (owner, December 2026) |
| **Item index** (`game_items`) | Per-install SQLite | Per player: what their account holds, in its place |
| **Account data** (`characters`, `items`, `stickerbook`, …) | Per-install SQLite | Private per user, visible only to them and whoever they share chosen modules with (profile visibility is already stored per module) |
| **Player settings** (`goals`, roles, profile) | Per-install SQLite | Private per user |

The tables are keyed by the game's ids and stored as plain JSON columns,
so moving them to a server database (for example Postgres) is mostly
mechanical. Keep it that way: no logic in SQL that the model should own.

---

## 10. Quick reference

| Need | Look in |
| --- | --- |
| Product rules (hard) | `.cursor/rules/nirnside.mdc` |
| Finding SavedVariables | `.cursor/rules/eso-paths.mdc`, `src/lib/snapshot/locate.ts` |
| Game model | `src/lib/game/`, `docs/game-model.md` |
| Notes for later, open questions | `docs/notes.md` |
| Going live: ESOUI, the download, hosting, friends and sharing | `docs/going-live.md` |
| The ESOUI listings: what to upload, the text, how updates go out | `docs/esoui.md` |
| What Nirnside reads, keeps and connects to | `PRIVACY.md` |
| Snapshot shape | `src/lib/snapshot/schema.ts` |
| Database | `src/lib/db/index.ts` (schema, and what is remembered: §3 "Speed"), `import.ts`, `queries.ts`, `items.ts`, `game-items.ts`, `game-knowledge.ts` |
| Speed: what is remembered, the warm-up, what a click shows | §3 "Speed", `src/lib/db/index.ts`, `src/lib/warm.ts`, `src/components/nav-wait.tsx` |
| The gallery | `src/lib/gallery/rules.ts`, `src/lib/db/gallery.ts`, `src/components/gallery/gallery.tsx`, `src/app/api/gallery/` (§7, "The gallery is one library") |
| Settings | `src/components/settings/`, `src/lib/settings/catalog.ts`, `src/lib/prefs/list.ts`, `src/app/settings.css` (§7, "Settings is one place") |
| What's new (the log, the launcher's five, the window on opening) | `data/whats-new.json`, `src/lib/whats-new/`, `src/components/whats-new-window.tsx`, `installer/news.go` |
| Motion | `src/components/motion.tsx`, `src/lib/ui/motion.ts`, `src/app/motion.css` (§7, "The app moves the way Settings moves") |
| Party pages | `src/app/(party)/party/`, `src/components/party/` |
| Orrery pages | `src/app/(orrery)/orrery/`, `src/components/orrery/`, `src/lib/orrery/` |
| Lorebook pages | `src/app/(lorebook)/lorebook/`, `src/components/lorebook/` |
| Inkwash pages | `src/app/(inkwash)/inkwash/`, `src/components/inkwash/`, `src/lib/inkwash/` |
| Aspect pages, a character's stage, the class and role pictures | `src/app/(aspect)/aspect/`, `src/components/aspect/` (`shell.tsx`, `character-bar.tsx`, `frame.tsx`, `home.tsx`, `fx-data.ts`), `src/lib/aspect/classes.ts`, `src/app/aspect.css`, `src/app/aspect-stage.css`, `src/app/aspect-fx.css` |
| Borrowed skill lines on the stage: the lines and their rules, the single design, the signs, the choice | `src/lib/aspect/lines.ts`, `src/components/aspect/` (`one.ts`, `one-data.ts`, `line-signs.tsx`), `src/lib/db/class-lines.ts`, `equippedClassLines` in `src/lib/game/classes.ts`, the foot of `src/app/aspect-fx.css`, `src/components/settings/lines-example.tsx` |
| Prism: where Aether's frame and Aspect's stage meet | `src/app/(prism)/prism/`, `src/components/prism/stage.tsx`, `src/lib/prism/`, `src/app/prism.css`; the frame is `src/components/aether/`, the stage `src/components/aspect/` |
| Roles, and Nirnside's own three | `src/lib/roles/types.ts`, `src/lib/db/roles.ts`, `src/components/role-manager.tsx` |
| Pulsar pages, the scope, the console's frame | `src/app/(pulsar)/pulsar/`, `src/components/pulsar/` (`shell.tsx`, `home.tsx`, `scope.tsx`), `src/lib/pulsar/scope.ts`, `src/app/pulsar.css` |
| Metro pages, Central's boards, the network | `src/app/(metro)/metro/`, `src/components/metro/` (`shell.tsx`, `home.tsx`), `src/lib/metro/` (`network.ts`, `lines.ts`), `src/app/metro.css` |
| Aether pages, the map, the engine that flies the cards | `src/app/(aether)/aether/`, `src/components/aether/` (`shell.tsx`, `map.tsx`, `engine.ts`, `fan.tsx`), `src/lib/aether/` (`places.ts`, `flight.ts`) |
| Addons | `addon/NirnsideSnapshot/`, `addon/NirnsideCatalog/` |
| The plan in the game | `src/lib/goals/game-plan.ts`, `src/lib/party/game-plan.ts`, `src/lib/db/plan-changed.ts`, `addon/NirnsideSnapshot/PlanMarks.lua` |
| Launcher | `installer/` (Go); its window: `installer/launcher.html`, `installer/news.go`, `installer/fonts/`, `data/whats-new.json`, `scripts/launcher-preview/` (§7, "The launcher's window") |
| Release | `.github/workflows/pack-zip.yml`, `scripts/make-bundle.mjs` |
| The Microsoft Store build, and what the owner does to publish it | `docs/store.md`, `store/`, `installer/store.go`, `.github/workflows/store-package.yml` |
| Signing, checking a download, removing Nirnside | `docs/code-signing.md` |
