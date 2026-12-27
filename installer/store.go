package main

import (
	"fmt"
	"os"
	"path/filepath"
	"time"
)

/**
 * The Microsoft Store build.
 *
 * The Store is the one free way to a download Windows does not warn about:
 * Microsoft signs the package itself (docs/going-live.md, §3). Its rules
 * change two things about how Nirnside runs:
 *
 *   - A Store app is installed and updated only through the Store. So the
 *     package carries the app and its Node.js runtime beside this launcher,
 *     and in this mode the launcher downloads nothing: no install wizard, no
 *     update of the app, none of itself. A new version is a new package.
 *   - The package's own folder cannot be written to. Player data and the
 *     log go to %LOCALAPPDATA%\Nirnside, the same place a direct install
 *     uses. What Windows does with that for a packaged app was measured by
 *     installing the package on a Windows runner (docs/store.md): where the
 *     folder does not exist, Windows keeps it in the package's own storage,
 *     and it goes when the app is removed; where a direct install already
 *     made it, the Store build reads and writes that same folder, so the
 *     player finds their account as they left it.
 *
 * It is the same Nirnside.exe as the direct download. What makes it the
 * Store build is the file store.json beside it, which only the package has.
 */
const storeMarker = "store.json"

// Where data and the log go when the program folder is the Store's. Empty in
// every other kind of install.
var storeData string

func isStorePackage(exeDir string) bool {
	if _, err := os.Stat(filepath.Join(exeDir, storeMarker)); err != nil {
		return false
	}
	return hasBundle(exeDir)
}

// The folder an install may write to: its own, unless it is the Store's.
func writableRoot(root string) string {
	if storeData != "" {
		return storeData
	}
	return root
}

// What the app is told about a Store install: where it is, and that updates
// are not its business.
func storeEnv() []string {
	return []string{"NIRNSIDE_STORE=1", "NIRNSIDE_SKIP_UPDATE=1"}
}

// Start the app the package carries. Nothing is fetched and nothing in the
// package is changed.
func (in *installer) launchStore(root string, quiet bool) error {
	if err := os.MkdirAll(filepath.Join(storeData, "data"), 0o755); err != nil {
		return fmt.Errorf("could not create Nirnside's data folder %s: %w", storeData, err)
	}
	log, err := openLog(storeData)
	if err != nil {
		return err
	}
	defer log.Close()
	in.set(func(s *jobState) {
		s.Phase = "installing"
		s.Dest = storeData
		s.Step = "Starting Nirnside"
		s.Percent = 10
	})
	if appAlreadyUp() {
		in.markReady()
		if !quiet {
			in.openAppOnce()
		}
		return nil
	}
	return in.launch(root, log, quiet)
}

// The whole run of a Store install: show the window, start the app, stay.
func runStore(exeDir string) {
	storeData = defaultInstallDir()
	// A packaged app is not started by a path, so the window is left as Edge names it (taskbar_windows.go).
	taskbarOff = true
	fmt.Println("From the Microsoft Store. Data:", storeData)
	holdJobForChildren()

	if appAlreadyUp() {
		fmt.Println("Already running — opening the app window.")
		_ = openLauncherWindow(appURL())
		return
	}

	in := newInstaller()
	in.set(func(s *jobState) {
		s.Launcher.Status = "Updated by the Microsoft Store"
		s.Dest = storeData
		s.Phase = "installing"
		s.Step = "Starting Nirnside"
		s.Percent = 5
	})
	launcherURL, err := in.serveLauncher()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		messageBox("Nirnside", err.Error())
		os.Exit(1)
	}
	_ = openLauncherWindow(launcherURL)

	go func() {
		if err := in.launchStore(exeDir, false); err != nil {
			in.set(func(s *jobState) {
				s.Phase = "error"
				s.Error = err.Error()
				s.Step = "Could not start Nirnside"
			})
			fmt.Fprintf(os.Stderr, "[nirnside] %v\n", err)
		}
	}()
	for {
		time.Sleep(time.Hour)
	}
}
