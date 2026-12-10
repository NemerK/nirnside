# Notes for later

Things the owner wants done later, and open questions found along the way.
Newest first within each section. When one is picked up, move it into the
work and delete it here.

## From the owner

- **The catalog's numbers.** Since December 2026 Nirnside publishes one
  catalog for everyone (rules file §3), which answers how the catalog stays
  current without the player remembering `/nirncatalog`. Still to be worked
  out: the published scan's tooltip numbers are the scanning character's.
  Lava Whip reads 4944 Flame Damage in the scan of 30 November 2026, and
  4567 and 8803 in two characters' own saves of the same account. Could
  the catalog addon read numbers that depend on nobody's gear? And Mundus,
  food and every other number must still be captured and kept up to date.
- **The catalog's food list is the scanner's own.** A scan reads only the
  dishes the scanning character knows the recipe for: 394 on one of the
  owner's characters, 100 on another, of 575 provisioning recipes (December
  2026). The recipes themselves are read whole, known or not. Published
  scans of one patch add up (`addScan`), which hides it, but the cause is in
  the addon: `gatherFood` gets nothing from `GetRecipeResultItemLink` for an
  unknown recipe. To try in game: build the dish from the result item id
  that `GetRecipeInfo` returns, as `gatherRecipes` does, and check that the
  buff text comes out as the tooltip shows it.
- **Nirnhoned on armor vs weapons.** The same trait name does different
  things on armor and on weapons. The model should know both.
- **Stat values.** Recorded since Snapshot 0.9.46: the character sheet at
  each save (the Stats window's rows and every Advanced Stat, critical
  chance and damage included), with the game's own numbers. Still open:
  working values out (what a change of gear would do). That is combat math,
  which the rules leave out today, so it needs its own decision first.
- **Going live and the web version.** Researched in December 2026:
  `docs/going-live.md` has what ESO allows, the ESOUI and Minion route, the
  download, hosting, the database, friends and sharing, costs and the steps,
  each marked agreed, proposed or open.

## Open questions

- **Which scripts a grimoire accepts, and which combinations are valid.**
  No scan carries it: the catalog addon lists the scripts but writes every
  grimoire without its three lists, so the Library's Scribing page shows
  the whole script book under each grimoire and its combinations table has
  never had rows (the owner's scan and a tester's, December 2026). The
  addon's walk already visits each grimoire's slots
  (`GetScriptIdAtSlotIndexForCraftedAbility`), so the lists are there to
  write. The table multiplies the three lists, which may overstate: the
  API has `IsCraftedAbilityScriptCompatibleWithSelections`, so a script's
  fit can depend on the other two. To do together: write the lists, ask
  the game about each triple during the scan, and only then show the
  table.
- **A save cut short** (the owner's, 9 December 2026). The file on disk
  ended after 25 of some 86 MB, in the middle of the fourth of twenty
  characters; the Catalog addon's file, due in the same write, was not
  written at all. The game stopped while writing: closed or crashed, which
  of the two is not known. Nirnside kept the save before it and now says
  so (Data health's "Reading the save", a notice in every frame). What is
  not built, and is the owner's to decide:
  - *Keep the last save that could be read.* Nothing on the PC holds an
    earlier copy unless OneDrive or File History does. Nirnside could keep
    one in `data/` and offer to put it back while the game is closed; that
    would be the first time the app writes into SavedVariables.
  - *Keep what is known of a character the save does not describe.* After
    the game fails to read a cut file, the addon starts empty: the next
    save holds the character logged in and a stub for each of the others,
    and the import replaces the account with exactly that. A stub says
    the save knows nothing, not that the character has nothing.
  - *A smaller save.* 86 MB takes seconds to write at every logout, and
    every second is a chance to be cut. Most of it is the twenty
    characters (about 55,000 lines each), then the bags and outfit styles
    (about 97,000 lines each).
- **Atlas's Characters page sometimes logs a hydration error** (React
  418) on its first load after another look was open; the page works.
  Seen December 2026 while checking the save notice, with and without it.
  Not looked into.
- **The companion level cap is not read from the game yet.** Both real
  saves carry "level 1" (`game/rules.ts`). Snapshot 0.9.66 leaves that out
  and keeps a real answer once it gets one, but when the game gives one is
  not known; with a companion out is the guess to test.
- **The same @name on EU and NA.** Both megaservers write one
  SavedVariables file under one account name. The addon's kept lists
  (each character's completed achievements, and the account's) add up
  across both, and each login files the other megaserver's characters as
  deleted (`syncRosterWithGame`). The app keeps nothing of its own about
  achievements any more, so it shows what that file says. Not built: a
  saved-variables profile for each megaserver.
- **Titles and whose an achievement is** are read since Snapshot 0.9.65
  (`GetAchievementRewardTitle`'s second return; `GetAchievementPersistenceLevel`).
  Checked against a stand-in for the game only: to confirm on the first
  real save, the Maelstrom clears 1304 and 1305 should come out as each
  character's own and the Perfect Run 1330 as the account's, as two saves
  of December 2026 imply. Nothing shows titles yet.
- **Which buff is food.** The game names a food buff by its effect
  ("Increase Max Health & Magicka"), not by the dish, so Nirnside can show
  that a character is fed and for how long, but not with what. Matching the
  buff's ability id to the dish would need the dish's ability id, which the
  item API doesn't give.
- **Companion level and rapport** are only readable while that companion is
  out. Companions never summoned since addon 0.9.43 show no level yet.
- **Update 52** (19 January 2027) is on the PTS: subclassing talk there
  (two lines down to one) stays out of the model until live notes confirm.
