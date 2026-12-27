import { createHash } from "node:crypto";
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { watch, type FSWatcher } from "chokidar";
import { loadSnapshotFromFile } from "./load";
import { endsWhole, TAIL_BYTES } from "./whole-file";
import { keepSave } from "./kept";
import {
  locateSnapshot,
  candidatePaths,
  incomingPath,
  incomingCatalogPath,
  CATALOG_FILENAME,
  isBundledSamplePath,
  isIncomingPath,
  type SnapshotSource,
} from "./locate";
import { importSnapshot } from "../db/import";
import { getDb, getMeta, setMeta } from "../db";
import { bumpLive } from "../db/live";
import { planChanged } from "../db/plan-changed";
import { isBundledSampleAccount } from "./load";
import { loadReferenceCatalog, loadPublishedCatalog, loadCatalogFromLua } from "../catalog/load";
import { installAddons } from "../setup/install-addons";
import { clearUserConfig, getUserConfig, setUserConfig } from "../setup/config";
import { resolveUserPath } from "../setup/resolve-path";

/**
 * The "work-free" engine. Started once when the app boots (see instrumentation).
 * It finds the ESO SavedVariables file automatically, imports it, and then
 * watches it so every logout / ReloadUI refreshes the app on its own — no env
 * vars, no second terminal.
 *
 * If no ESO file exists yet (addon not run, or no ESO on this machine), it keeps
 * looking on an interval and picks it up the moment it appears. Setup can point
 * it at a folder/file at any time via rescanNow().
 */

export interface DataSourceStatus {
  kind: SnapshotSource["kind"];
  path: string;
  label: string;
  at: number; // last import time (ms)
  ok: boolean;
  error?: string;
  /** The file stops before its end: the game did not finish writing it (whole-file.ts). */
  cutShort?: boolean;
}

/** Whether the file at `path` stops before its end. False when it cannot be looked at. */
function isCutShort(path: string): boolean {
  let fd: number | null = null;
  try {
    fd = openSync(path, "r");
    const size = fstatSync(fd).size;
    const length = Math.min(size, TAIL_BYTES);
    const tail = Buffer.alloc(length);
    readSync(fd, tail, 0, length, size - length);
    return !endsWhole(tail.toString("utf8"));
  } catch {
    return false;
  } finally {
    if (fd != null) closeSync(fd);
  }
}

let started = false;
let watcher: FSWatcher | null = null;
let catalogWatcher: FSWatcher | null = null;
let debounce: NodeJS.Timeout | null = null;
let pollTimer: NodeJS.Timeout | null = null;
let catalogLoaded = false;

const LAST_LIVE_KEY = "lastLiveSnapshot";

function snapshotFingerprint(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function isSampleSource(src: SnapshotSource): boolean {
  return src.kind === "sample" || isBundledSamplePath(src.path);
}

function forgetIncomingChosenFile() {
  const cfg = getUserConfig();
  if (cfg.snapshotFile && isIncomingPath(cfg.snapshotFile)) {
    setUserConfig({ esoDir: cfg.esoDir });
  }
}

function liveAccountName(): string | null {
  try {
    const name = getMeta<{ displayName?: string }>("account")?.displayName;
    if (!name || isBundledSampleAccount(name) || name.toLowerCase() === "@unknown") return null;
    return name;
  } catch {
    return null;
  }
}

function rememberLiveSource(src: SnapshotSource) {
  if (isSampleSource(src) || src.kind === "uploaded" || isIncomingPath(src.path)) return;
  setMeta(LAST_LIVE_KEY, { path: src.path, kind: src.kind, label: src.label, at: Date.now() });
}

function lastLiveSource(): SnapshotSource | null {
  try {
    const prev = getMeta<{ path?: string; kind?: SnapshotSource["kind"]; label?: string }>(LAST_LIVE_KEY);
    if (!prev?.path || !existsSync(prev.path) || isBundledSamplePath(prev.path) || isIncomingPath(prev.path)) return null;
    const kind = prev.kind && prev.kind !== "sample" ? prev.kind : "eso";
    return { kind, path: prev.path, label: prev.label || "last live snapshot" };
  } catch {
    return null;
  }
}

/** Real SavedVariables only — never the bundled @AzuraStar fixture. */
function locateRealSnapshot(): SnapshotSource | null {
  const found = locateSnapshot(false);
  if (found && !isSampleSource(found)) return found;
  return lastLiveSource();
}

function doImport(src: SnapshotSource, reason: string) {
  if (isSampleSource(src)) {
    const real = locateRealSnapshot();
    if (real) {
      console.log(`[nirnside] ignoring sample data; using ${real.path}`);
      src = real;
    } else if (liveAccountName()) {
      console.log(`[nirnside] refusing to replace ${liveAccountName()} with sample data`);
      return;
    }
  }

  try {
    const hash = snapshotFingerprint(src.path);
    const prev = getMeta<{ hash?: string }>("snapshotHash");
    if (reason !== "startup" && reason !== "demo" && reason !== "upload" && prev?.hash === hash) {
      console.log(`[nirnside] (${reason}) snapshot unchanged — skip import`);
      // The same save as the one held, back on disk after a file that could not be read
      // (a kept copy put back): the failure no longer stands.
      const last = getMeta<DataSourceStatus>("dataSource");
      if (last && last.ok === false && last.path === src.path) {
        setMeta("dataSource", { kind: src.kind, path: src.path, label: src.label, at: Date.now(), ok: true });
        bumpLive(`readable-again:${reason}`);
      }
      return;
    }
    const snap = loadSnapshotFromFile(src.path);
    if (isBundledSampleAccount(snap.displayName)) {
      const real = locateRealSnapshot();
      if (real && real.path !== src.path) {
        console.log(`[nirnside] ${src.path} is the sample account; switching to ${real.path}`);
        doImport(real, reason);
        return;
      }
      if (liveAccountName()) {
        console.log(`[nirnside] refusing to replace ${liveAccountName()} with @AzuraStar`);
        return;
      }
      src = { kind: "sample", path: src.path, label: "sample data" };
    }
    const result = importSnapshot(snap);
    setMeta("snapshotHash", { hash, at: Date.now() });
    const status: DataSourceStatus = {
      kind: src.kind,
      path: src.path,
      label: src.label,
      at: Date.now(),
      ok: true,
    };
    setMeta("dataSource", status);
    if (!isSampleSource(src) && !isBundledSampleAccount(snap.displayName)) {
      rememberLiveSource(src);
      // A copy of every save read whole, so one the game cuts short or starts over can be put back (kept.ts).
      if (src.kind !== "uploaded") void keepSave(src.path, snap, hash).then((changed) => changed && bumpLive(`kept:${reason}`));
    }
    // Open windows redraw themselves from the new save.
    bumpLive(`import:${reason}`);
    // A save can bring other characters, or lines under other names: the game gets the plan again.
    planChanged(`import:${reason}`);
    console.log(
      `[nirnside] (${reason}) imported ${snap.displayName} from ${src.label} — ` +
        `${result.characters} chars, ${result.items} items, ${result.sets} sets`,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const cutShort = isCutShort(src.path);
    setMeta("dataSource", { kind: src.kind, path: src.path, label: src.label, at: Date.now(), ok: false, error: message, cutShort });
    bumpLive(`import-failed:${reason}`);
    console.error(`[nirnside] import failed for ${src.path}: ${message}${cutShort ? " (the file stops partway: the game did not finish writing it)" : ""}`);
  }
}

function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function beginWatch(src: SnapshotSource, reason = "startup") {
  if (isSampleSource(src)) {
    const real = locateRealSnapshot();
    if (real) src = real;
  }
  doImport(src, reason);

  // Sample data is static — no need to watch it.
  if (isSampleSource(src)) {
    console.log("[nirnside] Using bundled sample data. Run the app on your ESO PC to load your real account.");
    pollForRealFile();
    return;
  }

  watcher?.close();
  watcher = watch(src.path, {
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 400, pollInterval: 100 },
  });
  const trigger = (why: string) => {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => doImport(src, why), 600);
  };
  watcher.on("change", () => trigger("change")).on("add", () => trigger("add"));
  console.log(`[nirnside] Watching ${src.path} — logout or /reloadui in ESO to refresh automatically.`);
}

function pollForRealFile() {
  stopPoll();
  const tryNow = () => {
    const real = locateRealSnapshot();
    if (real) {
      stopPoll();
      console.log(`[nirnside] Detected real account file at ${real.path}.`);
      beginWatch(real, "detected");
      return true;
    }
    return false;
  };
  if (tryNow()) return;
  pollTimer = setInterval(tryNow, 3_000);
  if (pollTimer && typeof pollTimer.unref === "function") pollTimer.unref();
}

function catalogCandidates(): string[] {
  const snap = locateSnapshot(false);
  return [
    process.env.NIRNSIDE_CATALOG_FILE,
    incomingCatalogPath(),
    snap ? join(/* turbopackIgnore: true */ dirname(snap.path), CATALOG_FILENAME) : undefined,
  ].filter((p): p is string => !!p);
}

function applyCatalogFile(catalogPath: string, reason: string) {
  try {
    loadCatalogFromLua(catalogPath);
    bumpLive(`catalog:${reason}`);
    console.log(`[nirnside] catalog: applied in-game dump from ${catalogPath} (${reason})`);
  } catch (err) {
    console.error(`[nirnside] in-game catalog import failed: ${err instanceof Error ? err.message : err}`);
  }
}

/** Load the bundled reference catalog, then Nirnside's published scan, then overlay the player's own scan if present. */
function loadCatalog() {
  if (!catalogLoaded) {
    try {
      const ref = loadReferenceCatalog();
      console.log(`[nirnside] catalog: loaded ${ref.files} reference file(s).`);
    } catch (err) {
      console.error(`[nirnside] reference catalog failed: ${err instanceof Error ? err.message : err}`);
    }
    try {
      const published = loadPublishedCatalog();
      if (published.applied) {
        bumpLive("catalog:published");
        console.log(`[nirnside] catalog: applied Nirnside's published scan (${published.patch}).`);
      }
    } catch (err) {
      console.error(`[nirnside] published catalog failed: ${err instanceof Error ? err.message : err}`);
    }
    catalogLoaded = true;
  }

  const catalogPath = catalogCandidates().find((p) => existsSync(p));
  catalogWatcher?.close();
  catalogWatcher = null;
  if (!catalogPath) return;

  applyCatalogFile(catalogPath, "startup");
  catalogWatcher = watch(catalogPath, {
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 400, pollInterval: 100 },
  });
  catalogWatcher.on("all", () => applyCatalogFile(catalogPath, "change"));
}

/** Install/update our addons into any ESO AddOns folder found on this machine. */
function autoSetup() {
  try {
    const res = installAddons();
    if (res.addOnsDirs.length > 0) {
      const changed = res.installed.length + res.updated.length + res.upToDate.length;
      console.log(
        `[nirnside] auto-setup: ${res.addOnsDirs.length} AddOns folder(s); ` +
          `${res.installed.length} installed, ${res.updated.length} updated, ${res.upToDate.length} up-to-date` +
          `${res.newer.length ? `, ${res.newer.length} newer than this Nirnside's and left alone` : ""}.`,
      );
      setMeta("autoSetup", {
        addOnsDirs: res.addOnsDirs,
        changed,
        installed: res.installed,
        updated: res.updated,
        errors: res.errors,
        at: Date.now(),
      });
    } else {
      setMeta("autoSetup", { addOnsDirs: [], changed: 0, installed: [], updated: [], errors: [], at: Date.now() });
    }
  } catch (err) {
    console.error(`[nirnside] auto-setup failed: ${err instanceof Error ? err.message : err}`);
  }
}

/**
 * Re-run addon install, catalog overlay, and snapshot locate/watch.
 * Safe to call from Setup after the user points at a folder.
 */
export function rescanNow(reason = "rescan"): DataSourceStatus | null {
  forgetIncomingChosenFile();
  autoSetup();
  loadCatalog();
  // The addon folder may be new, or put back by an update: the plan goes into it again.
  planChanged(reason);

  const found = locateRealSnapshot();
  if (found) {
    stopPoll();
    beginWatch(found, reason);
    return getMeta<DataSourceStatus>("dataSource");
  }

  console.log(
    "[nirnside] No SavedVariables found yet. Looking in:\n  " +
      candidatePaths().slice(0, 8).join("\n  ") +
      "\nPoint Nirnside at your ESO folder in Settings, or enable the addon and log out once.",
  );
  pollForRealFile();
  return getMeta<DataSourceStatus>("dataSource");
}

export function startAutoImport() {
  if (started) return;
  started = true;
  rescanNow("startup");
}

/** Point Nirnside at a folder or SavedVariables file the user chose. */
export function applyUserPath(raw: string): { ok: boolean; error?: string } {
  const resolved = resolveUserPath(raw);
  if (!resolved.ok) return { ok: false, error: resolved.error };

  if (resolved.kind === "catalog") {
    try {
      loadCatalogFromLua(resolved.file);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    const root = dirname(dirname(resolved.file));
    setUserConfig({ esoDir: existsSync(root) ? root : undefined });
    rescanNow("setup-catalog");
    return { ok: true };
  }

  if (resolved.kind === "snapshot") {
    setUserConfig({ snapshotFile: resolved.file, esoDir: resolved.esoRoot });
    rescanNow("setup-file");
    return { ok: true };
  }

  setUserConfig({ esoDir: resolved.esoRoot });
  rescanNow("setup-folder");
  return { ok: true };
}

function findLocalCopyOf(bytes: Buffer): string | null {
  const want = createHash("sha256").update(bytes).digest("hex");
  for (const p of candidatePaths()) {
    if (!existsSync(p) || isIncomingPath(p) || isBundledSamplePath(p)) continue;
    try {
      if (createHash("sha256").update(readFileSync(p)).digest("hex") === want) return p;
    } catch {
      /* skip unreadable */
    }
  }
  return null;
}

/** Drop a SavedVariables lua into data/incoming and import it. */
export function applyUploadedLua(filename: string, bytes: Buffer): { ok: boolean; error?: string } {
  const lower = filename.toLowerCase();
  if (!lower.endsWith(".lua")) return { ok: false, error: "Please drop a .lua SavedVariables file." };

  const dest = /catalog/i.test(filename) ? incomingCatalogPath() : incomingPath();
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, bytes);
  if (/catalog/i.test(filename)) {
    try {
      loadCatalogFromLua(dest);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  } else {
    const local = findLocalCopyOf(bytes);
    if (local) {
      const resolved = resolveUserPath(local);
      if (resolved.ok && resolved.kind === "snapshot") {
        setUserConfig({ snapshotFile: resolved.file, esoDir: resolved.esoRoot });
      } else {
        setUserConfig({ snapshotFile: local });
      }
    }
  }
  rescanNow("upload");
  return { ok: true };
}

export function resetSetupPath(): void {
  clearUserConfig();
  rescanNow("reset-setup");
}

/** Opt-in: import the bundled sample account so users can tour a populated app. */
export function loadSampleData(): boolean {
  const real = locateRealSnapshot();
  if (real) {
    console.log(`[nirnside] demo blocked — a live snapshot is at ${real.path}`);
    beginWatch(real, "demo-blocked");
    return false;
  }
  const sample = join(process.cwd(), "data", "sample", "Nirnside.lua");
  if (!existsSync(sample)) return false;
  doImport({ kind: "sample", path: sample, label: "sample data" }, "demo");
  pollForRealFile();
  return true;
}

/** Leave the sample account and reload the live snapshot when we have one. */
export function exitDemo(): void {
  const real = locateRealSnapshot();
  if (real) {
    beginWatch(real, "exit-demo");
    return;
  }
  clearAccountData();
  pollForRealFile();
}

/** Clear the imported account (returns the app to its honest empty state). */
export function clearAccountData(): void {
  try {
    const db = getDb();
    db.exec("DELETE FROM characters; DELETE FROM items; DELETE FROM stickerbook; DELETE FROM achievements;");
    db.prepare("DELETE FROM meta WHERE key IN ('account','dataSource')").run();
    bumpLive("cleared");
  } catch (err) {
    console.error(`[nirnside] clear failed: ${err instanceof Error ? err.message : err}`);
  }
}
