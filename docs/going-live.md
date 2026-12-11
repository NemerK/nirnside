# Going live

How Nirnside reaches other players: the addons on ESOUI and Minion, a
download people can trust, and later a web version with friends and sharing.
Researched 5 and 6 December 2026. Prices and availability are dated; check
them again on the day they matter.

Status words used below: **agreed** (the owner said so), **proposed** (the
recommendation; not yet confirmed), **open** (needs the owner's answer).

---

## 1. What ESO allows

- **ZOS's Add-on Terms of Use** (<https://account.elderscrollsonline.com/add-on-terms>,
  read 6 December 2026). Add-ons are for personal, non-commercial use. An
  add-on shared with others must carry this disclosure "in a Readme or
  similar .txt file", word for word:

  > This Add-on is not created by, affiliated with or sponsored by ZeniMax
  > Media Inc. or its affiliates. The Elder Scrolls® and related logos are
  > registered trademarks or trademarks of ZeniMax Media Inc. in the United
  > States and/or other countries. All rights reserved.

  ZOS may change the API or disable any add-on at any time, among other
  reasons for "evidence of commercial gain".
- **No real-time talk with the outside.** The ESOUI wiki: ZOS does not want
  addons to communicate with any source outside the game in real time. Lua
  has no network or file access; SavedVariables reach disk at a reload or
  logout (<https://www.esoui.com/forums/showthread.php?p=48497>).
- **The accepted pattern** is the one Nirnside already follows: an addon
  writes SavedVariables, a program outside the game reads the file later.
  Tamriel Trade Centre, ESO-Database, ESO-Hub and uespLog all work this way,
  each with a client that uploads. TTC also offers a web upload page for
  people who do not want to run a program.
- **ZeniMax's Terms of Service** (<https://www.zenimax.com/legal_terms>; the
  first five-sixths were read): section 9 bars unauthorized programs that
  copy or monitor the service or mirror its data stream; section 8 bars
  collecting other people's personal information. Nirnside's rules (only the
  SavedVariables file, only the player's own account) stay clear of both.

Not legal advice. Nobody here is a lawyer.

## 2. ESOUI and Minion

- Minion lists everything on ESOUI except outdated addons and two
  categories: "Developer utilities" and "ESO Tools & Utilities". An addon
  filed under either is invisible in Minion.
- Executables are refused on ESOUI except in a few specific cases, and are
  tested and decompiled (seen quoted on the ESO forum; not found on ESOUI's
  own rules page). TTC is such a case: its `Client.exe` ships inside the
  addon folder.
- **Agreed** (owner, December 2026): two plain-Lua listings, **Nirnside
  Snapshot** and **Nirnside Catalog** as its own optional listing, both
  under Data Mods. Since Nirnside ships its own catalog (§5), most players
  need only Snapshot. The app stays a download from our own page, linked
  from the description. `docs/esoui.md` has the listing text and the steps;
  every release builds the two zips.
- **Built:** Nirnside and Minion can both keep the addons up to date. The
  first plan was for the app to stop updating addons Minion manages, but
  the app cannot know that without reading Minion's own files, and players
  without Minion would be left behind. Instead both carry the same files
  for the same version, and the app never puts an older addon over a newer
  one (it used to copy its own over whatever was there, at every start).
- ESOUI has an update API (a zip and a token,
  <https://www.esoui.com/forums/showthread.php?p=39219>), so the release
  workflow can upload each addon version. The first upload is by hand.
- Checked against a real save (6 December 2026, Snapshot 0.9.61): the
  fields 0.9.59 and 0.9.60 added are there. Of 937 Wizard's Wardrobe
  pieces, 925 were placed by the game's unique item id and 12 by name;
  all 81 pieces not on their character were found on another one; 979 of
  3,488 items carry a unique id.

## 3. The download

- **Agreed:** the code is under the GNU Affero General Public License,
  version 3 (owner, December 2026). Anyone may use, change and share it;
  who shares or hosts a changed Nirnside must publish their changes.
- **A download Windows trusts, for free** (looked into on 11 December
  2026; Microsoft's and SignPath's own pages). Two different things stop a
  download: SmartScreen ("Windows protected your PC"), which asks whether
  this file or its signer is known, and an antivirus calling the file
  harmful. A signature answers the first only over time: since 2024 no
  certificate, at any price, skips the notice for a new signer. The one
  thing that does is the Microsoft Store.

  | Route | Cost | The notice | Open to the owner |
  | --- | --- | --- | --- |
  | Microsoft Store, as an MSIX package. Microsoft signs it | Free; a free individual account, identity checked | None, from the first download | Yes, worldwide |
  | SignPath Foundation signs `Nirnside.exe` | Free | Named publisher (SignPath Foundation); may still show until the file is known | If accepted: asks for "a certain verifiable reputation", which it does not define. The repository has no stars and a handful of downloads |
  | Azure Artifact Signing (was Trusted Signing) | About $10 a month | Shows until the signer is known | No: individuals only in the USA and Canada |
  | A certificate from an authority | From about $25 a year (Certum, open source) to several hundred | Shows until the signer is known | Yes, not free |
  | Unsigned, as now | Free | Always; and nothing carried over between releases while the file changed with every merge | |

  **Proposed, both free:**
  1. *The Store is the download.* **Built (December 2026):** the package,
     the launcher's Store mode and a workflow that installs the package on
     Windows and starts it ([store.md](store.md)). The Store rule that
     changes how Nirnside works: a Store app is updated only through the
     Store, and may not fetch and run new code itself. So the Store build
     carries the app inside the package instead of downloading it, and an
     update is a submission Microsoft checks (hours to a few days) rather
     than every merge. Where `data/` lives, and how an install made from
     `Nirnside.exe` carries over, were measured and are in store.md. Left
     to the owner: registering at storedeveloper.microsoft.com (an
     identity check), reserving the name, and submitting.
  2. *The direct download stays, and gets signed if SignPath agrees.*
     Ready in the repository: the licence, the code signing policy
     ([code-signing.md](code-signing.md)) with roles, privacy and removal,
     builds only on GitHub's runners, and (December 2026) a launcher that
     is the same file until its own source changes, so each signing is
     approved once per launcher and not once per merge. The owner turns
     on two-step sign-in on GitHub and applies at signpath.org/apply.
  3. *If an antivirus calls the file harmful* (Go programs that download
     and start other programs draw this): send it to Microsoft as its
     developer at microsoft.com/wdsi/filesubmission, which is free. A
     signature and the Store both make it rarer.

  Not found out: how Tamriel Trade Centre's client is signed. The other
  ESO tools looked at ship unsigned and say so on their download pages.
- GitHub Releases already serves the download for free. A small static page
  (GitHub Pages) can hold the download, this notice and PRIVACY.md. A domain
  is about $10 a year for .com and $14 for .app.

## 4. The web version

Nothing is built. The fixed points are in the rules file (§3).

- **Shape (proposed).** The local app is the client. With sync turned on
  (off by default) it uploads what it parsed after each import: about 4 to
  6 MB gzipped for a 20-character account, measured (the 85 MB SavedVariables
  file gzips to 4.2 MB; the 41 MB database to 5.9 MB). A drag-the-file page
  serves players who want no program.
- **The server copy is a mirror (proposed).** The player's own computer stays
  the source. An account unused for 12 months can be deleted and comes back
  on the next sync.
- **Database (proposed).** One SQLite file per player, as today, plus one
  small accounts database (sign-ins, friends, blocks, invites). Every query
  stays as it is; deleting an account is deleting a file; export is
  downloading it. Postgres would mean rewriting every query, and nothing
  planned joins across players.
- **Size.** 41 MB per player today, of which the catalog is about 8 MB and
  the item index 2 MB. With the catalog stored once (§5), about 33 MB a
  player: 33 GB per 1,000 players.
- **Server (proposed).** One small EU server running the same app, with
  nightly encrypted backups. In late 2026: about €10 a month for 4 cores,
  8 GB and a 256 GB disk (netcup VPS 1000), €3 to €5 for backup storage.
  Hetzner's cheapest plans were unavailable to order in autumn 2026 and its
  next tier was €19.49. Cloudflare's serverless platform does not fit: the
  app needs a disk and a long-running process.
- **Sign-in (proposed).** Pairing from the app with a one-time link. No
  email, no password, never ESO credentials.
- **Encryption (proposed).** An encrypted connection and an encrypted disk,
  not end-to-end: the server has to read a player's data to draw it for a
  friend.
- **Money (agreed).** Free, no ads, nothing taken in return. A fixed budget;
  if Nirnside outgrows it, pause new sign-ups.

### Friends and sharing

- A friend's view is the server opening the owner's file read-only and
  drawing the same page with the viewer set to "friend"
  (`src/lib/party/profile.ts`: `canSee`). Nothing is copied into the
  friend's account, so unfriending or setting a module to "Only me" takes
  effect at once.
- **Agreed (rules file):** nothing is shared by default. Every module starts
  as "Only me" (`PROFILE_VERSION` 2).
- **Proposed:** friends by invite link or code, accepted by both sides.
  Never a search by @name: a save can be edited to claim any name, and
  nothing outside the game can prove who owns an ESO account. A shared page
  says "as this player's save reports" and never feeds a ranking.
- **Proposed:** launch with "Only me" and "Friends". An unlisted link, then
  "Everyone", then shared pictures come later, once there is a way to report
  and remove a page or a picture.
- No directory or search across all players. Views across friends ("who of
  my friends has this set") open each friend's file, which is fine for tens
  of friends.

### Still open

- **Icons.** The local app fetches game icons from public hosts, one player
  at a time, and keeps them on that player's disk. A public server doing the
  same for everyone leans on those hosts and passes ZeniMax's art along.
  Ask one host for permission before the web version opens.
- **Privacy law.** Account and character names are personal data. EU
  hosting, a privacy page that says what is stored, a delete button, export.

## 5. One catalog for everyone

**Agreed** (owner, 6 December 2026), and built. Nothing in ESO's rules or in
the game makes each player scan; the earlier rule was the owner's.

- Nirnside ships one scan of the live game with the app
  (`data/catalog/published.json.gz`, about 800 KB). A fresh install has the
  whole Library with no scan.
- A player's own scan of the same patch wins over it, field by field. The
  newer patch wins between two scans, whoever made them.
- No player's scan or save is ever collected. The published scan is the
  owner's own; the scanner's account is left out of the file.
- What it costs: Nirnside now hands out the game's own names, tooltips and
  numbers, as ESO database sites and LibSets do, where before it handed out
  only code.
- What to know: tooltip numbers are the scanning character's. In the scan
  of 30 November 2026 Lava Whip reads 4944 Flame Damage; two characters'
  own saves on the same account read 4567 and 8803. The Library says whose
  scan it is, and a character's own pages show that character's numbers.
- After each live patch the owner scans again and runs
  `npm run catalog:publish` (guide §8 has the patch-day list). Nirnside
  itself says when that is due: from the first save on a new patch, the
  Library shows that the catalog is one patch behind.
- On the web version the catalog is stored once instead of once a player.

## 6. Steps

1. **Paperwork.** The disclosure everywhere, PRIVACY.md, profile modules
   start as "Only me", the licence (done, December 2026).
2. **ESOUI and Minion.** A real-game check of the newest addon; the two
   zips built by the release workflow; the installer change; the first
   upload by hand; the API token.
3. **A trusted download.** SignPath, the download page, a domain.
4. **Web version, private beta.** Accounts and pairing; the Sync switch;
   the server drawing each player's file; the drag-the-file page; backups,
   export, delete; 10 to 20 testers.
5. **Friends and sharing.** Invites, per-module visibility, the friend view,
   block and report.
