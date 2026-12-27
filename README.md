# Nirnside

**Your Elder Scrolls Online account, viewable outside the game — and entirely on your own machine.**

**Download for Windows: [Nirnside.exe](https://github.com/NemerK/nirnside/releases/latest/download/Nirnside.exe)** (double-click it; it installs the in-game addons for you). More under [Download & install](#download--install).

Nirnside is a local-first hub for ESO. It reads the data the game writes to disk
(via small in-game addons), stores it in a local SQLite database, and shows it in
a clean web UI. Nothing is uploaded anywhere. There are no accounts, no servers,
no telemetry.

It has two halves that share **one database**:

- **Your account** — characters (skills, morphs, gear incl. back bar, Champion
  Points, vampire/werewolf, companions, scribing, research), full inventory with
  filters, stickerbook, and a Pithka-style trial/dungeon/arena achievement board.
- **The catalog** — a live Tamriel encyclopedia: item sets, skill lines + morphs,
  the Champion Point tree (with a what-if planner), and the full scribing
  combination matrix.

Everything is cross-linked: a set on your character opens its encyclopedia page,
and every encyclopedia page shows whether you own/know it. A single global search
covers both halves.

### Accuracy & sources

In-game data is the source of truth. Every catalog entry carries a `source` and
the UI badges it: **In-game verified** (your own scan) > **In-game · Nirnside's
scan** > **Community** > **Reference**.

Nirnside comes with its own scan of the live game, so the Library is full from
the first start. Its tooltip numbers are as the game showed them to the
character that scanned. Your own scan, if you make one, wins over it field by
field, and is never sent anywhere. The small reference seed underneath is
mechanic-accurate and deliberately omits volatile per-patch numbers.

> Scope and hard rules live in [`.cursor/rules/nirnside.mdc`](.cursor/rules/nirnside.mdc).
> The short version: **live patch only, in-game accuracy wins, local & private,
> never interrupt the game.**

---

## What's here

| Part | Path | What it does |
| --- | --- | --- |
| Web app | `src/app` | Next.js UI: Home, Characters, Inventory, Stickerbook, Achievements, Encyclopedia, Search, Settings |
| Account contract | `src/lib/snapshot/schema.ts` | The single shape of a snapshot (Zod-validated) |
| Catalog contract | `src/lib/catalog/schema.ts` | The shape of catalog entries + source precedence |
| Catalog seed | `data/catalog/*.json` | Mechanic-accurate reference data (sets, skills, CP, scribing, achievements) |
| Published catalog | `data/catalog/published.json.gz` | Nirnside's own scan of the live game, shipped with the app (`npm run catalog:publish`) |
| Lua parser | `src/lib/snapshot/lua-parser.ts` | Reads ESO `SavedVariables` Lua from disk |
| Local DB | `src/lib/db` | SQLite schema, importer, queries, and account↔catalog overlays |
| Importer / watcher | `scripts/` | One-shot import and a background auto-import watcher |
| Snapshot addon | `addon/NirnsideSnapshot` | Writes account/character data on logout, ReloadUI, or a manual command/keybind |
| Catalog addon | `addon/NirnsideCatalog` | OPT-IN `/nirncatalog` scan of the live game catalog (AFK) |
| Sample data | `data/sample/Nirnside.lua` | A realistic snapshot so you can try it without the game |

## Two looks: Atlas and Party

Nirnside opens in **Atlas**, the account-grouped layout. **Party** (at `/party`,
or "Try the new Party look" in Atlas's sidebar) is the character-first look:
your characters sit in a band across the top, and each one opens as a sheet of
modules — gear on both bars, today's dailies, skill lines, targets, Champion
stars, Wizard's Wardrobe setups, crafting, companions and bags. Everything the
account owns lives in **the Vault**, and **Compare** shows every skill line for
every character side by side, where targets are set.

Party pages load only what they show, so a 20-character account stays as quick
as a small one.

## Download & install

The project is public: **https://github.com/NemerK/nirnside**

### For you, or anyone else (Windows)

1. Download **Nirnside.exe**:
   <https://github.com/NemerK/nirnside/releases/latest/download/Nirnside.exe>
   (that link downloads the file directly; the
   [releases page](https://github.com/NemerK/nirnside/releases/latest) keeps it
   under a collapsed **Assets** section).
2. Double-click it. A short wizard puts Nirnside on this PC and opens a
   browser. You do not install Node.js, Visual Studio, or Python.
3. If Windows SmartScreen appears: **More info → Run anyway**. The file is
   not signed yet; the [Code signing policy](docs/code-signing.md) says
   where that stands and how to check your download.
4. In ESO: character select → AddOns → enable **Nirnside Snapshot**, then
   log out (or `/reloadui`). Use **Settings** in the app if it does not find
   `Documents\Elder Scrolls Online` by itself.

That is the whole install. No Nirnside account, no extra server, nothing uploaded.
Nirnside is free: no price, no ads. [PRIVACY.md](PRIVACY.md) lists what it reads
and every host it connects to.

To remove Nirnside, see
[Removing Nirnside](docs/code-signing.md#removing-nirnside).

macOS / Linux, or a zip if you already use Node: download
<https://github.com/NemerK/nirnside/archive/refs/heads/main.zip>, then
`start-nirnside.cmd` / `./start-nirnside.sh`.

### Updates (you and everyone who downloaded it)

**Nirnside.exe** downloads a ready-built copy of the app. GitHub builds it
once per release on Windows and checks that it launches before publishing it
(`nirnside-win-x64.zip`, with a checksum in `nirnside-win-x64.json`). Nothing is
compiled or installed with npm on the player's PC. The install folder holds:

- `app/`: the ready-built app, swapped out whole on each update.
- `data/`: your database, pictures and dropped files. Updates never touch it.
- `runtime/`: a private Node.js copy.

`start-nirnside.cmd` and `.sh` (for people who already have Node, and for
macOS/Linux) still build from source on each start:

- **Git clone** — `git pull` on the branch you checked out (app + `addon/`).
- **ZIP download** — fetches the latest `main` from GitHub and overlays it
  (app + `addon/`). It will not replace a newer copy with an older `main`.

Your `data/` folder (the SQLite account database, and any `.lua` you dropped in
`data/incoming`) is **never overwritten**. Every start also copies
`NirnsideSnapshot` and `NirnsideCatalog` into each ESO `AddOns` folder it finds
(only those two folders, and never an older one over a newer one, in case
Minion updated it first). `/reloadui` in game so the new Lua actually loads.

To skip an update: `NIRNSIDE_SKIP_UPDATE=1` then start as usual.

If you use git: `git clone https://github.com/NemerK/nirnside.git` and the start
script still updates for you.

GitHub **Releases** publishes **Nirnside.exe** (Windows, double-click) and a zip
on each push to `main`. The exe is the install. The zip is optional.

To try the UI without ESO: Home → **Explore a demo account**. That sample is
labelled as sample data, never as your account.

## Using it with your real account (PC)

Run Nirnside **on the same PC you play ESO on**.

ESO does not store your account in the Steam/game folder. It writes files under
**Documents**. The path looks like:

```
Documents\Elder Scrolls Online\live\SavedVariables\NirnsideSnapshot.lua
```

Steam/PC EU is often `live` (same folder name as NA). Some installs use
`liveeu`. Folder name is not the megaserver — region is in the snapshot.
OneDrive-redirected Documents is the usual Windows path.

### What Nirnside does by itself

On startup it searches the usual Documents locations (this PC’s profile /
OneDrive / known Documents folders, then `liveeu` / `live` / `pts`) and:

1. **Installs its own addons** into every ESO `AddOns` folder it finds
   (`NirnsideSnapshot` + `NirnsideCatalog`). It never touches other addons.
2. **Watches** for `NirnsideSnapshot.lua`. When the game writes it, the app
   imports it and live-refreshes. Home shows the exact file being read.

### If it doesn’t find ESO — Settings

Open **Settings** in the menu (or Home → Open Settings), under Game and addons. You can:

- Click a folder it already found
- Paste a path
- **Browse** your disks and hit **Use** on `Elder Scrolls Online` or `live` / `liveeu`
- Upload a `.lua` SavedVariables file (for a machine that doesn’t have ESO)

Nirnside remembers that choice.

### In game (once)

1. At character select, open **AddOns** and enable **Nirnside Snapshot**.
2. Log a character in, then log out — or type `/reloadui`.
   The addon runs **only** on logout, ReloadUI, or a manual `/nirnside` / keybind —
   never on zone or instance changes, never during combat. Bind **Save Nirnside
   snapshot** under Controls → Keybindings.
3. Repeat logout on each character you want in Nirnside. Account-wide bags
   (bank, craft bag) come from any character; a character’s own bag/skills/CP
   only appear after *that* character has been snapshotted.

### Optional: your own catalog scan

The Library already comes with Nirnside's own scan of the live game. To read
the catalog on your own character instead (tooltip numbers as your character
sees them):

1. Enable **Nirnside Catalog** in the AddOns menu (already installed by Nirnside).
2. **While AFK** (not in combat), run `/nirncatalog`, then `/reloadui`.

Nirnside finds `NirnsideCatalog.lua` next to your snapshot, imports it as
`ingame`, and merges it over the published scan field by field. This addon
**never runs automatically** and refuses to run in combat.

### Power-user overrides

You should not need these. Settings covers unusual folders.

| Env var | Default | Meaning |
| --- | --- | --- |
| `NIRNSIDE_SV_FILE` | *(auto-detected / Settings)* | Force a specific SavedVariables file |
| `NIRNSIDE_SV_DIR` | *(auto-detected / Settings)* | Force the SavedVariables folder |
| `NIRNSIDE_ESO_DIR` | *(auto-detected / Settings)* | Force the `Elder Scrolls Online` folder |
| `NIRNSIDE_DB` | `data/nirnside.db` | Local SQLite database path |

You can still import/watch manually (`npm run import -- <file>`,
`npm run watch -- <file>`).

## Quick start (developers)

Start with **[docs/NIRNSIDE.md](docs/NIRNSIDE.md)**: how data gets from the game
into Nirnside, where it is stored, the principles, the game model
([docs/game-model.md](docs/game-model.md)) and the build and release flow.


```bash
npm install
npm run seed      # loads data/sample/Nirnside.lua into the local DB
npm run dev       # http://127.0.0.1:43219
```

## How "unknown" works

The game only knows the character you're currently on. Account-wide bags (bank,
subscriber bank, craft bag) are captured from any character's logout; a character's
own backpack, worn gear, skills and Champion Points are only known once **that**
character has been logged out with the addon installed. Until then Nirnside shows
that character as **not yet snapshotted** rather than faking empty data.

## What's intentionally not here

Combat math, food/buff timers ("currently buffed"), guild banks, house banks,
mail, PvP ranks, and quest logs are out of scope by design. See the rules file.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the app on port 43219 |
| `npm run build` / `npm run start` | Production build / serve |
| `npm run seed` | Import the bundled sample snapshot |
| `npm run import -- <file>` | Import a specific SavedVariables file |
| `npm run watch -- <file>` | Watch a file and auto-import on change |
| `npm run lint` | Lint |

## Tech

Next.js (App Router) · TypeScript · Tailwind CSS · better-sqlite3 · Zod · chokidar.
Windows install is a single Go exe that downloads a private Node runtime.
Everything runs locally.

---

## Licence

Nirnside is free software under the
[GNU Affero General Public License, version 3](LICENSE) (owner's choice,
December 2026). In short: anyone may use, copy, change and share it, free. Who
shares a changed Nirnside, or runs one as a website for other people, must
give those people the changed source under the same licence. It comes with no
warranty.

Copyright (C) 2026 NemerK and the Nirnside contributors.

The fonts in `src/app/fonts/` and `installer/fonts/` are under the SIL Open
Font License (their licence files sit beside them). The licence does not cover The Elder Scrolls
Online itself: the game's names, text and icons belong to ZeniMax.

## Not affiliated

This Add-on is not created by, affiliated with or sponsored by ZeniMax Media
Inc. or its affiliates. The Elder Scrolls® and related logos are registered
trademarks or trademarks of ZeniMax Media Inc. in the United States and/or other
countries. All rights reserved.

The addons are made and shared under ZeniMax Online Studios' Add-on Terms of
Use: <https://account.elderscrollsonline.com/add-on-terms>.
