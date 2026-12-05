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

- **Which buff is food.** The game names a food buff by its effect
  ("Increase Max Health & Magicka"), not by the dish, so Nirnside can show
  that a character is fed and for how long, but not with what. Matching the
  buff's ability id to the dish would need the dish's ability id, which the
  item API doesn't give.
- **Companion level and rapport** are only readable while that companion is
  out. Companions never summoned since addon 0.9.43 show no level yet.
- **Update 52** (19 January 2027) is on the PTS: subclassing talk there
  (two lines down to one) stays out of the model until live notes confirm.
