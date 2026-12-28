package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	githubZipRelease = "https://github.com/NemerK/nirnside/releases/download/latest/nirnside.zip"
	githubZipMain    = "https://github.com/NemerK/nirnside/archive/refs/heads/main.zip"
)

func (in *installer) runInstall(dest string, shortcut bool) error {
	if err := destAllowed(dest); err != nil {
		return err
	}
	if err := os.MkdirAll(dest, 0o755); err != nil {
		return err
	}
	in.set(func(s *jobState) { s.Dest = dest })

	log, err := openLog(dest)
	if err != nil {
		return err
	}
	defer log.Close()
	_, _ = fmt.Fprintf(log, "\n==== %s install ====\n", time.Now().Format(time.RFC3339))

	in.progress(4, "Creating the Nirnside folder", dest)

	// Ready-built release: download and run, nothing to compile on this PC.
	if ok, err := in.updateBundle(dest, log); err != nil {
		return err
	} else if ok {
		if err := copySelf(dest); err != nil {
			_, _ = fmt.Fprintf(log, "copy exe: %v\n", err)
		}
		if shortcut {
			in.progress(96, "Creating a desktop shortcut", "")
			if err := createShortcuts(dest); err != nil {
				_, _ = fmt.Fprintf(log, "shortcut: %v\n", err)
			}
		}
		return in.launch(dest, log, false)
	}

	rt := filepath.Join(dest, "runtime")
	if _, err := os.Stat(runtimeNode(dest)); err != nil {
		in.progress(8, "Downloading the app runtime", "A private Node.js copy for Nirnside only — not a system install.")
		ver, verr := lookupNodeLTS(in.client)
		if verr != nil {
			ver = fallbackNodeVersion
		}
		zipPath := filepath.Join(dest, "nirnside-node.zip")
		if err := downloadFile(in.client, nodeZipURL(ver), zipPath, nil); err != nil {
			return fmt.Errorf("could not download the app runtime: %w", err)
		}
		in.progress(32, "Unpacking the app runtime", ver)
		if err := extractZip(zipPath, rt, func(string) bool { return false }); err != nil {
			return fmt.Errorf("could not unpack the app runtime: %w", err)
		}
		_ = os.Remove(zipPath)
	} else {
		in.progress(32, "Using the app runtime already on this PC", "")
	}
	if _, err := os.Stat(runtimeNode(dest)); err != nil {
		return fmt.Errorf("the app runtime is missing after download (expected node in %s)", rt)
	}

	in.progress(40, "Downloading Nirnside", "From GitHub, onto this PC only.")
	appZip := filepath.Join(dest, "nirnside-app.zip")
	if err := downloadFile(in.client, githubZipRelease, appZip, nil); err != nil {
		if err2 := downloadFile(in.client, githubZipMain, appZip, nil); err2 != nil {
			return fmt.Errorf("could not download Nirnside: %v / %v", err, err2)
		}
	}
	in.progress(62, "Unpacking Nirnside", "")
	if err := extractZip(appZip, dest, skipExtract); err != nil {
		return fmt.Errorf("could not unpack Nirnside: %w", err)
	}
	_ = os.Remove(appZip)

	if err := copySelf(dest); err != nil {
		_, _ = fmt.Fprintf(log, "copy exe: %v\n", err)
	}

	in.progress(72, "Preparing the app", "First run takes a minute. Visual Studio is not used.")
	if err := npmInstall(log, dest); err != nil {
		return fmt.Errorf("could not prepare the app: %w", err)
	}

	in.progress(88, "Checking the local database", "")
	check := filepath.Join(dest, "scripts", "check-sqlite.mjs")
	if _, err := os.Stat(check); err == nil {
		if err := runNodeScript(log, dest, filepath.Join("scripts", "check-sqlite.mjs")); err != nil {
			return fmt.Errorf("the local database engine did not load: %w", err)
		}
	}

	in.progress(92, "Looking for Elder Scrolls Online", "Addons are copied if the game is on this PC.")
	installAddonsBestEffort(log, dest)

	if shortcut {
		in.progress(96, "Creating a desktop shortcut", "")
		if err := createShortcuts(dest); err != nil {
			_, _ = fmt.Fprintf(log, "shortcut: %v\n", err)
		}
	}

	return in.launch(dest, log, false)
}

func (in *installer) launchExisting(root string) error {
	return in.launchExistingMode(root, false)
}

// quiet is the in-window update: the browser is already open and reloads
// itself, so finishing must not open a second window.
func (in *installer) launchExistingMode(root string, quiet bool) error {
	if storeData != "" {
		return in.launchStore(root, quiet)
	}
	log, err := openLog(root)
	if err != nil {
		return err
	}
	defer log.Close()
	in.set(func(s *jobState) {
		s.Phase = "installing"
		s.Dest = root
		s.Step = "Starting Nirnside"
		s.Percent = 10
		if quiet {
			s.Step = "Updating Nirnside"
			s.Detail = "The window will reload with the new version."
		}
	})
	if appAlreadyUp() {
		in.markReady()
		if !quiet {
			in.openAppOnce()
		}
		return nil
	}

	if ok, err := in.updateBundle(root, log); err != nil {
		return err
	} else if ok {
		return in.launch(root, log, quiet)
	}

	in.progress(20, "Checking for updates", "")
	_ = runNodeScript(log, root, filepath.Join("scripts", "self-update.mjs"))

	if _, err := os.Stat(runtimeNode(root)); err != nil {
		return in.runInstall(root, true)
	}

	in.progress(45, "Updating the app", "")
	if err := npmInstall(log, root); err != nil {
		return err
	}
	check := filepath.Join(root, "scripts", "check-sqlite.mjs")
	if _, err := os.Stat(check); err == nil {
		_ = runNodeScript(log, root, filepath.Join("scripts", "check-sqlite.mjs"))
	}
	installAddonsBestEffort(log, root)
	return in.launch(root, log, quiet)
}

func (in *installer) launch(root string, log *os.File, quiet bool) error {
	url := appURL()
	if looksLikeNirnside() {
		in.markReady()
		if !quiet {
			in.openAppOnce()
		}
		return nil
	}
	if portBusy(appPort) {
		in.progress(97, "Starting Nirnside", "Closing the leftover copy from last time…")
		if err := reclaimAppPort(); err != nil {
			return err
		}
	}
	bundle := hasBundle(root)
	if !bundle && needBuild(root) {
		in.progress(94, "Building Nirnside", "First run takes a minute. Later clicks are faster.")
		if err := buildApp(log, root); err != nil {
			return err
		}
	}
	startDetail := "A browser tab will open."
	if quiet {
		startDetail = "This window will reload in a moment."
	}
	in.progress(98, "Starting Nirnside", startDetail)
	start := startApp
	if bundle {
		start = startBundle
	}
	cmd, err := start(log, root)
	if err != nil {
		return fmt.Errorf("could not start Nirnside: %w", err)
	}
	if err := waitReady(url, cmd, 3*time.Minute, func(waited time.Duration) {
		in.progress(98, "Starting Nirnside", fmt.Sprintf("Waiting for the app… %ds", int(waited.Seconds())))
	}, func() {
		// In-window Update asked us to restart. The browser keeps its loading
		// screen and reloads when the new server answers. Any other exit is
		// Stop: leave nothing running invisible.
		if in.relaunch.CompareAndSwap(true, false) {
			go in.relaunchInPlace(root)
			return
		}
		fmt.Println("[launcher] the app stopped — Nirnside is closed.")
		os.Exit(0)
	}); err != nil {
		logPath := filepath.Join(writableRoot(root), "nirnside-installer.log")
		if tail := strings.TrimSpace(tailFile(logPath, 1800)); tail != "" {
			return fmt.Errorf("%w\n\nLast lines from %s:\n%s", err, logPath, tail)
		}
		return fmt.Errorf("%w\nThe start log is %s", err, logPath)
	}
	// Ready means the window can be opened without a wait: the first page is drawn.
	in.progress(99, "Starting Nirnside", "Reading your last save and drawing the first page.")
	firstPage(url, firstPageLimit)
	in.markReady()
	if bundle && storeData == "" {
		go cleanupLegacyInstall(root)
	}
	if !quiet {
		in.openAppOnce()
	}
	fmt.Println()
	fmt.Println("Nirnside is running in the background.")
	fmt.Println("Reopen it from the shortcut any time; stop it from Nirnside settings.")
	fmt.Println("Browser:", url)
	return nil
}

// relaunchInPlace runs the normal update and build after an in-window Update
// stopped the server. The browser window stays open on its loading screen.
func (in *installer) relaunchInPlace(root string) {
	defer func() {
		in.mu.Lock()
		in.busy = false
		in.mu.Unlock()
	}()
	fmt.Println("[launcher] applying an in-window update…")
	if err := in.launchExistingMode(root, true); err != nil {
		in.set(func(s *jobState) {
			s.Phase = "error"
			s.Ready = false
			s.Step = "Could not update Nirnside"
			s.Error = err.Error()
		})
		fmt.Fprintf(os.Stderr, "[nirnside] update: %v\n", err)
	}
}

// Open the app exactly once. The launcher page that has been
// showing progress polls /api/state and navigates its own tab to the app when
// ready — so when that tab is still around, opening another one would show
// Nirnside twice. Only open a fresh window when nobody is polling (the launcher
// never opened, or the player closed it while the app was still starting).
func (in *installer) openAppOnce() {
	// Give a freshly opened launcher window a moment to load and start polling.
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		if in.launcherWindowWatching() {
			return
		}
		time.Sleep(400 * time.Millisecond)
	}
	_ = openURL(appURL())
}

func (in *installer) markReady() {
	in.set(func(s *jobState) {
		s.Phase = "ready"
		s.Ready = true
		s.Percent = 100
		s.Step = "Nirnside is ready"
		s.Detail = ""
		s.AppURL = fmt.Sprintf("http://127.0.0.1:%d/", appPort)
		s.Error = ""
	})
}
