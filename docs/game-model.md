# Nirnside's game model

Nirnside keeps one model of what things in ESO are and how they connect.
Pages and features read from it rather than keeping their own lists, so a
fact is written once and the same answer shows up everywhere.

The model lives in `src/lib/game/`:

| File | What it knows |
| --- | --- |
| `equipment.ts` | Piece kinds (armor weight × slot, jewelry, weapons, shields), the game's piece words (weighted ones, and the words unique pieces use, which give a slot but no weight), worn slots, reading a slot from any wording (`pieceSlotFromText`), which craft makes a piece, which research line covers it, which trait family it takes |
| `traits.ts` | The 27 researchable traits in research-grid order, plus Ornate and Intricate |
| `quality.ts` | Item qualities in the game's order, their theme colors |
| `skills.ts` | Skill line categories in the Skills window's order; skyshards per skill point (3) |
| `set-profile.ts` | What a set comes in: which weights for which slots, jewelry, weapons; its shape (full, monster head-and-shoulders, weapons-only, single-piece) |
| `loadout.ts` | How worn gear works together: set counts per bar, perfected and normal pieces as one set, two-handers as two, active bonuses (the perfected line needs perfected pieces), body armor per weight |
| `research.ts` | Trait research per piece kind, whether a piece can be crafted for a set and trait, idle research slots |
| `character.ts` | Races, their home alliances, what a race–alliance pairing means (home, Imperial's choice, Any Race Any Alliance), racial lines |
| `classes.ts` | The live classes, their three lines (from the catalog), a character's own / borrowed / swapped-out lines, subclassing rules, Class Mastery |
| `champion.ts` | The three constellations, the 3600 cap (1200 each), earning order, slottable vs passive stars, four slots per constellation |
| `weapon-lines.ts` | The six weapon lines and what each needs on the bar (two one-handers make Dual Wield, one plus a shield One Hand and Shield, a lone one-hander nothing), staff elements, per-weapon passives, armor lines |
| `addons.ts` | What an ESO addon is, how its saved data reaches Nirnside, the addons Nirnside works with, where each fact comes from and how fresh it is |
| `setups.ts` | A Wizard's Wardrobe setup read against the model: each bar's weapon line, skills a bar can't use, planned vs worn gear |
| `setup-ready.ts` | Whether a setup's gear is on the character: each piece worn, in the bag, in the bank or not on the character, found by the game's unique id (by name and trait on older saves) |
| `raids.ts` | The calendar of raids and dungeons: the trials, arenas and dungeons to pick from and the search over them, a run's days (once or weekly), a month's weeks, the character going and the Wizard's Wardrobe page it brings, ready or not |
| `motifs.ts` | The 14 motif chapters and the pieces each covers, per-character style knowledge, the shared style key linking motifs and outfit styles |
| `mundus.ts` | The 13 Mundus stones as of Update 51 and what each boosts, one blessing (two with Twice-Born Star), Divines strengthening it, and the game's own text for each blessing |
| `buffs.ts` | Lasting buffs at the save (Mundus, food, drink), counted down from the save |
| `riding.ts` | Riding lessons: speed, stamina, capacity against their caps, and when the next lesson opens |
| `stats.ts` | The character sheet at the save and what an ability adds to it, worded as the game's window |
| `rules.ts` | The game's caps, timers and costs from the save; reference values only until a save carries them |
| `tradeskills.ts` | The seven crafts (the game's tradeskills) in its order, with the game's names; the writs and the gear crafts use this list |
| `recipes.ts` | Recipes and furnishing plans: what each makes, its station, requirements, and whether a character knows it and can craft it |
| `item-category.ts` | Where every item belongs: the game's inventory tabs and sub-tabs, in the game's order |
| `learn.ts` | Facts about the game a save carries (a blessing's text), turned into catalog rows |
| `food.ts` | One food or drink buff at a time; food raises maximums, drink recovery; recipe families and grades |
| `companions.ts` | Companion levels (20), bar, ultimate at 20, class themes, armor lines needing five pieces; the companion guide (`readCompanionGuide`): what the account shares, what is each character's own, and each companion's keepsake; where each stands (`companionProgress`: complete is recruited, at the level cap, keepsake unlocked), which orders the list and feeds its filters (`COMPANION_FILTERS`) |
| `collectibles.ts` | The Collections tree (mounts, pets, costumes, mementos, emotes …) in the game's order, which of it is unlocked, and each collectible's source as the game words it, where it gives one (`readHint`, `sourceKind`) |
| `houses.ts` | Every house the game lists, with the game's own source line, zone, class and furnishing limits, and which the account owns (`readHouses`) |
| `understand.ts` | `readCharacter`: one character read through every system at once |
| `skill-caps.ts`, `class-mastery.ts`, `vengeance.ts` | Each skill line's rank cap (never a guessed 50), Class Mastery's rules, and the Vengeance lines Nirnside leaves out |
| `daily-reset.ts` | The megaserver reset clock (EU 03:00, NA 10:00 UTC; weekly on Tuesday) |
| `writs.ts` | The seven crafting writs in crafting order, and what the game calls each |
| `pledges.ts`, `pledge-objectives.ts`, `world-bosses.ts`, `zone-dailies.ts` | Undaunted givers and the community rotation, how a pledge journal shows its difficulty, world-boss and zone dailies by quest id |
| `currencies.ts` | The wallet: which currencies each character carries (gold, Tel Var, Alliance Points, Writ Vouchers) and which the account keeps; `carriedTotals` adds every character's own to the bank's, the one total every page shows |
| `pithka.ts` | Trial, dungeon and arena achievements by id, as Pithka's tracker lists them |
| `champion-bar.ts` | The Champion bar: equipped, off-bar and passive stars per constellation |
| `outfits.ts`, `mythics.ts` | Outfit styles filed as the game's outfit window files them (`readOutfitBook`): Armor or Weapon Styles, the slot, then the game's headings (Light, Medium, Heavy, Undaunted, Clothing, Signature; Axe, Hammer, Sword, Dagger, Bow, Staff, Shield, Rune) in the game's order, unlocked first; mythics by name |
| `transmute.ts` | Transmute crystal costs: reconstruction and trait change |
| `item-index.ts` | Every item the account holds, plus the set collection's pieces, filed in its place (below) |

## Where the facts come from

In order of trust:

1. **The game itself.** The addons read ESO's API and its constants
   (`EQUIP_TYPE_*`, `ARMORTYPE_*`, `WEAPONTYPE_*`, `ITEM_TRAIT_TYPE_*`,
   `GetSmithingResearchLineInfo`, `GetItemSetCollectionPieceInfo` and so on)
   and write fixed labels for them. The model parses exactly those labels.
   It doesn't guess when the game reported the answer.
2. **The in-game catalog scan** (`/nirncatalog`, addon NirnsideCatalog):
   sets, skills, Champion Points, scribing and achievements, marked `ingame`.
3. **Reference documentation** for rules the API doesn't spell out, from
   UESP (Online:Traits, Online:Crafting):
   - Blacksmithing makes heavy armor and metal weapons. Clothing makes light
     and medium armor. Woodworking makes bows, staves and shields. Jewelry
     Crafting makes rings and necklaces.
   - A trait is researched per item type. Robes and jerkins share a line.
   - Shields take armor traits. Ornate and Intricate can't be researched.
4. **Names**, only where nothing better exists, as with older scans that
   didn't carry a type. The game names pieces by fixed words per weight
   ("Hat", "Helmet", "Helm"), so a name still places a piece exactly.

## How things connect

```
Character ──wears──▶ Item ──is a──▶ Piece kind ──made at──▶ Craft
    │                 │                 │                      │
    │                 │                 ├──takes──▶ Trait family ──▶ Traits
    │                 │                 └──researched on──▶ Research line
    │                 └──belongs to──▶ Set (set id) ──▶ bonuses, category, traits needed
    ├──knows──▶ Research line × trait (per character)
    ├──knows──▶ Motif chapters ──▶ Style ──▶ Outfit styles
    ├──has──▶ Skill lines ──▶ Category (Class, Weapon, …) ──▶ Class
    └──works towards──▶ Targets (skill lines, abilities, scripts)

Account ──collected──▶ Set pieces (sticker book), keyed by item id
```

Links use the game's ids wherever the scan has them: item id, set id,
ability id. Names are only used for display.

Examples of questions answered once and reused:

- **Who can craft this piece?** Take the piece kind's research line in that
  craft. A character can craft it when they know as many traits on that line
  as the set needs, plus the chosen trait.
- **Which traits can this piece have?** Use the piece kind's trait family. A
  shield gets armor traits.
- **Where does this item go in the sticker book?** Its piece kind gives the
  weight row and slot column, or the jewelry or weapons row.
- **Is a worn piece a weapon?** Read the worn slot. "Hands" is armor; only
  the main hand, off hand and poison slots hold weapons.

## Sets: what they come in

`setProfile` reads the pieces the game lists for a set and answers what the
set is made of. The sticker-book scan (`GetItemSetCollectionPieceInfo`) gives
every piece whether collected or not, so this is the game's own answer:

- A trial or dungeon set comes in light, medium and heavy in all seven slots,
  with necklace, rings, every weapon and a shield.
- A monster set is head and shoulders, in each weight.
- An arena set is weapons only.
- A mythic is a single piece.

`setComesIn(profile, "heavy", "legs")` answers "can I wear this set as heavy
legs?". `setProfiles()` (db) builds every set's profile from the sticker book
plus items learned in play.

## Worn gear

`loadoutOf(equipped)` applies the game's rules:

- Body armor and jewelry count on both bars. Weapons count only while their
  bar is out.
- A two-handed weapon counts as two pieces.
- Every bonus up to the worn count is active.
- Perfected and normal pieces are one set when worn. Every piece counts
  toward the normal bonuses; the perfected line counts only perfected
  pieces. Four perfected and one normal give the full set except the
  perfected bonus. They are collected separately: the normal piece drops
  in veteran, the perfected one in veteran hard mode. The two versions have
  their own set ids, so the loadout groups them by name without "Perfected".
- Body pieces are counted per weight, which armor passives scale with. A
  shield isn't body armor.

Sources: the owner, and the game's own tooltip, which checks a bonus line
flagged perfected (`GetItemLinkSetBonusInfo`'s third return, recorded as
`perfected` since addon 0.9.43) against the perfected count, and every
other line against the full count. Newer scans also record the game's own
counts (`GetItemLinkSetInfo(link, true)`) as `setCount` / `setPerfectedCount`;
the loadout keeps them as `gameCount` / `gamePerfectedCount`. They are for
the bar that was out at the save.

## Research

`researchByPiece(research)` turns a character's scanned research grid into
known and in-progress traits per piece kind. `canCraft(byPiece, piece,
traitsNeeded, trait)` answers whether they can make that piece for a set: it
needs enough known traits on the line, and the chosen trait among them.
`idleSlots` counts the research slots not in use. A craft with every trait
known has no idle slots, because there is nothing left to research.

## Addons: how the data gets here

Nirnside never talks to the game directly. Everything arrives through ESO
addons:

- An addon is Lua the ESO client loads at login, described by a `.txt`
  manifest (`## APIVersion`, `## SavedVariables`, `## DependsOn` /
  `## OptionalDependsOn`). It runs inside the client, sees only what
  ZeniMax's public API exposes, and can't act beyond it.
- Its only storage is SavedVariables. They are held in game memory and
  written to disk at a /reloadui, a zone change with a loading screen, a
  logout or a quit. A crash or Alt+F4 can skip that write. So **every fact
  is "as of the last save"**: research timers keep running in the game,
  and dailies reset (`countDown`, `freshness`).
- One addon can read another's tables in game when it loads after it
  (`## OptionalDependsOn`).

The addons Nirnside works with (`KNOWN_ADDONS`):

| Addon | Who | What its data is |
| --- | --- | --- |
| Nirnside Snapshot | ours | The game's state, read from the API at logout |
| Nirnside Catalog | ours, opt-in | The game's catalog, on `/nirncatalog` |
| Wizard's Wardrobe | third party | **The player's plans**: setups per zone, page and boss (gear, both bars, Champion Points, food), swapped in when a boss bar appears |

Nirnside Snapshot loads after Wizard's Wardrobe (`## OptionalDependsOn`) and
copies the setups of the page the player has open (this character, another
character, or account-wide storage). Those setups are another addon's
record of intent, not the game's state, so the model reads them against
the game (`readSetup`):

- the weapon line each of the setup's bars makes;
- the setup's skills from a weapon line that its own bar can't use;
- which planned pieces differ from what the character wears now.

Each fact carries a source (`FactSource`). In order of trust for "how the
game is": game, catalog, addon, player, reference.

### Is a setup's gear on the character? (`setup-ready.ts`)

Wizard's Wardrobe saves each piece of a setup as the item's link and its
unique id (`Id64ToString(GetItemUniqueId(BAG_WORN, slot))`, `WW.SaveGear`)
and finds the piece again by that id before it equips a setup
(`WW.GetItemLocation` over the worn and backpack bags, `WWB.ScanBank` over
the bank and the subscriber bank). Source: the addon's own code,
github.com/nicokimmel/wizardswardrobe at 6dc18bd (29 January 2026).

Nirnside Snapshot 0.9.59 does the same lookup at logout and saves the
answer on each piece: `uid`, and `where` as `worn`, `bag`, `bank` or
`elsewhere` (on another character, or gone).

- **Ready** means every piece of every linked setup is worn or in the bag.
  A piece in the bank is reported as in the bank, and the setup as not
  ready: Wizard's Wardrobe withdraws only at a bank.
- **Only for setups the character can wear.** When Wizard's Wardrobe is
  showing another character's setups, no place is saved for them. If the
  ids cannot be read at all, no place is saved either, so nothing is
  called missing by mistake.
- **Older saves** carry no `where`. Each piece is then looked for among
  the items the same save listed, by name and trait, one held item to one
  piece. That finds an item like it, not that very item, and the page
  says "matched by name". Quality is left out of the match: the link is
  from the day the setup was saved, and a piece improved since is still
  the same piece.
- **Where a missing piece is.** A piece that is not on its character
  and not in the bank is looked for on the other characters, among the
  gear each one's latest save listed. Snapshot 0.9.60 puts the game's
  unique id (`GetItemUniqueId`) on every gear item in the bags, so the
  very item is found; a save without ids is matched by name and trait
  and marked "by name". Found on no character, it is said so: it may be
  in a guild bank or a house chest, which are never read.
- **Not encoded:** bag room to swap, or whether the bank is in reach.
- The player's own bank is read; guild and house banks never are.

### The calendar of raids and dungeons (`raids.ts`)

A run is the player's own plan (source `player`): what to run, a day and
time on the player's own clock, once or every week, a note, and
optionally the character going and the Wizard's Wardrobe page it brings.
A run holds no gear of its own: builds are made in one place only,
Wizard's Wardrobe (owner, December 2026).

- **What to run** is picked from one list, built from the model's own
  lists and not copied: the trials and arenas of `pithka.ts`, and every
  group dungeon of `skill-point-dungeons.ts`, each with the abbreviation
  `pithka.ts` gives it. The search matches the abbreviation (a leading v
  or n for veteran or normal is let through), the start of the name, the
  start of any word, then anywhere. A name of the player's own is kept
  as typed; a run's kind is whatever its name is in the list.
- **Checked only where both are linked.** With no character, or a
  character and no page, there is nothing to check and no mark is drawn.
- **Notifications are asked for, never assumed** (owner, December 2026).
  A run notifies only when the player ticks "Notify me", at the moments
  they pick from `NOTIFY_CHOICES` (a day, two hours, an hour, 30 or 15
  minutes before, or as it starts), kept on the run as `notify`. The
  moments are worked out here (`upcomingReminders`); `dueReminders`
  decides what to show now: each once, from its moment until the run
  starts, and only the nearest when several are due together, so a
  window opened late says one thing. Showing it is the browser's job
  from an open window (`components/raids/notifier.tsx`); whether this
  computer may is the browser's own permission, which is not stored by
  Nirnside. Not encoded: notifying with no Nirnside window open.
- Storage keeps a list of characters and, per character, an optional
  pick of setups; the window edits one character and the whole page.

- A linked page is found again in the character's latest save by zone,
  page number and name; by its name alone when the number moved; by its
  number when it has no name. A picked setup is found by its place and
  name, then by its name.
- A page or setup that is gone is said to be gone, never called ready.
- A run is ready when every character with a linked page is.
- The module reads no clock: callers say what today is.

## Who a character is

- **Race and alliance.** Each race has a home alliance; Imperials choose
  theirs. `allianceFit(race, alliance)` gives `home`, `chosen` (Imperial),
  or `any-race-any-alliance`: a Redguard in the Aldmeri Dominion means the
  account owns that bundle. Alliance is fixed at creation. Race decides
  the racial skill line (opens at level 5).
- **Class.** Three class lines per class, mapped from the catalog
  (`classLines()` in `src/lib/db/game-knowledge.ts`). `classLineup` reads a character's own lines, the ones
  subclassing swapped out, and borrowed ones with their source class, from
  the game's flags (`IsPlayerClassSkillLine`, `IsActive`). Subclassing
  rules (since Update 46): up to two lines replaced, at least one kept, one
  per other class. Class Mastery only while all three own lines are in.
  `equippedClassLines` is the save's plain answer to "which class lines
  are they playing": own lines flagged own and active, and the borrowed
  ones; null for a save without the flags (an older addon). A save with
  flags lists an own line only while it is equipped (seen on the owner's
  own save, Snapshot 0.9.73: an Arcanist with Herald of the Tome, Curative
  Runeforms and a borrowed Animal Companions, and no Soldier of Apocrypha
  line at all). `classLineup` does not use that yet: for such a save it
  still names all three own lines as native and none as swapped out
  (`docs/notes.md`).
- **Champion Points.** Craft (green), Warfare (blue), Fitness (red); 3600
  spendable, 1200 each, earned in turn; slottable stars work only on the
  bar, four slots per constellation.
- **Weapons.** A bar's weapons make one weapon line or none
  (`barWeaponLine`). A weapon line's abilities and passives work only while
  that bar holds its weapons (`lineUsableOnBar`). Some passives read the
  exact weapon types or the staff element (`readBar`).
- **Armor.** Each weight's line levels and scales with body pieces of that
  weight.

`readCharacter(character, classLines())` puts it all together: race fit,
class lineup, Class Mastery, sets per bar, each bar's weapon line and
element, armor per weight with its line, Champion Point slots, idle research.

The addon (0.9.42) records for each class line whether it is the
character's own and whether it is equipped, so swapped-out lines come from
the game.

## Curses: vampire and werewolf (`curses.ts`)

Each curse is a World skill line of its own, "Vampire" or "Werewolf",
that the game shows only while the curse is on. A cure, or an Armory
build without the curse, hides the line; its rank, its progress and each
skill's rank are kept by the game and return with the curse.

- **Sources.** UESP, Online:Vampire (progress is not lost by curing); the
  official forums on the Armory (swapping back restores the line without
  wiping progress); the game's interface code for what `GetSkillLineInfo`
  returns (name, rank, available, id, advised, unlock text, active,
  discovered).
- **On or off** is read from the save's lines: a curse line in a save,
  not marked `cured`, means the curse was on at that save. The addon's
  `isVampire` and `isWerewolf` read the wrong value until Snapshot 0.9.73
  and were never true, so the import sets them from the lines.
- **Kept.** The addon saves a line only while the game shows it, so a
  cured character's save has no curse line. Nirnside keeps the last
  reading of each curse line it has seen (`curse_records`) and shows it,
  dated, as not active.
- **Not known.** Since Snapshot 0.9.73 the addon also saves a curse line
  the game no longer shows where the game still says it was discovered,
  marked `cured`. Whether the game says that for a cured character has
  not been seen in a save. If it does, a character cured before Nirnside
  ever saw the curse shows its line too, from the game itself.
- **A vampire's stage** (1 to 4) is read from the save's effects, not
  from the addon's own field. The game's API has no function for it
  (asked of ZOS on the ESOUI forum in 2020, "New API functions
  IsVampire() / GetVampireStage()"), so the addon's field is always 0.
  The game shows the stage as an effect with its own ability id: 135397
  is stage 1 and 135399 stage 2 (seen in saves, with the game's names),
  135400 stage 3 and 135402 stage 4 (an addon author's published list in
  the same thread; not yet seen in a save). `vampireStageOf` reads it;
  a save with none of the four says nothing, and a page then says
  "Vampire" with no stage. It is the stage at the save.
- **Not encoded.** Whether a stage goes on changing while a character is
  logged out, and which curse excludes the other.

## Styles, Mundus, food, companions

- **Motifs.** Per character. Every character knows its own race's motif.
  A motif is a whole book or fourteen chapters (Axes … Swords). Each
  chapter covers its piece in every weight, or its weapon in one and two
  hands. Jewelry has no style. Reading a motif also unlocks the outfit
  style account-wide, and `styleKey` links the two.
- **Mundus.** Thirteen stones, one blessing at a time, two with five
  pieces of Twice-Born Star. Divines armor strengthens it, more on
  higher quality. Update 51 (live 28 September 2026) changed two: the
  Warrior now gives Weapon and Spell Damage, and the Apprentice 8% more
  experience and inspiration instead of Spell Damage. The numbers come
  from the game, never from here: a character's own blessing text from its
  saved buffs, and every stone's from the catalog scan (`mundus` domain).
  A save's blessing text also fills the catalog row (`learn.ts`). The
  amount too: the character's own (with its Divines pieces) from the buff,
  the stone's base from the catalog (`effects`, Snapshot 0.9.46, Catalog
  0.2.9), read with `GetAbilityDerivedStatAndEffectByIndex` and
  `GetAbilityAdvancedStatAndEffectByIndex`, as the game's Mundus tooltip.
  The game lists one amount under every stat it touches, and again as an
  advanced stat whose format describes the stat, not the amount (The
  Thief's rating arrives marked "percent"). `effectsText` says each amount
  once: advanced repeats of a plain amount are left out, and entries
  sharing an amount go under the game's first name for it.
- **Food and drink.** One buff at a time. Food raises maximum Health,
  Magicka or Stamina, drinks raise their recovery, and specialities mix
  both. Standard recipes touch one stat, difficult two, complex three.
  The catalog scan records every dish and its buff as the game's tooltip
  states it (`food` domain). A character's active food shows as a lasting
  buff with its timer; which dish it came from isn't knowable (docs/notes.md).
- **Riding.** Three lessons (speed, stamina, capacity) up to the caps the
  game reports, and when the next lesson opens, counted from the save.
  The lesson is shown as a daily (board column, character's Today), but on
  each character's own timer, so it stays known after the daily reset.
- **Companions.** Level 1–20, shared across the account. One bar with five
  abilities, and the ultimate at 20. Abilities cost no skill points and
  don't morph. Armor lines need five pieces of a weight. Rapport changes
  dialogue, not combat. Since addon 0.9.43 the account's companions come
  from the collection, and the one out at a save adds its level and
  rapport; the others keep what an earlier save saw (`readAccountCompanions`;
  a companion never seen out has no level yet).
  **Shared or per character** is the game's own help text: "Your
  companion's level and combat selections carry across all characters.
  Quest completion, rapport, costume, and mount overrides are determined
  separately for each player character." So since Snapshot 0.9.51 the
  account's row also carries the skill lines with every ability, the
  action bar, the gear and the outfit of the one that is out, and each
  character keeps its own rows: the introductory quest for every companion
  (`HasCompletedQuest(GetCompanionIntroQuestId)`), and rapport, costume
  and mount for the one out at that character's save. Rapport on the
  account's row (0.9.43 to 0.9.50) was the last character's and is no
  longer shown as the account's.
- **Keepsakes.** Account-wide collectibles the game marks
  `SPECIALIZED_COLLECTIBLE_TYPE_KEEPSAKE` (Collections, Upgrades), saved
  with their own description, hint and unlock state (Snapshot 0.9.51). The
  API has no link from a keepsake to its companion, so `keepsakeFor`
  matches on the game's text (the companion's name, then its perk's name)
  and leaves a keepsake unmatched rather than guess. `keepsakeMatch`
  goes by the surest thing the game says: the perk's ability id if the
  keepsake's reference id is that; then the perk quoted in the game's own
  sentence on every keepsake ("Permanently grants the passive "<perk>" to
  the bearer"); then the companion's name as a word; then the first part
  of a hyphenated name in the possessive ("Sharp's"). `assignKeepsakes`
  settles the surest matches first. From Snapshot 0.9.53 the save carries
  every companion's perk, so none of this needs a catalog scan.
- **One companion per save.** Level, skills, bar, gear, and a character's
  rapport exist in the API only for the companion that is summoned, and
  the addon reads at a save (logout, /reloadui) or on `/nirnside`. So a
  session that summons several records the last one, unless `/nirnside`
  is typed after each. The pages say so wherever a level is missing.
- **A companion's profile** (`/companions/<collectible id>`, one page for
  every look) puts the game's text in one place: description, perk,
  keepsake, racial passive, the recruiting quest and its zone, and every
  ability of every skill line with the game's own tooltip. Skills exist
  only for a companion a save has seen out. The page leads with the perk,
  then your progress if recruited or how to get them if not; tooltips,
  the story and the general rules are folded away. `keepsakeText` splits a
  keepsake's description into what it grants and its story. `COMPANION_BASICS` is the one
  copy of how companions work in general; `COMPANION_THEME` (reference,
  UESP Online:Companions) covers all eight, Tanlorin and Zerith-var
  included. Not encoded: what raises or lowers rapport (long,
  community-collected lists that change with patches).
- **The wallet** (`currencies.ts`). The game keeps a currency either on
  the account or on the character, and says which
  (`GetCurrencyPlayerStoredLocation`); the ones a character carries can
  also sit in the bank (`CanCurrencyBeStoredInLocation`). In the live
  game those are gold, Tel Var, Alliance Points and Writ Vouchers. From
  Snapshot 0.9.53 each character saves its whole `wallet` and the account
  saves `bankCurrencies`, both by asking the game those two questions for
  every currency type. An account total is every living character's own
  amount, as of that character's last save, plus the bank's:
  `carriedTotals`, reached through `accountWallet` (snapshot/roster.ts),
  which every page and the import use. Before 0.9.53 the addon asked a
  function that does not exist, so Writ Vouchers were read from the
  account's wallet, where the game keeps none, and banked Tel Var,
  Alliance Points and vouchers were never read: on those saves a
  character's vouchers are unknown (shown as a dash), not zero.
- **Collectibles** (Catalog 0.2.15, Snapshot 0.9.52). The catalog scan
  walks the Collections tree (`GetCollectibleCategoryInfo`,
  `GetCollectibleSubCategoryInfo`, `GetCollectibleId`) and keeps each
  collectible's description, hint, category and the game's word for its
  type. Outfit styles, houses and companions are left to their own
  models. A collectible the game lists only once unlocked
  (`GetCollectibleHideMode`) is left out until the account has it. The
  save carries only the unlocked ids. **Order** is the game's: categories
  and sub-categories by index; inside one, unlocked first, then
  `GetCollectibleSortOrder` (Catalog 0.2.16+; an older scan keeps the
  order it was read in), then name. One-item sub-categories are gathered
  (`foldSingles`). The Library reads the same tree with `everything`,
  which keeps what the window hides until owned. **Sources** are the game's hint and
  nothing else, and the game gives a hint for a minority (905 of 4,810 on
  a live scan, API 101051, December 2026). `readHint` sets the game's
  notes apart from the source (a note is a paragraph wholly inside color
  markup: "Multi-Rider Mount", "This pet cannot path when placed as a
  furnishing."); `sourceKind` sorts the source by its words (achievements,
  quests, events, Tamriel Tomes, antiquities, merchants, crown purchase or
  promotion), checked against that scan's sentences; `bySourceHint`
  gathers collectibles that share a sentence.
- **Crown Crates: not encoded, and no view.** The game does not tell an
  addon which collectibles come from crates. On that scan no hint reads
  "Acquired from … Crown Crates" (two hidden mounts mention a crate in
  passing); a crate's rewards are readable only while one is being
  opened; the store's listing functions are private; and
  `GetOnSaleCrownCrateId` returned a placeholder ("Crown Crate", "A
  mystery collection of items!", no icon). Snapshot 0.9.52 and 0.9.53
  read the crates and a Crown Crates view was built on the guess that
  hints name them. The scan showed otherwise, so the view, the Library
  tile and the addon read were removed (Snapshot 0.9.54).
- **Skyshards and skill points** (`skyshards.ts`). The game's list is
  read as the world map reads it: `GetNumSkyshardsInZone`,
  `GetZoneSkyshardId` and `GetSkyshardHint` for every zone, each
  skyshard filed under its zone's story zone
  (`GetZoneStoryZoneIdForZoneId`), and `GetSkyshardDiscoveryStatus` for
  what a character has absorbed or only seen (Snapshot 0.9.56). Skill
  points from them use the game's `NUM_PARTIAL_SKILL_POINTS_FOR_FULL` and
  its own count of pieces held (`GetNumSkyShards`). The same save keeps
  each character's completed quest ids (`GetNextCompletedQuestId`), their
  Alliance War rank and the points each level awards
  (`GetSkillPointsAwardedForLevel`).
- **Where skill points came from** (`skill-points.ts`). The check on
  everything else is the game's own total: Snapshot 0.9.57 counts spent
  points with the game's skills data (`ZO_SkillLineData:GetNumPointsAllocated`
  over every line but Class Mastery, ESOUI `playerskillsdata.lua`), and
  spent plus unspent is what the character has earned. Levels and
  skyshards are the game's; Alliance War rank counts one point a rank
  (UESP, Online:Skills). **Quests and dungeons are reference data**: the
  game does not tell an addon which quests or achievements award a point.
  - *Quests* (`skill-point-quests.ts`, 177 and the tutorials). Which
    quest ids count is Urich's Skill Point Finder's list (USPF 7.5.4,
    public source); names, kinds and zones are UESP's (category
    "Online-Quests with Skill Points", read through the wiki's API on
    2 December 2026). Where the two differ the file's header says what
    was done and why. Five quests UESP gives no id for cannot be told
    apart from USPF's ids alone (The Rift's three, Reaper's March's two):
    they share their zone's spare ids as a pool, so the count is right
    and a name is marked done only when all or none of the pool is. The
    five tutorials are one point between them.
  - *Dungeons* (`skill-point-dungeons.ts`). A group dungeon gives a
    point for its story quest (58 dungeons, and the solo version's quest
    in two of them: 60); a public dungeon gives one for its group event,
    which the game keeps as an achievement on the character (36);
    Maelstrom Arena gives one for its achievement. Quest and achievement
    ids are USPF's, 55 of the 58 quest ids agreeing with UESP's pages;
    dungeon names are the game's own (its achievement categories), public
    dungeons, zones and event names are UESP's. A character's
    achievements are already in every save, so public dungeons show
    without a new logout; group dungeons need the character's completed
    quests (Snapshot 0.9.57).
  - *The check.* On a real level 50 character saved by 0.9.57 the game's
    total (232) is met exactly: 64 levels, 74 skyshards, 12 ranks, 10
    quests, 45 group dungeon quests, 26 group events, 1 arena. That
    character's facts are the first test in `skill-points.test.ts`. One
    character is one check: it has few zone quests done, so most of the
    quest list has only the two references behind it.
  The page sets the sources beside the earned total and shows the
  difference as "not placed". **Not encoded:** the Folium Discognitum (2
  points, a reward choice in the Mages Guild's last quest that no API
  records; USPF infers it from what is left over) and a tutorial's point
  on a character with no tutorial quest completed. USPF also credits the
  Wailing Prison's skyshard to a character who skipped the tutorial
  (the game gives it without marking it absorbed); Nirnside counts only
  what the game marks, so such a character can show one point not placed.
- **Outfit styles.** The game's outfit window files a style under its
  visual armor type or weapon model type (`GetOutfitStyleVisualArmorType`,
  `GetOutfitStyleWeaponModelType`, named by `SI_VISUALARMORTYPE` and
  `SI_WEAPONMODELTYPE`), walking each enumeration in order, and sorts
  inside a heading by unlocked, item style name, sort order, name (ESOUI
  `outfitstylespanel_keyboard.lua`, `collectibledatamanager.lua`).
  Snapshot 0.9.55 saves the game's word and number for each style and the
  category's parent ("Armor Styles", "Weapon Styles"). Until 0.9.55 the
  addon grouped by item style and, when the game named none, used the
  outfit style's own id as an item style id, which filed styles under
  wrong names; that fallback is gone. A save from before 0.9.55 is filed
  by the weight it saved and, for weapons, the weapon in the name;
  Undaunted and Clothing cannot be told from it and wait unsorted.
- **The catalog's companions and houses** (Catalog 0.2.14). Both are
  collectibles, so the game says where each comes from
  (`GetCollectibleHint`) and what it is (`GetCollectibleDescription`). A
  companion adds race, gender, perk (`GetCompanionPassivePerkAbilityId`,
  with the ability's text) and recruiting quest with its zone; a house
  adds its zone, the game's class of house and its four furnishing limits
  (`GetHouseFurnishingPlacementLimit`). Not encoded: house prices (the API
  gives them only through the open store) and which activities raise
  rapport. House banks are never read.

Sources: UESP (Online:Crafting_Motifs, Online:Mundus_Stones,
Online:Divines, Online:Provisioning, Online:Recipes, Online:Rapport) and the
ZOS Companions System Guide.

## Values: every number the game shows

Anything saved that has a number in game keeps it, read the way the
game's own window reads it (ESOUI API 101051; the UI code in esoui/esoui
12.1.7). Snapshot 0.9.46 and Catalog 0.2.9:

| What | Game call | The game's window |
| --- | --- | --- |
| Character sheet | `GetPlayerStat` for the Stats window's rows; `GetAdvancedStatValue` over the Advanced Stats categories | Stats, Advanced Stats |
| Mundus amount | `GetAbilityDerivedStatAndEffectByIndex`, `GetAbilityAdvancedStatAndEffectByIndex` | Mundus tooltip |
| Lasting effects | `GetAbilityEffectDescription(buffSlot)` and the stat amounts above | Buff tooltip |
| Champion stars | `GetChampionSkillCurrentBonusText(id, points)` | Champion window |
| Gear | `GetItemLinkArmorRating`, `GetItemLinkWeaponPower`, `GetItemLinkTraitInfo`, `GetItemLinkEnchantInfo`, enchant charges | Item tooltip |
| Every item | `GetItemLinkValue` (sell value); `GetItemLinkOnUseAbilityInfo` and `GetItemLinkTraitOnUseAbilityInfo` (what using it does) | Item tooltip |
| Action bars | `GetSlotBoundId`, `GetSlotName`, `GetSlotTexture`, front and back | Action bar |
| Skills, sets, food | Already carried their numbers in the game's text | Tooltips |

Each stat keeps the game's constant name as `key` ("critical_damage"),
because the game's stat numbers can change between patches. `stats.ts`
words the values; it never works one out. A sheet value includes what was
active at the save (food, Mundus, passives), as in the game's window.

## Recipes and plans

Catalog 0.2.11 reads every provisioning recipe and furnishing plan the way
the crafting station and tooltip do (`provisioner.lua`), as the `recipe`
domain, keyed by what it makes (`recipe-<result item id>`):

| Fact | Game call |
| --- | --- |
| Name, list, station (craft) | `GetRecipeListInfo`, `GetRecipeInfo` |
| Skill requirements ("Requires Metalworking 3") | `GetRecipeTradeskillRequirement`, `GetTradeskillLevelPassiveAbilityId` |
| Recipe Quality requirement | `GetRecipeInfo` (`qualityReq`) |
| Ingredients and amounts | `GetRecipeIngredientItemInfo`, `GetRecipeIngredientItemLink` |
| What it makes: quality, stack, sell price, description | `GetRecipeResultItemInfo`, `GetItemLinkFlavorText` |
| A furnishing's category, theme, placement limit | `GetItemLinkFurnitureDataId`, `GetFurnitureDataInfo`, `GetFurnitureCategoryInfo` |

Snapshot 0.9.48 links each character's recipes to those entries by the
result item's id (`resultItemId`, by name on older saves) and saves the
character's level in each craft's level passive and Recipe Quality
(`craftLevels`, as the station checks them). `readRecipe` says whether a
character knows a recipe and can craft it: known and every requirement met.

What the game holds back, and how Nirnside fills it in:

- **Ingredients.** The game names a recipe's ingredients only to a
  character who knows it; for the rest it returns blank names and zero
  amounts. Those blanks are dropped on import (`CatalogRecipe`), and
  Snapshot 0.9.49 saves the ingredients of each character's known recipes.
  Each import fills catalog recipes that have none from those saves
  (`recipeIngredientsFromCharacters`, `fillRecipeIngredients`). A scan's own
  ingredients are never replaced, and a later scan that brings none keeps
  the learned ones (the catalog merge keeps stored values wherever the new
  entry is empty).
- **Furniture details.** `GetItemLinkFurnitureDataId` answers for few plans
  in a single pass: the item data loads lazily. Catalog 0.2.12 queues the
  plans still missing it and asks again up to three times, three seconds
  apart, pausing in combat, before it reports Done.
- **Patch.** Entries are filed under the scan's patch (`bundle.patch`)
  unless one names its own.

Not encoded: where a plan drops. The game has no call for it (it has
acquire hints only for scribing and skyshards).

## The game's rules: its own numbers first

Any number the game can report comes from the game. A hand-written value
is kept only as a fallback for saves that predate it, and each answer says
which one it is (`readRules(...).source`, the Setup health check "Game
rules"). Snapshot 0.9.47 and Catalog 0.2.10:

| Value | Game call | Reference until then |
| --- | --- | --- |
| Level cap | `GetMaxLevel` | 50 |
| Champion cap, per constellation | `GetMaxSpendableChampionPointsInAttribute` for one constellation; the cap is that for each of the three. Not `GetChampionPointsPlayerProgressionCap`: it answers 160, the rank the game's level filters stop at (two real saves, December 2026), and Snapshot stopped saving it in 0.9.66 | `CP_CAP`, `CP_PER_CONSTELLATION` |
| Champion bar slots | `GetRequiredChampionDisciplineIdForSlot` over the champion bar | `SLOTS_PER_CONSTELLATION` |
| Spent and unspent per constellation | `GetNumSpentChampionPoints`, `GetNumUnspentChampionPoints` | the stars' points added up |
| Ability ranks | `MAX_RANKS_PER_ABILITY` | `MAX_ABILITY_RANK` |
| Whose an achievement is | `GetAchievementPersistenceLevel(id)`: `ACHIEVEMENT_PERSISTENCE_ACCOUNT` or `ACHIEVEMENT_PERSISTENCE_CHARACTER` (ESOUI API documentation), saved on each trial, arena and dungeon record as `persistence` (Snapshot 0.9.65). `IsAchievementComplete` answers for the character logged in, so the addon keeps a list for each character. Two saves of December 2026: Maelstrom Arena's 1304 and 1305 are on some characters only, 1330 (Perfect Run) on every character of the account that has it. Not encoded: any list of which achievements are a character's own; the game says | `pithka.ts` (`characterBound`, `collectCompletedAchievementIdsFromSnapshot`) |
| Scribing: what a character has | `IsCraftedAbilityUnlocked(craftedId)` (the grimoire is bought) and `IsCraftedAbilityScriptUnlocked(scriptId)` (the script is learned), both for the character logged in. Each character has their own: a real save has 38 to 66 scripts a character and 67 between twenty (December 2026); ESO forums, "Are scribing items per character or across account?" (community). Saved by name: `scribingScripts`, and a grimoire as a crafted ability with `purchased`. Not encoded: which scripts a grimoire accepts and which combinations are valid (no scan carries it; see notes.md) | `scribing.ts` (`scribeIndex`: who knows, who owns, who can scribe) |
| Experience inside a skill line's rank | `GetSkillLineXPInfo(skillType, lineIndex)` returns `lastRankXP, nextRankXP, currentXP`; the skills window's bar is `currentXP - lastRankXP` of `nextRankXP - lastRankXP`, and the line is maxed when `nextRankXP` is 0 or equals `lastRankXP` (esoui/esoui 12.1.7: `playerskillsdata.lua` RefreshDynamicData, `skillscomponents_shared.lua` ZO_SkillInfoXPBar_SetValue). Saved as `xp: { into, of }` per line, absent at the last rank (Snapshot 0.9.63). Not yet seen in a real save | `rankFraction` in `progress/gains.ts` |
| Skill line caps | `GetSkillLineRankXPExtents` (Snapshot per character, Catalog per line): it answers for every rank that has a next one and returns nil at the last, so the last rank is one past the highest answered. Saved as `lastRank` (Snapshot 0.9.50, Catalog 0.2.13). Older saves' `maxRank` / `gameMaxRank` are one short; `reportedLastRank` reads both | `skill-caps.ts` seed |
| Skyshards per point | `NUM_PARTIAL_SKILL_POINTS_FOR_FULL` | `SKYSHARDS_PER_POINT` |
| Companion level cap | `GetNumExperiencePointsInCompanionLevel`, which the game's companion window asks for the companion that is out. At two real saves it answered nothing, and "level 1" was saved; a cap below 2 is read as no answer, and Snapshot 0.9.66 leaves it out and keeps a cap it read before. Not known: when the game does answer | `COMPANION_MAX_LEVEL` |
| Trait change cost | `GetItemRetraitCost` | `TRAIT_CHANGE_CRYSTALS` |
| Reconstruction cost, per set | `GetItemReconstructionCurrencyOptionCost` | the 75 to 25 curve |
| Daily and weekly reset | `GetTimedActivityTypeResetTimeS`. On API 101051 the daily kind answers 0 (two real saves) and the weekly kind a Tuesday at 03:00 UTC on EU. The reset hour stays the megaserver's reference hour; the weekly reset confirms it where both fall on one hour (`readRules`), and never moves it | EU 03:00, NA 10:00 UTC |
| Currency caps | `GetMaxPossibleCurrency` | none shown |

Also saved, not yet used: the rapport range (`GetMinimumRapport`,
`GetMaximumRapport`) and a companion's skill slots per level
(`GetCompanionNumSlotsUnlockedForLevel`). Which of those slots is the
ultimate isn't confirmed, so the ultimate's level stays the reference.

Kept as reference, because the API has no call for them: Class Mastery
points, the racial line's level, and the community pledge rotation.

## The catalog: one row per thing, the game's facts

Every catalog row has one id, from `game/catalog-ids.ts`: a kind prefix
and the name, lowercase, accents and apostrophes dropped ("Mother's Sorrow"
→ `set-mothers-sorrow`). Skill lines use `skillLineId` (Class Mastery's
carries its class); Champion stars are keyed by name alone, since a star's
name is unique and its constellation is a fact about it. Achievements and
dishes keep their own ids.

- **Import.** Every row, and every ability's line, is filed under its id,
  whatever id a scan or seed sent. The indexed columns come from the merged
  entry, so a scan that sends no class can't blank it.
- **Repair** (`catalog/heal.ts`, after every import and at every start):
  rows under any other id are folded into their one row (the higher-ranked
  source wins per field, the other fills gaps), a line's abilities move
  with it, and Class Mastery with no class is dropped. Champion stars get
  the constellation and type the characters' saves show; a star no save
  covers moves only when the scanned evidence agrees unanimously.
  Idempotent: a clean catalog is left as it is.
- **The game names things right** (Catalog 0.2.7, Snapshot 0.9.44): class
  lines carry their class, Champion stars are read by their constellation's
  position and asked whether they can be slotted, ultimates are marked.
- **The seed is the game's data.** `data/catalog/sets.json` and
  `champion-points.json` are copied from an in-game scan (set ids, zones,
  bonuses with numbers); hand-written facts were wrong.

What went wrong before (November 2026, found on the owner's own catalog):
ids built by the addon and by hand disagreed on apostrophes and wording, so
one thing was stored twice (Dawn's Wrath, Mother's Sorrow, Assassin's
Blade); the Champion scan filed every star under another constellation and
as passive; ultimates were stored as active; the seed's set ids were
invented. Tests in `catalog/skill-lines.test.ts` and
`catalog/catalog-heal.test.ts` fail if any of it comes back.

## Data health

`health.ts` checks what Nirnside holds against the game after the fact, and
Setup shows the result at the top (`db/health.ts` gathers the inputs). Each
check is a mistake the catalog really had, or a reason data may be stale,
with what fixes it:

| Check | A problem when | A note when |
| --- | --- | --- |
| Catalog ids | a row isn't under its one id | |
| Nothing stored twice | one name sits twice in a kind and place | |
| Class lines | a class line has no class | |
| Abilities and their lines | an ability's line is missing | |
| Champion stars | a star's constellation disagrees with the saves | the scan lists every star as passive (before Catalog 0.2.7) |
| Game catalog | | no in-game scan, or one from an older patch than the saves |
| Addons | | they declare an older API version than the game |
| Character saves | | a character was last saved by an older addon |
| Items in their place | | an item has no inventory tab |
| Latest save | | it is a week old or more |

Problems should never last: the catalog repairs itself at every start, so a
problem that stays is a new bug to trace to its root.

## The item index: where everything belongs

Every import brings the `game_items` table in line with the scan, keyed by
the game's item id:

- name, icon and piece kind;
- set id and set name;
- its place: an inventory tab and sub-tab (`category`, `subtype`), the
  game's item type ("Food") and finer kind, and who filed it;
- where the latest scan has it (bag, worn, collection), and first and last
  seen.

**Where it belongs.** `itemPlace` (item-category.ts) files each item: the
tab the game itself put it in (the addon asks the game's own inventory
filter), then, for gear the game didn't file, the tab its piece kind
belongs in. A name counts only through the model's parser of the game's
piece words; nothing else is guessed.

**What stays.** The index holds what the account holds now, plus every
piece of the set collection (which lists every piece of every set, owned
or not, so it describes the game). An item sold, deconstructed or
destroyed, or on a deleted character, leaves at the next import. A scan
with no items at all is ignored, so a broken file can't wipe it.

Queries: `getLearnedItem(itemId)` and `learnedItemsForSet(setId)` in
`src/lib/db/game-items.ts`.

## Deleted characters

The addon compares its characters with the game's own list at each save
(`GetNumCharacters`, `GetCharacterInfo`). A character no longer on it is
filed under `archivedCharacters`, and its bags are dropped from the save.
On import Nirnside leaves it out entirely: no character row, no bags, no
gold in the totals, and its roles and character-only targets are removed.
Photos of it stay; they are the player's own files.

- **By the game's id, not the name** (Snapshot 0.9.58). A new character
  can take a deleted one's name, so a saved character or item that carries
  the game's id is matched by that id alone. Before 0.9.58 the name also
  counted, and a deleted character stayed, or came back from the archive,
  whenever a new character had its name. The name still stands in for
  entries from very old saves that have no id.
- **A deletion is noticed at the next save**, not when it happens: addons
  do not run on the character select screen, so the save only changes
  after the player has been in the world on some character and logged
  out or reloaded.
- If the game's list does not contain the character being played, the
  list is taken as unusable and nothing is archived.

## Who uses the model

Every page and module reads game facts from here. Presentation stays
outside, keyed by the model's own values:

Game rules and game content live only in `src/lib/game/`. Modules outside
it present or store; they don't decide what the game is. Presentation of a
game fact (a link, a label, a color) stays outside, keyed by the model:
`collections/mythic-links.ts` links a mythic, and `db/vengeance-cleanup.ts`
applies the Vengeance rule to stored rows.

- `lib/classes.ts`: each class's crest and color, keyed by `CLASSES`;
- `lib/format.ts`: each alliance's color, keyed by `ALLIANCES`
  (`allianceAccent` reads any spelling);
- `lib/ui/game-colors.ts`: each constellation's color and the game's
  order (`constellationColor`, `constellationRank`);
- `lib/goals/types.ts`: target tiers' labels and colors (player plans,
  not game facts).

Builds (`lib/builds/slots.ts`, `traits.ts`), set briefs, the character
paper doll (`lib/characters/loadout.ts`), the sheet summary
(`lib/party/sheet.ts`) and the character page read slots, weights,
research lines and set counts through the model. Both character pages
(Party and Atlas) read the character through `readCharacter`, with the
catalog's Mundus text and the account's companions. Bag items are filed at
import (`fileItem`), so every inventory screen reads one place per item.

## Adding to the model

When a feature needs a game fact:

1. Look in `src/lib/game/` first.
2. If it's missing, add it there, with where it comes from (game constant,
   catalog scan or a documented source), and a test in `game.test.ts`.
3. Prefer having the addon report the fact from the game over writing it
   down by hand.
