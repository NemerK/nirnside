# The Store listing

What to type into Partner Center when Nirnside is submitted. The pictures
are beside this file: `icon-300.png` and `screenshots/` (1920 by 1080, all
of the demo account that ships with Nirnside, so nobody's own account is
shown).

## Name

Nirnside

## Short description

Your Elder Scrolls Online account, outside the game and on your own computer.

## Description

Nirnside shows your own Elder Scrolls Online account outside the game:
every character with their skills, gear, Champion Points and research,
your whole inventory, your collections and achievements, your dailies, and
a planner for what you are working toward. Beside it is a library of the
live game: sets, skills, Champion Points and scribing.

It runs on your own computer. Nothing about your account is uploaded,
there is no Nirnside account to make, and it is free: no price, no ads.

How it works: two small in-game addons, which Nirnside installs for you,
save what the game shows them when you log out. Nirnside reads that file
and draws it. It never touches the running game and never asks for your
ESO password.

You need The Elder Scrolls Online on this PC, with addons turned on. To
look around first without the game, open Nirnside and choose "Explore a
demo account".

Nirnside is open source (GNU AGPL 3.0): github.com/NemerK/nirnside

Nirnside is a fan-made tool. It is not made, endorsed or supported by
ZeniMax Online Studios or Bethesda. The Elder Scrolls Online is a
trademark of ZeniMax Media Inc.

## What's new in this version

The first release in the Microsoft Store.

## Features (one a line)

- Every character on one roster: skills, morphs, gear on both bars, Champion Points, research
- Your whole inventory across characters and bank, filed as the game files it
- Collections: sets, outfit styles, collectibles, houses, companions
- Achievements for trials, dungeons and arenas, with who has each
- Dailies and timers counted from each character's last logout
- A planner: skill line targets for the whole account, and who is closest
- A calendar for raids and dungeons, with optional reminders
- A library of the live game: sets, skills, Champion Points, scribing
- Five looks to choose from, light and dark
- Runs on your computer; nothing is uploaded

## Search terms (seven at most)

Elder Scrolls Online, ESO, companion, characters, inventory, planner, addon

## Category

Utilities & tools

## Links

- Privacy policy: https://github.com/NemerK/nirnside/blob/main/PRIVACY.md
- Website: https://github.com/NemerK/nirnside
- Support: https://github.com/NemerK/nirnside/issues

## Price

Free, in every market.

## Age rating

The questionnaire's answers are all "no": Nirnside shows a player's own
game data and has no violence, chat, purchases or user-made content of its
own.

## Why it asks to run with full trust (the `runFullTrust` capability)

Nirnside is an ordinary desktop program in a package. It runs a small web
server on this computer only (127.0.0.1) with its own Node.js runtime and
shows it in a browser window; it reads the save files The Elder Scrolls
Online writes under Documents\Elder Scrolls Online; and it copies its two
in-game addons into that game's AddOns folder. A sandboxed app can do none
of the three.

## Notes for the people who test it

- No account or sign-in is needed. Without the game installed, start
  Nirnside and choose "Explore a demo account" on the first page: every
  page then has data.
- Nirnside opens as a Microsoft Edge app window on a page served from this
  computer (http://127.0.0.1:43219). Closing the window leaves a small
  background process, which is stopped from Setup inside the app.
- This build does not update itself or download program code: updates
  come only through the Store.
- If The Elder Scrolls Online is installed, Nirnside copies two addon
  folders of its own (NirnsideSnapshot, NirnsideCatalog; plain Lua text)
  into Documents\Elder Scrolls Online\live\AddOns. It changes no other
  addon and nothing of the game itself.
- What it connects to is listed in the privacy policy: GitHub is not
  contacted by this build for updates; game icons are fetched once from
  three fan sites and kept on disk.
