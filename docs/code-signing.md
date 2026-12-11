# Code signing policy

**Where this stands (11 December 2026).** `Nirnside.exe` is not signed yet,
so Windows shows its "Windows protected your PC" notice the first time it
is opened. This page is the policy Nirnside holds to once it is signed,
how to check a download meanwhile, and how to remove Nirnside. The routes
to a signed download, and what each costs, are in
[going-live.md](going-live.md) (§3).

Nirnside will apply for free code signing from
[SignPath.io](https://signpath.io) with a certificate by the
[SignPath Foundation](https://signpath.org). If the application is
accepted, this line becomes true and stays here: free code signing
provided by SignPath.io, certificate by SignPath Foundation. The publisher
Windows names is then SignPath Foundation, which vouches that the file was
built from this repository.

## What is built, and from what

| File | Built from | By |
| --- | --- | --- |
| `Nirnside.exe` (the launcher: installs, starts and updates the app) | `installer/` in this repository | The *Pack download* workflow on GitHub's own runners (`.github/workflows/pack-zip.yml`) |
| `nirnside-win-x64.zip` (the app the launcher downloads) | The rest of this repository | The same workflow, on Windows; the launcher checks it against the SHA-256 in `nirnside-win-x64.json` before using it |
| Node.js (the runtime the launcher downloads once) | Node.js's own release | nodejs.org; not built or changed by Nirnside |
| `NirnsideSnapshot.zip`, `NirnsideCatalog.zip` (the in-game addons) | `addon/` | The same workflow; plain Lua text |

Nothing is built on a maintainer's computer. Only `Nirnside.exe` is a
program Windows judges, and only it is signed.

The Microsoft Store build ([store.md](store.md)) is the same launcher and
app in one package, made by the *Store package* workflow. Microsoft signs
that package; no certificate of the project's is involved.

`Nirnside.exe` is the same file, byte for byte, until the launcher's own
source changes: it is stamped with the last commit under `installer/` and
built by one pinned Go toolchain with `-trimpath`. Anyone can build it
from that commit and get the same file. The product name in the file is
Nirnside.

## Who does what

| Role | Who | What it means |
| --- | --- | --- |
| Author | [@NemerK](https://github.com/NemerK) | May change the source |
| Reviewer | [@NemerK](https://github.com/NemerK) | Reads every change that comes from anyone else, as a pull request, before it is merged |
| Approver | [@NemerK](https://github.com/NemerK) | Approves each request to sign a file, by hand |

The same person owns the repository, the releases and the signing.
Two-step sign-in on the GitHub account and on the signing account is a
condition of signing, and is turned on before the first file is signed.

## Privacy

Nirnside runs on your own computer and uploads nothing about your account.
[PRIVACY.md](../PRIVACY.md) lists what it reads, what it keeps, what it
writes outside its own folder, and every host it connects to: GitHub for
updates, nodejs.org once for the runtime, and three sites for the game's
icons.

## Checking a download

Download only from this repository's
[releases](https://github.com/NemerK/nirnside/releases/latest). GitHub
shows each file's SHA-256 there. To compare, in PowerShell:

```
Get-FileHash .\Nirnside.exe -Algorithm SHA256
```

Once the file is signed, its Properties window has a Digital Signatures
tab naming the signer.

## Removing Nirnside

Installed from the Microsoft Store: remove it like any app (Settings,
Apps). If you never used `Nirnside.exe`, that removes your data too; the
addons in step 4 below are still yours to delete.

Installed with `Nirnside.exe`: Nirnside adds nothing to the Windows
registry and installs no service.

1. Close Nirnside.
2. Delete the folder `%LOCALAPPDATA%\Nirnside`. Your database is in its
   `data` folder: copy that somewhere first if you want to keep it.
3. Delete the two shortcuts named Nirnside: on the Desktop, and in the
   Start menu (`%APPDATA%\Microsoft\Windows\Start Menu\Programs`).
4. In `Documents\Elder Scrolls Online\live\AddOns`, delete the folders
   `NirnsideSnapshot` and `NirnsideCatalog` (or remove them in Minion). The
   files they saved are `NirnsideSnapshot.lua` and `NirnsideCatalog.lua` in
   `SavedVariables`, beside `AddOns`.
