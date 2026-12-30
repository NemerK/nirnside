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

- **Borrowed skill lines on the stage (30 December 2026): what is built,
  and what is not.** Aspect and Prism draw a character who plays borrowed
  lines in one of three ways, the player's choice (NIRNSIDE.md, "The
  Aspect look"). Still open:
  - *Seen only here.* Every design was checked by script (all 3,591 sets,
    four roles each, against the prototype's generator), and looked at for
    nine characters in Aspect and Prism at 1440 and 1180 wide. Nobody has
    seen it in the app's own window on Windows, and nobody has looked at
    all 3,591.
  - *Only one real lineup.* The owner's save has one character who
    subclasses (an Arcanist with the Warden's Animal Companions). The
    other eight looked at were made up on a copy of his database.
  - *A damage dealer and "no role" stand the same when still* for several
    lines: what differs is the throw, every eight seconds.
  - *Names in another language.* A line is known by its English name, as
    a class already is in this look. A save written by a client in another
    language gets the class's picture. The catalog's own line names could
    bridge that; not done.
  - *`classLineup` and a line the save does not list.* With the addon's
    flags, a swapped-out own line is simply absent from the save, and
    `classLineup` then still calls all three own lines native
    (`equippedClassLines` was added beside it rather than changing it).
    Pages that say "swapped out" could use the plainer answer.
  - *The prototype* is the canvas "Nirnside: mixed skill lines"; its
    generator is not in the repository. The app's recipes were held to it
    once, string for string, and are edited by hand from now on.

- **The gallery (29 December 2026): what is built, and what comes next.**
  Built: the library (one picture, many places), the wall, each
  character's and house's space, captions, stars, covers, the wall
  switch, the order, the viewer and slideshow, in every look. The owner
  has not used it yet. Next, in the order agreed:
  1. *The game's Screenshots folder.* The owner said yes to Nirnside
     reading it ("Both"): a picker over what the game saved, read only,
     a picked picture copied into the library. It needs the folder found
     (beside SavedVariables, `live/Screenshots`), the rules file and
     PRIVACY.md said so, and small copies made a page at a time by the
     browser (there is nothing on the server to resize with).
  2. *Covers around the app*: a character's cover on the roster, their
     page and Aether's map.
  3. *Albums* the player names, and ones that fill themselves from a run
     on the Calendar (the screenshots taken during it).
  4. *Screenshots that sort themselves*: the addon noting when each
     character logs in and out, so a screenshot is offered to whoever
     was played then. It changes the addon, so it waits for the owner's
     yes (asked 29 December 2026).
  5. A timeline (the wall by month) and a share picture (a character
     card as one image).
  Not done in what is built: tags; the wall's own order (only a space
  has one); a size for the tiles; nothing is stripped from a file yet
  (it matters when a picture is first shared, not before).
- **A picture by skill line, for subclassed characters (30 December 2026):
  an idea, not built.** The owner: "maybe we should make a version for
  every single subclass combination just for fun?", then "we'll need to
  divide each skill line with its own design, and at the same time make
  sure that nothing harms the animations of another and makes coherent
  sense". What makes it possible: the twenty-one pictures already are the
  twenty-one class skill lines (each role's picture was drawn from one
  line: a Warden's damage is Animal Companions, tank Winter's Embrace,
  healer Green Balance, and so on), and a save says which three lines a
  character has. What it needs: each line's picture cut to a part that
  keeps to its own ground (one line leads at the emblem, the other two
  take a side each), each in its own class's light, and rules for which
  line leads (the role's line if the character has it). To be shown to
  him as a prototype of a few mixed characters before anything is built,
  as the class pictures were.
- **The curses' marks and the vampire's stage (30 December 2026).** The
  marks on the ring were drawn and seen here on his roster (eight
  vampires, one werewolf); he has not seen them. The stage is read from
  the save's effects; stages 3 and 4 rest on an addon author's published
  ids and have not been seen in a save of his. Whether a stage goes on
  changing while a character is logged out is not known, so a page says
  it is as of the last save and nothing more. The addon still asks the
  game for a stage it never gets: harmless, and to be taken out with the
  next addon change rather than for its own sake.
- **Prism (30 December 2026): a trial, kept apart so it can be changed
  or cancelled.** Hours after Aspect shipped the owner asked for the two
  as one: "keep Aspect's special effects for characters, on Aether's App
  like experience", "as a fourth thingy, rather than replacing any, so we
  have leeway to change or cancel". Built that way: Prism is Aether's own
  shell, map and engine at `/prism` and Aspect's own stage on a
  character's card, with one small file where they meet. The Look menu
  now offers four: Prism, Aspect, Aether, Orrery.
  Decided by me, for him to overrule: the name; dark only (Aether's
  night, no switch), because the pictures are light on dark; a
  character's card darker than the other cards; the field behind it in
  the class's light; Cinzel for the name on the stage and Aether's faces
  for everything else; the map left exactly as Aether's.
  To hear from him: which of the three he keeps, once he has used them
  (if Prism wins, Aspect's own frame and first page may go, or Aspect may
  stay as the calmer one); whether the map should show the classes too
  (crests in their class's light); whether the entrance, which waits for
  the card to land, feels right after a flight or one motion too many.
  Not seen by anyone: on Windows in the app's own window; a flight into a
  character's card on a real graphics card.
- **Aspect (30 December 2026): what is built, what is not, what nobody
  has seen.** The owner did not take to Pulsar ("not happy with this
  theme at all") and asked for something sleek that stays with ESO, with
  each class's own animations; then for Tank, Healer and Damage Dealer as
  Nirnside's own roles with a picture each. He chose from a prototype and
  said "good enough for now, let's go with that" and "we can continue
  changing stuff after". Built: the official roles; the look's frame; a
  character's stage with all twenty-one pictures; the first page as
  crests. Pulsar and Metro are kept, out of the Look menu until ticked.
  Not built, in the order he heard: the first page as a night sky of the
  characters (he did not answer that question; it was my assumption);
  a small sign on each account page (skyshard beam, forge sparks,
  constellation, sunrise, campfire).
  To hear from him: whether the pictures sit well over real pages (in
  the prototype there were three cards under them, here there are full
  tables); whether the sky above the hero (40 px, so wings and standards
  are not cut by the strip) is worth the room; whether embers drifting
  over text are a pleasure after an hour (the switch is in Settings);
  whether "Damage Dealer" should read "DD" where room is short.
  Not seen by anyone: the look in the app's own window on Windows; how
  heavy the pictures are on his graphics card (they are transforms,
  opacities and a few blurs; the headless browser here drew them without
  trouble, which says little about his). Thin spots I know of: the
  Sorcerer's and Warden's role pictures rest on my own reading of what
  those roles use, not on a source; the Nightblade healer has the least
  to show. With subclassing a character's lines may not be their
  class's: the look goes by the class all the same.
- **Pulsar (29 December 2026): what is not settled or not seen.** The
  owner saw Metro and said he had hoped for "a wild crazy futuristic
  sci-fi look, something like Orrery but very different". Pulsar is that,
  built again without his input, and he has seen it only in pictures: the
  beam turning, the line that reads a page in and the console starting up
  are the look, and nobody has watched them on his computer. Metro is
  kept, out of the Look menu until he ticks it (Settings, Look). To hear
  from him: whether this is the sci-fi he meant; the two lights (cyan and
  violet); whether the beam is a pleasure or a distraction after an hour.
  Not built, and worth it if he likes the look:
  - a blip that flares as the beam passes it (left out: a hundred
    animated blips cost more than the one layer the beam is);
  - pointing at a character's name lighting their row in Contacts;
  - the scope on a character's own page, for their timers alone;
  - a light side. It is dark only, as Orrery and Lorebook are.
  Known: the save in the test database is twelve days old, so the scope
  was only ever seen with eight things on it. With a full roster in play
  it holds up to nine blips a spoke; they step aside from each other
  (`LANES`), which a test covers but no eye has judged.
  Found on the way: Craft's research table was wider than its column and
  pushed the page sideways in Party at 1180 (it only just fitted in the
  other looks). It is held to its column now and scrolls inside its own
  box there, which is still against "no table scrolls sideways": the
  table wants about 700 pixels and has 574 to 610 at that width. Its
  columns want dropping or its headers shortening.
- **Metro, the Look menu and the default look (29 December 2026): what
  is not settled or not seen.** The owner asked for a new look with no
  input from him, so all of Metro is a first proposal he has seen only in
  pictures. To hear from him: whether the transit idea reads at once or
  needs explaining; the five line colours; whether Central's three boards
  are the right first page; whether the lines' names ("Account line") are
  right. Not built, and worth it if he likes the look:
  - a line's own page (the Account line as a strip of its stations with
    each one's service), reached from the line's name in the rail;
  - a character's stop showing its own next departure in the rail;
  - a keyboard way along a line (Ctrl with an arrow, as Aether's glide);
  - the board's rows flipping when a timer runs out while it is watched.
  About the default: Orrery is opened by anyone **who has never chosen a
  look**. A player who has always used Atlas without ever picking it from
  a switcher has chosen nothing as far as Nirnside knows, and now opens
  in Orrery once; Atlas is in Settings (Look), and picking it there is
  remembered. The four looks out of the menu by default are whole and
  tested as before; if one is truly to go, that is a separate change (its
  addresses must redirect, as Ledger's do).
- **Aether (28 December 2026): what is not settled or not seen.** The
  owner has seen pictures of an earlier desktop version only, and none of
  the moving, which is the whole point of the look: what a flight feels
  like (its length, the spring, how far the camera dives) is his to say.
  It was flown in a sandbox browser with no graphics card, in light and
  in dark, with the owner's twenty characters; how smooth it is on a real
  computer has not been seen. Known and not done:
  - the browser's back and forward have no still to fly, so the page
    arrives by itself in the direction of the move (as a key press in
    the search does);
  - a still holds only what was in view (29 December 2026), so the fan
    shows a page as far as its card's foot and no further, and a list
    inside a page that was scrolled sideways out of view is not in it;
  - what a click costs before anything moves was measured in the sandbox
    (the click's own handlers, on the owner's data): Inventory 54 ms to
    14, Collections 43 to 22, Craft 42 to 31, the fan with six pages 387
    to 137. Craft is the heaviest left: everything on it is in view;
  - there is no pull or swipe: every move is a click or a key;
  - the pages inside the cards are the shared ones in Aether's colours.
    The owner first asked for "a whole new imagination" of them too, then
    said he meant the feel of moving; whether the insides should follow
    is open;
  - a tile for a part that is switched off leaves a hole on the map;
  - checks are by hand: `npm test` holds the figures and the stylesheet
    (`lib/aether/*.test.ts`), but nothing in it sees a card fly.
- **Motion everywhere** (28 December 2026) has not been seen by the owner
  on his computer; it was watched in a sandbox browser frame by frame.
  Chips, switches, picked rows and the ways out of windows, side panels
  and the search followed the same day. Open with him: whether the tones
  Settings plays should follow a click anywhere else (they do not:
  sounds are Settings' alone until he says otherwise); and whether three
  hundred milliseconds is right for a page on his screen, where
  "everything in an instant" was the earlier word (`MOTION` in
  `lib/ui/motion.ts` is the one place to change it). Not done: the Look
  menu and the character picker drop open with motion but close at once;
  a mark that is bright with dark words on it (Dailies' All, Still open,
  Finished) leaves the words it is flying to dark on dark for the tenth
  of a second before it arrives.

- **What's new on opening** (28 December 2026) has not been seen by the
  owner. Open with him: whether it should also list what came *before*
  an install's first sight of it beyond the newest five; whether the
  launcher's own panel should say "since you were last here" too (it
  shows the newest five of the same file and knows nothing of what was
  seen); and whether entries should carry more than a title and a
  sentence (a picture, a link to the page that changed). The entries
  from before 16 December 2026 were never written, so the log starts
  there.

- **The empty window after an update** (owner, 28 December 2026) was
  mended without being seen on his computer. Reproduced here with his
  save and two builds: the window reloaded on the new server's first
  sign of life and waited about three seconds on the update screen's
  last frame while the save was read; now it waits behind the screen and
  the reload takes a tenth of a second. A second way to a dead window
  was found on the way and closed (a timed redraw asked of a server that
  is gone). Not known: how long that wait was on his computer, and
  whether something else there also leaves the window empty. The update
  that brings this still runs the old page's code, so it can show once
  more; the launcher's part arrives with launcher 1.2.4 at the start
  after. If it shows after that, a screenshot of the window is the next
  step.

- **The launcher's window (December 2026): what is not settled or not seen.**
  - *The logo is settled* (27 December 2026): the standing stone. What is
    not done: the Store listing's screenshots and the ESOUI pages still
    show whatever they showed; the picture for the Store listing
    (`store/listing/icon-300.png`) is made and has to be uploaded by hand.
  - *Nobody has seen it in the real window yet.* It was checked in a
    sandbox browser at 900, 1280 and 1920 wide, against the launcher's own
    server, never in Edge's app window on Windows.
  - *The update screen in the app (27 December 2026) has not been seen in
    a real update.* It was driven in a sandbox browser with stand-ins for
    the launcher's answers (42%, 88%, an error, no launcher at all, the
    new version answering) in every look. What a real launcher reports
    while it updates, and how long the way out feels after a real
    restart, are for the owner's next update to show. An update started
    from a version older than this one still shows the old screen: the
    page that is open is the old version's.
  - *Settings (28 December 2026).* The whole-window Settings was looked at
    in a sandbox browser in all five looks, at 800 to 1920 wide, with the
    keyboard, with reduced motion, and with the guard on. Not done, and
    worth doing: the pieces it shows that were written before it keep
    their older dress inside the new page (the four setup steps, the
    health checks, the pictures); a character's own list of dailies and
    the roster's order are still set where they show, with no row here;
    the rail does not say when an update is ready (Updates and about
    does). **The sounds shipped unheard**: the notes are counted in the
    test browser and their volume is capped by a test, but nobody had
    listened; if they grate, change `SOUNDS` in `lib/settings/sound.ts`
    or turn the choice's default off. The small windows of the looks are
    drawings in each look's real colours, not pictures of the app.
  - *The taskbar icon (27 December 2026).* The owner saw it blurred; the
    cause and the cure are in `installer/taskbar_windows.go`. Seen on a
    GitHub Windows runner (build 26100, Edge, 100% scale) with a
    throwaway workflow that ran the old and the new launcher and took
    pictures of the taskbar: Edge's ID for the window was
    `MSEdge.127.0.0.1_/`; the helper set `NemerK.Nirnside` from its own
    process, by hand and when the launcher started it; the ID was still
    there forty seconds later; the helper outlived a launcher stopped
    under it; two normal Edge windows with Nirnside's page in a tab (ID
    `MSEdge`, titles ending "Microsoft Edge") were left alone; and the
    taskbar went from the scaled-up favicon to the icon file's own
    drawing. On the owner's PC the same day it drew, sharply, a mark two
    logos old: his install folder held a `nirnside.ico` from an early
    install and that file was looked at first (fixed: `installer/icon.go`;
    seen on the runner with an old icon planted beside the app's, and
    with no icon file at all, where the one inside the exe is drawn).
    Windows may go on showing the old picture for a shortcut or a pin
    made before, until its icon cache is renewed.
    Not seen, and for the owner's PC to show: a display scale
    above 100%; the app's own pages after the launcher's (the same
    window, so the same ID); a window pinned before this (a pin made
    from Edge's window stays Edge's: unpin it and pin the new button);
    whether a pinned *shortcut* gathers the running window under it (the
    shortcut carries no ID of its own yet). Not done: the Store build,
    where the relaunch command would have to be the package's identity
    and not a path. If Edge ever names its app windows another way, the
    helper finds nothing to name and the icon is blurred again; nothing
    else breaks. The throwaway workflow is not in the repository: to
    look again, run both launchers on `windows-latest`, take a
    screenshot, and push the pictures to a branch (artifacts cannot be
    fetched from every network).
  - *The window's size is whatever Edge last gave it.* Passing a size on
    the command line might also override the size the player set for the
    app's window, so it is left alone until that is tried on Windows.
  - *Waiting for a click.* It opens Nirnside by itself after 1.2 s, as
    before. The owner was asked whether it should wait for the button, as
    other launchers do, and said to go with it as shown.

- **Speed (December 2026): what is still heavy, and what it cost.**
  - *Atlas's Stickerbook, Collections and Inventory* still send
    everything they hold and draw all of it: 14, 16 and 7 MB a page and
    0.3 to 0.6 s on the server, as before. Party's pages of the same
    things send one category or one view at a time and are quick. Making
    Atlas's quick means giving them pages or tabs like Party's, which is
    a change to how Atlas looks, so it waits for the owner.
  - *A character's recipe and plan lists* are still about 0.6 MB (every
    recipe in the game, known or not, with its name). The Craft page and
    a character's Crafting tab send one character's. Sending only what is
    known, and reading the names from the recipe book the browser already
    has, would cut that again.
  - *Memory.* What is remembered costs about 160 MB while Nirnside sits
    idle just after it starts (about 320 MB against 160 MB before, on the
    owner's data). Once every page has been opened it holds no more than
    it did before (about 620 MB against 730 MB in one run of each; these
    move with the garbage collector).
  - *The browser keeps no pages of its own.* Next can keep a visited page
    in the browser and show it again with no request (`staleTimes`). Not
    used: it would show a page from before an import until its time ran
    out, against "everything works live", and the server now answers in
    tens of milliseconds anyway.
  - *The first click after a start* waits for the warm-up if it comes in
    the first seconds; the line across the top shows then.
  - *Measured in a sandbox* (two cores, headless Chrome on the same
    machine), not on the owner's PC: the numbers in the guide are for
    comparing before and after, not a promise for any one computer.

- **Curses kept (December 2026): what is still open.** Whether the game
  still calls a cured character's Vampire or Werewolf line "discovered"
  (the addon saves it marked `cured` if so, since 0.9.73): look at a save
  from a cured character. The kept reading shows on a character's Skills
  page only: the roster's skill-lines grid and the Planner still read the
  save's lines, so a cured character has no rank there. The vampire stage
  is never read. The roster's vampire and werewolf marks were never shown
  before this (the flags were always false) and appear after the next
  save is read.

- **The plan's bar works in the game on keyboard** (owner, 12 December
  2026, Snapshot 0.9.71: "seems to be working"). So following the header
  through `ZO_SkillLineInfo_Keyboard_Refresh` was what it needed, and the
  bar draws where it was worked out to. 0.9.72 takes the small numbers
  out of the list of lines, which he did not want beside the bar. Still
  open: the marks are off by default (`/nirnplan`); the gamepad footer's
  bar has never been seen; he has not sent a picture of the bar, so its
  look (height, the broken mark, the key's place) is only his word that it
  works.
- **Why the header never showed, as far as the owner's screenshot tells**
  (12 December 2026, Snapshot 0.9.70). His Skills window showed the
  list's marks ("7", "+10") and nothing by the header: no words, no bar.
  So "it showed" for 0.9.68 was the list's marks, and the header had never
  been drawn. His window has another addon in it (a figure written on the
  game's bar, two tick boxes above). The reading that fits: that addon put
  its own `RefreshSkillLineInfo` on `SKILLS_WINDOW` itself, which is then
  called in place of the class's function that 0.9.68 to 0.9.70 hooked, so
  picking a line never reached the marks, while the window's opening did.
  0.9.71 follows the header through the game's global
  `ZO_SkillLineInfo_Keyboard_Refresh` and the opening through the scene's
  callback, and `/nirnplan check` now counts how often each way of
  watching has spoken and says what the header holds. Not confirmed in
  the game; which addon it is, is not known.
- **0.9.69's bar did not show for the owner** (12 December 2026). His
  save shows he reloaded after the addon was updated, so the new file ran:
  the words showed as before and no bar. The cause is not known. 0.9.70
  gives every piece of the bar a drawing layer and level (the leading
  guess: a block of colour at the defaults lying under the window's
  background), draws the bar on its own inside `pcall` so that it cannot
  take the words or the list's marks with it, and adds `/nirnplan check`.
  If the bar is still missing, that line says whether it was made, where
  it stands on screen and the last mistake caught. Ruled out from the
  game's own code: a texture with a colour and no file does draw as a
  plain block when made from Lua (`ZO_SceneGraph:AddDebugTextureToNode`).
- **The plan's bar has not been seen in the game** (Snapshot 0.9.69, 12
  December 2026). The owner turned 0.9.68's marks on and they showed (so
  the hooks hold and a line is found by its name), then asked for the
  plan on the bar itself: 0.9.69 adds the plan's own bar under the game's.
  Its place comes from the same interface files (the header's bar ends 11
  above the header's foot, and the list's first heading starts 5 under
  it, so the bar is 8 high, 3 under the game's, with no numbers under
  it). Not seen: how the bar sits under the gamepad's footer bar.
- **The plan's marks, as first written** (Snapshot 0.9.68,
  12 December 2026). Where each label stands was worked out from the
  game's interface files and the code was run against stand-ins
  (`scripts/addon-checks/plan-marks.lua`, which says how to run it), under
  Lua 5.1 and 5.4. Not checked: how it looks, on keyboard or
  gamepad; other addons that draw in the same places. (That a line's name made
  from `ZO_SkillLineData:GetName()` is the one the snapshot saved was
  borne out when the owner's marks showed.)
  So the marks are **off by default** and the owner turns them on with
  `/nirnplan` to look. Turning the default on is a later change, after
  that. Also open: the gamepad's list rows carry no mark (they size
  themselves to their contents and a name can fill the row); Atlas's
  older planner does not say the plan is in the game; a target is matched
  by the line's name because a save carries no line id (adding the id to
  the save would let a plan survive a change of game language).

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
  so (Data health's "Reading the save", a notice in every frame).
  - *That file was rebuilt by hand* (10 December, the owner's word: best
    practice, nothing killed). The cut file carried the same `lastSnapshot`
    as the save Nirnside had read whole three hours earlier, so what the
    cut took away (seventeen characters, the set collection, the
    achievement records) was written again from the database, after the
    game's own text for everything before the cut. Checked two ways: for
    the three characters present in both, the rebuilt block holds every
    key and value of the game's; and Nirnside reading the rebuilt file
    gives a database identical to the one it had. The cut file is kept in
    `data/backup/`.
  - *Built since:* Nirnside keeps the last save it could read and can put
    it back (`snapshot/kept.ts`, guide §2).
  - *A smaller save, first step* (Snapshot 0.9.67): recipes and motifs
    are kept once for the account, and the save went from 88.7 to 42.4 MB
    (`snapshot/shared-books.ts`). What is left, by size, on that save:
    each character's skill lines with their texts (9.9 MB over twenty
    characters), the set collection (6.7), outfit styles (6.0), the bags
    (5.3), research (2.8), Wizard's Wardrobe setups (2.0), each
    character's completed achievements (2.1). The set collection and the
    outfit styles are mostly the game's own lists with an owned flag, so
    they are the next candidates for the same treatment; skill texts are
    each character's own numbers and are not.
  - *Not checked in the game:* 0.9.67's compaction ran on the owner's real
    save outside the game (the addon's own functions, under Lua 5.4; the
    game runs 5.1) and on a stand-in for the recipe and lore reads.
  - *Not checked on Windows:* putting a copy back replaces the file by a
    rename, which Windows refuses while another program holds the file
    open; and the folder is often inside OneDrive. Both were only run on
    Linux.
- **Scribed skills in the catalog.** After the morph strays were removed
  (December 2026), the owner's catalog still holds names a scribed skill
  took on the scanning character ("Sundering Soul", "Magical Burst",
  "Sundering Trample") as skills of their own beside the grimoire. Not
  looked into: what the game says ties one to its grimoire.
- **A class's line and "Everyone".** For a class's line the editor offers
  "Everyone" and "Every <class>", which cover the same characters, since
  another class is never counted (a line taken by subclassing included:
  `wrongClass` in goals/progress.ts). Left as two because targets saved
  under either exist.
- **The Planner's abilities** (December 2026). Not done: the search box
  over abilities still gives a flat list, one at a time; scripts are still
  picked one at a time, and a script not learned says "Not learned" twice
  in a character's plan (the line and the bar); Atlas's older planner
  keeps its own picker; ability targets are not in the plan the game
  draws (`Plan.lua` carries skill lines only). That a morph's owner "has"
  the first form is the reading of 407 morphed skills on the owner's save
  (every one with its first form at rank IV); "its last rank" on a first
  form reads that form's own saved rank.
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
