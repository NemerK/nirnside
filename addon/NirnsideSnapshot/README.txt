Nirnside Snapshot
=================

Writes your own account and characters to a file on your computer, for the
Nirnside app to show outside the game: characters, gear, skills, research,
collections, inventory, dailies.

When it works
  At logout and at /reloadui. On request: type /nirnside, or bind a key
  under Controls > Keybindings > Nirnside.
  Never in combat, never on a timer, never when changing zones.

What it reads
  Your own account, through the game's public add-on API.
  Not guild banks, not house banks, nothing about other players.
  If Wizard's Wardrobe is installed, the setups you have open.

Your plan in the Skills window (off until you turn it on)
  Type /nirnplan. The skill-line targets you set in the app's Planner then
  show in the Skills window: a slim bar under the game's own, running over
  the whole line, with a mark at the mandatory rank (violet) and one at
  the extra rank (blue), green once reached. The app writes them to Plan.lua in this
  add-on's folder; the game reads that at login or /reloadui, so a change
  made in the app shows after /reloadui. Nothing the game drew is changed,
  and the marks are put away in combat. /nirnplan again turns them off.
  /nirnplan check says in chat what is loaded and what is drawn.

Where it goes
  SavedVariables\NirnsideSnapshot.lua on your computer. Nothing is uploaded:
  an add-on cannot reach the internet.

The app (you need it: this add-on only writes the file)
  Nirnside reads that file and shows it in your browser, on your computer.
  Free, no ads, open source (GNU AGPL v3).

  Download for Windows (Nirnside.exe, double-click it):
  https://github.com/NemerK/nirnside/releases/latest/download/Nirnside.exe

  About it, and the source:
  https://github.com/NemerK/nirnside

  The add-on says where the app is once, in chat, the first time you log in
  after installing it.

This Add-on is not created by, affiliated with or sponsored by ZeniMax Media
Inc. or its affiliates. The Elder Scrolls® and related logos are registered
trademarks or trademarks of ZeniMax Media Inc. in the United States and/or
other countries. All rights reserved.

The Add-on Terms of Use: https://account.elderscrollsonline.com/add-on-terms
