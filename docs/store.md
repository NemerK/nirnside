# Nirnside in the Microsoft Store

The Store is the one free way to a download Windows does not warn about:
Microsoft signs the package itself, and a Store app is never held up by
"Windows protected your PC" (why, and what the other routes cost:
[going-live.md](going-live.md), §3). This page is how the Store build
works, what was checked, and what the owner does to publish it.

## What the Store build is

The same `Nirnside.exe` as the direct download, inside a package (`.msix`)
with the app and the Node.js runtime beside it. A file `store.json` in the
package tells the launcher it is the Store build (`installer/store.go`),
and then:

- **It downloads no program code.** No install wizard, no update of the
  app or of the launcher, no Node.js download. A Store app may be updated
  only through the Store, so a new version is a new package that Microsoft
  checks before players get it.
- **The app does not look for updates** and Setup says the Store updates
  it. A Store install does not contact GitHub.
- **Data goes to `%LOCALAPPDATA%\Nirnside`**, as for a direct install,
  because the package's own folder cannot be written to. What Windows
  does with that was measured on a Windows runner (below), not assumed:
  - a player who never had Nirnside: Windows keeps the folder in the
    package's own storage. Removing the Store app removes their data;
  - a player who used `Nirnside.exe` before: the folder already exists,
    and the Store build reads and writes that same folder. They find
    their account as they left it, and removing the Store app leaves it.

Everything else is the same program: the addons are installed into the
game's `AddOns` folder, the save is read from `SavedVariables`.

## How it is built and checked

The *Store package* workflow (`.github/workflows/store-package.yml`) runs
on Windows for every change to the launcher or the package, and on every
merge:

1. builds the app and the launcher as a release does;
2. lays the package out (`scripts/make-store-package.mjs`): launcher,
   `store.json`, `app/`, `runtime/node.exe`, the pictures, the manifest
   (`store/AppxManifest.xml`);
3. indexes the pictures and packs the `.msix` with the Windows SDK;
4. **installs it on the runner and starts it the way Windows starts a
   Store app**, twice: with no Nirnside folder on the machine, and with
   one. Each time the app must answer, every look must load, Setup must
   say the copy came from the Store, and the database must exist; the
   run prints where it landed. Then the package is removed.

The package is signed there with a certificate made for that one run, only
so the runner will install it. The package for the Store is not signed by
us at all: the Store signs it.

Two things that were found by installing it rather than by reading about
it: the packer silently leaves out links, and the built app reaches its
database module through one (the first package started and answered every
page with an error); and where the data lands depends on whether the
folder was already there.

## What the owner does

Nothing here can be done for you: Microsoft checks who you are.

1. **Register**, free, at <https://storedeveloper.microsoft.com> as an
   individual. It asks for a Microsoft account and an identity check. The
   publisher name players will see is chosen here.
2. **Reserve the name** Nirnside: in Partner Center, a new app of the
   kind "MSIX or PWA".
3. **Send three values** from the app's *Product identity* page:
   `Package/Identity/Name`, `Package/Identity/Publisher` (it starts with
   `CN=`) and `Package/Properties/PublisherDisplayName`. They go into the
   repository as the variables `STORE_IDENTITY_NAME`, `STORE_PUBLISHER`
   and `STORE_PUBLISHER_DISPLAY`. From then on every run of the workflow
   also builds the package for the Store and keeps it for 30 days as
   *Nirnside-store-package* (on the run's page, under Artifacts).
4. **Submit:** upload that `.msix` under Packages, and fill the listing
   from [`store/listing/listing.md`](../store/listing/listing.md), with
   the pictures beside it. Checking takes Microsoft from hours to a few
   days.
5. **Afterwards** the Store gives the app a link. It becomes the main
   download on the website and in the README; `Nirnside.exe` stays as the
   second way.

An update is step 4 again with a newer package. The version is
`1.0.<run number>.0`, so every package is newer than the one before.

## Not known yet

- Whether Microsoft's testers accept it as it is. Two things they may
  question, both said plainly in the listing's notes: Nirnside's window is
  a Microsoft Edge app window on a page served from this computer, and a
  small background process stays after the window is closed.
- How it behaves for a player who installs the Store build first and the
  direct download afterwards: the direct install then creates the real
  folder, and the Store build would switch to it and seem to have lost
  its data, which is still in the package's storage. One to tell players:
  pick one.
