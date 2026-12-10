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
