# Nirnside and your data

Nirnside runs on your own computer. Your account data stays there.

## What Nirnside reads

- The files its own two addons write: `NirnsideSnapshot.lua` and
  `NirnsideCatalog.lua` in ESO's `SavedVariables` folder. The game writes
  them at a logout or `/reloadui`.
- Nothing else of the game. Nirnside never asks for an ESO password, never
  touches the game while it runs, and reads no other addon's files. If
  Wizard's Wardrobe is installed, the Nirnside Snapshot addon copies your
  open setups inside the game, into its own file.
- Only your own account. Guild banks and house banks are not collected, and
  nothing about other players is.

Nirnside comes with a catalog of the game itself (sets, skills, collectibles
and so on), scanned by Nirnside's author and shipped inside the download. If
you scan the catalog yourself, your scan stays on your computer like
everything else.

## Where it is kept

In the `data` folder beside the app: one SQLite database, the pictures you
add, a cache of icons, and a copy of your last save file as the game wrote
it. Deleting that folder removes everything Nirnside knows. Updates never
touch it.

The gallery's pictures are kept there as you gave them, each with a small
copy your own browser makes for the wall. They are yours alone and are
never sent anywhere.

If you installed Nirnside from the Microsoft Store and never used
`Nirnside.exe`, Windows keeps that `data` folder in the app's own storage,
and removing the app removes it. The Store updates that copy, so it does
not contact GitHub.

## What Nirnside writes outside its own folder

- Its two addons, into ESO's `AddOns` folder.
- Your Planner's skill-line targets, as one small file inside its own addon
  folder (`AddOns\NirnsideSnapshot\Plan.lua`), so the addon can show them
  in the game's Skills window when you turn that on with `/nirnplan`. It
  holds, for each of your characters, the skill lines you set a target on
  and the ranks you asked for, and nothing else. The game reads it; it is
  not sent anywhere.
- Your own save file, back into `SavedVariables`, only when you click "Put
  the kept save back" in Settings. That is offered when the game has left the
  file unreadable or has lost characters from it. What goes back is a file
  the game itself wrote earlier, unchanged, and the file it replaces is
  kept in `data`.
- No file, but one thing on your screen: Nirnside's window is a Microsoft
  Edge app window, and when it opens, Nirnside tells Windows that the
  window is Nirnside's (its name, its icon and how to start it), so that
  the taskbar shows Nirnside's own icon and not a blurred one. That is
  four labels on that one window, gone when the window closes. Your
  normal Edge windows, and Edge's files and settings, are not touched.
  The Microsoft Store copy does not do this.

## What leaves your computer

No account data, ever. There is no Nirnside account, no telemetry, no
analytics and no ads.

Nirnside does make these requests, and each of these hosts sees your
computer's internet address when it does, as any website would:

| When | Host | What is asked for |
| --- | --- | --- |
| Starting Nirnside, and the update check | `github.com`, `api.github.com` | The newest version of Nirnside and its download |
| Installing with `Nirnside.exe` | `nodejs.org` | The Node.js runtime Nirnside runs on |
| The first time an icon is shown | `esoicons.uesp.net`, then `assets.rpglogs.com` and `eso-hub.com` | That icon's picture, by the game's own file name. It is then kept in `data` and not asked for again |

An icon request names a game icon (for example `ability_2handed_006`), not
you or your account. An icon none of these hosts has is not asked for
again for fifteen minutes.

The update check asks GitHub about once a minute while a Nirnside window
is open, and no longer again on every click.

Nirnside also asks itself: a little after it starts, it opens its own
first pages from its own address on your computer (`127.0.0.1`), so they
are ready before you click. The launcher and the update screen ask the
same address whether the first page is drawn before they open the window.
Those requests never leave your computer.

The launcher's window (what `Nirnside.exe` shows while it starts
Nirnside) draws everything from the launcher itself: its picture, its
typefaces and its icon are inside the program, and "What's new" is read
from a file that came with the app. It asks no host for any of it. The
"All changes" link opens Nirnside's releases page on GitHub in your
browser, only when you click it.

Calendar notifications go nowhere. When you tick "Notify me" on a run,
Nirnside asks your browser for permission, and the notification is then
shown by your own browser from an open Nirnside window. No notification
service is involved and nothing about the run leaves your computer.

## A web version, later

A web version with friends and sharing is planned and not built. It will be
something you turn on. Until you do, nothing above changes. When it exists
this page will say exactly what is sent, and every part of a profile will
start as "Only me".

## Free

Nirnside is free: no price, no ads, no paid features.

## Not affiliated

This Add-on is not created by, affiliated with or sponsored by ZeniMax Media
Inc. or its affiliates. The Elder Scrolls® and related logos are registered
trademarks or trademarks of ZeniMax Media Inc. in the United States and/or
other countries. All rights reserved.
