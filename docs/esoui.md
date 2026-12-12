# Nirnside on ESOUI and Minion

How the two addons get onto ESOUI, what to paste where, and how updates go
out afterwards. The reasons are in `docs/going-live.md` §2.

## What goes up

Two listings, both plain Lua, no libraries needed:

| Listing | Zip | Category | For |
| --- | --- | --- | --- |
| **Nirnside Snapshot** | `NirnsideSnapshot.zip` | Stand-Alone Addons → Data Mods | Everyone who uses Nirnside |
| **Nirnside Catalog** | `NirnsideCatalog.zip` | Stand-Alone Addons → Data Mods | Optional: players who want the Library read on their own character |

- **Not** "ESO Tools & Utilities" or "Developer Utilities": Minion does not
  show those two categories.
- The Nirnside app itself is not uploaded. ESOUI refuses programs except in
  special cases; the listings link to the download on GitHub.
- The zips are built by `node scripts/make-addon-zips.mjs` into
  `dist/addons/`, and by every release, where they sit on the release page
  under the same names:
  - <https://github.com/NemerK/nirnside/releases/latest/download/NirnsideSnapshot.zip>
  - <https://github.com/NemerK/nirnside/releases/latest/download/NirnsideCatalog.zip>

## The first upload (by hand, once per listing)

ESOUI's API cannot create a listing, only update one. So, signed in on
ESOUI: **Upload AddOn** (<https://www.esoui.com/downloads/upload-update.php>).

| Field | Snapshot | Catalog |
| --- | --- | --- |
| Title | Nirnside Snapshot | Nirnside Catalog |
| Version | the `## Version` in the manifest, exactly (`dist/addons/versions.json` has it) | the same, for its manifest |
| Compatibility | the entry for the live patch: game version 12.1 (API 101051) | the same |
| Category | Data Mods | Data Mods |
| File | `NirnsideSnapshot.zip` | `NirnsideCatalog.zip` |
| Description | below | below |
| Change log | below | below |

The version must match the manifest exactly: Minion reads the manifest's
`## Version` to know what is installed.

A new listing waits for an ESOUI moderator's approval before it shows.

### Description: Nirnside Snapshot

```
[SIZE="4"][B]Nirnside Snapshot[/B][/SIZE]

Nirnside is a free companion app for your own ESO account, outside the game: every character's gear, skills, Champion Points, research, collections, inventory, dailies and more, in your browser, on your own computer.

This addon is the in-game half. It writes your account to a file on your computer when you log out or /reloadui. The Nirnside app reads that file.

[B]You need the app too[/B]
[LIST]
[*]Download for Windows: [URL="https://github.com/NemerK/nirnside/releases/latest/download/Nirnside.exe"]Nirnside.exe[/URL] (this link downloads it; double-click it)
[*]Free, no ads, no account, open source (GNU AGPL v3): [URL]https://github.com/NemerK/nirnside[/URL]
[*]The app is not signed yet, so Windows shows its "protected your PC" notice: More info, then Run anyway.
[/LIST]

[B]What the addon does[/B]
[LIST]
[*]Saves at logout and at /reloadui. On request: /nirnside, or a key under Controls > Keybindings.
[*]Never in combat, never on a timer, never when changing zones.
[*]Reads only your own account through the game's add-on API. No guild banks, no house banks, nothing about other players.
[*]If Wizard's Wardrobe is installed, it also notes the setups you have open, so Nirnside can tell you whether a setup's gear is on that character.
[*]Optional, off until you type /nirnplan: shows the skill-line targets you set in the app's Planner in the Skills window, as a slim bar under the game's own with a mark at each target rank (keyboard and gamepad). It adds controls of its own and changes nothing the game drew.
[/LIST]

[B]Privacy[/B]
Nothing is uploaded. An addon cannot reach the internet, and the app keeps your data on your computer. What the app connects to (updates, icon pictures) is listed here: [URL]https://github.com/NemerK/nirnside/blob/main/PRIVACY.md[/URL]

[B]No libraries required.[/B] Wizard's Wardrobe is optional.

[B]Optional:[/B] Nirnside Catalog reads the game's catalog on your own character. Nirnside comes with a catalog already, so most players do not need it.

This Add-on is not created by, affiliated with or sponsored by ZeniMax Media Inc. or its affiliates. The Elder Scrolls® and related logos are registered trademarks or trademarks of ZeniMax Media Inc. in the United States and/or other countries. All rights reserved.
```

### Description: Nirnside Catalog

```
[SIZE="4"][B]Nirnside Catalog[/B][/SIZE]

Optional addon for Nirnside, the free companion app for your ESO account ([URL]https://github.com/NemerK/nirnside[/URL]). You also need Nirnside Snapshot and the app: [URL="https://github.com/NemerK/nirnside/releases/latest/download/Nirnside.exe"]download Nirnside.exe[/URL] (Windows).

Nirnside comes with a catalog of the live game already (sets, skills, Champion Points, scribing, recipes, houses, companions, collectibles). This addon reads that catalog on your own character instead, so the tooltip numbers in Nirnside's Library are your character's.

[B]How[/B]
[LIST]
[*]Stand somewhere safe, out of combat, and type /nirncatalog.
[*]When it says it has finished, type /reloadui so the game writes the file.
[/LIST]

It never runs by itself and refuses to run in combat. Nothing is uploaded: the scan is a file on your computer that the Nirnside app reads.

[B]No libraries required.[/B]

This Add-on is not created by, affiliated with or sponsored by ZeniMax Media Inc. or its affiliates. The Elder Scrolls® and related logos are registered trademarks or trademarks of ZeniMax Media Inc. in the United States and/or other countries. All rights reserved.
```

### Change log (first upload, both)

```
First release on ESOUI.
```

### Screenshots

Three or four of the app (a character page, the inventory, the Library, the
calendar), taken on a computer that has the game so the icons show. They
show the account's and characters' names unless cropped.

## After approval

1. Note each listing's id (the number in its address: `info<id>-…`).
2. Make an API token:
   <https://www.esoui.com/downloads/filecpl.php?action=apitokens>.
3. Store the token and the two ids as repository secrets. With those, the
   release workflow can update the listings itself. That step is not built
   yet: it will be tried first against ESOUI's test endpoint, which saves
   nothing.

ESOUI's update API, as its author documented it
(<https://www.esoui.com/forums/showthread.php?p=39219>):

- `POST https://api.esoui.com/addons/update`, header `x-api-token`, fields
  `id`, `version`, `compatible`, `updatefile` (a zip);
- `POST https://api.esoui.com/addons/updatetest` checks a request and
  saves nothing;
- `GET https://api.esoui.com/addons/compatible.json` lists the valid
  values for `compatible`;
- a new listing cannot be made through the API.

## How an addon player finds the app

Someone who installs the addons from ESOUI or Minion may not know there is
an app. Three things tell them (owner, December 2026):

- the listing's description leads with it and links straight to
  `Nirnside.exe` (`…/releases/latest/download/Nirnside.exe`, which always
  is the newest);
- the manifest's `## Description`, which the game's own AddOns list shows,
  says the app is needed and where it is (`github.com/NemerK/nirnside`,
  short enough to type; the page's first lines carry the download);
- Nirnside Snapshot says so once for an account, in chat, the first time a
  character is in the world after installing (`Nirnside_OfferAppOnce`,
  the flag `appHintShown` in its SavedVariables). It reads nothing and
  never repeats.

## Nirnside and Minion together

Nirnside.exe still installs and updates the addons by itself, and Minion
updates them from ESOUI. Both carry the same files for the same version.
The one rule that keeps them from fighting (`addonAction` in
`src/lib/setup/addon-versions.ts`): Nirnside never puts an older addon over
a newer one. If Minion got there first, Nirnside leaves the addon alone
until its own copy is as new.

## On a game patch

See the guide, §8 "After a live patch". For ESOUI: upload the new zips with
the new version and tick the new patch under Compatibility, or the game
lists the addons as out of date.
