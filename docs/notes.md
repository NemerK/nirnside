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

- **"Known" scripts in the Library are the account's, not a character's.**
  Scripts and grimoires are learned by each character (ESO forums, "Are
  scribing items per character or across account?"; the owner's save agrees:
  38 to 66 scripts a character, 67 between them). The Library's Scribing
  page ticks a script when any character knows it (`knownScriptNames`), and
  ticks a combination when its three scripts are each known by someone,
  which can be three different characters. A tester read that as "it says
  I have scripts I don't" (December 2026). To decide with the owner: read
  the page for one chosen character, and say how many characters know each
  script.
- **The same @name on EU and NA.** Both megaservers write one
  SavedVariables file under one account name. The addon's kept lists
  (completed achievements) add up across both, and each login files the
  other megaserver's characters as deleted (`syncRosterWithGame`). The app
  now forgets what it kept when the megaserver changes
  (`snapshot/same-account.ts`), but the addon does not keep the two apart.
  Not built: a saved-variables profile for each megaserver.
- **Titles are never read.** `GetAchievementRewardTitle` returns
  `hasRewardOfType, titleName` (ESOUI API documentation); the addon takes
  the first return, so every achievement record's `title` is empty. Nothing
  shows titles yet.

- **Which buff is food.** The game names a food buff by its effect
  ("Increase Max Health & Magicka"), not by the dish, so Nirnside can show
  that a character is fed and for how long, but not with what. Matching the
  buff's ability id to the dish would need the dish's ability id, which the
  item API doesn't give.
- **Companion level and rapport** are only readable while that companion is
  out. Companions never summoned since addon 0.9.43 show no level yet.
- **Update 52** (19 January 2027) is on the PTS: subclassing talk there
  (two lines down to one) stays out of the model until live notes confirm.
