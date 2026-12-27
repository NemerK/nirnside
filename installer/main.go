package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

// The launcher's window: its page, and the two typefaces the page is set in
// (SIL Open Font License; fonts/OFL-*.txt). The window asks nobody else for
// anything it draws.
//
//go:embed launcher.html fonts/outfit.woff2 fonts/figtree.woff2
var wizardFS embed.FS

func main() {
	if runtime.GOOS != "windows" {
		fmt.Fprintln(os.Stderr, "This installer is the Windows app.")
		fmt.Fprintln(os.Stderr, "On macOS or Linux, run ./start-nirnside.sh instead.")
		os.Exit(1)
	}

	// Started again by itself to give Nirnside's window its place on the
	// taskbar (taskbar_windows.go): that and nothing else.
	if len(os.Args) > 1 && os.Args[1] == taskbarHelperArg {
		runTaskbarHelper(os.Args[2:])
		return
	}

	fmt.Println(launcherBanner())

	exe, _ := os.Executable()
	exeDir := filepath.Dir(exe)
	// A Microsoft Store install carries the app and is updated by the Store:
	// none of the install and update machinery below applies (store.go).
	if isStorePackage(exeDir) {
		runStore(exeDir)
		return
	}
	cleanupSwapArtifacts(exeDir)
	existing := detectExistingRoot(exeDir)
	if existing != "" && existing != exeDir {
		cleanupSwapArtifacts(existing)
	}

	// ---- Launcher layer: keep the launcher itself current, independently of
	// the app. Runs before everything else and can never block startup.
	launcherStatus := "Checking…"
	if os.Getenv("NIRNSIDE_SKIP_UPDATE") != "1" && os.Getenv("NIRNSIDE_LAUNCHER_CHECKED") != "1" {
		launcherRoot := existing
		if launcherRoot == "" {
			launcherRoot = exeDir
		}
		status, restart := checkLauncherUpdate(launcherRoot, "https://api.github.com")
		launcherStatus = status
		if restart {
			restartLauncher(exe, os.Args[1:]...)
		}
	}

	if existing != "" {
		syncLauncherIntoInstall(existing)
		// A shortcut made long ago points at an icon in the install folder: keep that one today's (icon.go).
		if refreshOldIcon(existing) {
			fmt.Println("[launcher] the old icon in the install folder is now the app's own.")
		}
	}

	holdJobForChildren()

	// Already-running app: only skip the update machinery when the running
	// build is actually current. Headless mode keeps the server alive across
	// window closes, so treating "already up" as "done" would strand a machine
	// on old code forever — when main has moved, stop the old server and let
	// the normal launch flow update, rebuild, and start it again.
	if existing != "" && appAlreadyUp() {
		if !updatePending(existing, "https://api.github.com") {
			fmt.Println("Already running and up to date — opening the app window.")
			_ = openLauncherWindow(appURL())
			return
		}
		fmt.Println("A Nirnside update is ready — restarting it with the update…")
		stopRunningApp()
	}

	in := newInstaller()
	in.set(func(s *jobState) {
		s.Launcher.Status = launcherStatus
	})
	if existing != "" {
		in.set(func(s *jobState) {
			s.Dest = existing
			s.Phase = "installing"
			s.Step = "Starting Nirnside"
			s.Percent = 5
		})
	}

	launcherURL, err := in.serveLauncher()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		messageBox("Nirnside", err.Error())
		os.Exit(1)
	}
	fmt.Println("Opening the launcher window:", launcherURL)
	_ = openLauncherWindow(launcherURL)

	if existing != "" {
		go func() {
			if err := in.launchExisting(existing); err != nil {
				in.set(func(s *jobState) {
					s.Phase = "error"
					s.Error = err.Error()
					s.Step = "Could not start Nirnside"
				})
				fmt.Fprintf(os.Stderr, "[nirnside] %v\n", err)
			}
		}()
	}

	if existing == "" {
		fmt.Println("Waiting for you to click Install in the launcher window…")
	}

	for {
		st := in.snapshot()
		if st.Ready {
			select {}
		}
		if st.Phase == "error" && existing != "" {
			select {}
		}
		time.Sleep(500 * time.Millisecond)
	}
}

// Serve the launcher's own page (the progress window) on a local port and
// return its address. A Store install has no install or update to offer, so
// those two routes are left out there.
func (in *installer) serveLauncher() (string, error) {
	ln, port, err := listenLocal(43218)
	if err != nil {
		return "", err
	}
	launcherBase = fmt.Sprintf("http://127.0.0.1:%d", port)

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		data, _ := fs.ReadFile(wizardFS, "launcher.html")
		page := strings.ReplaceAll(string(data), "{{LAUNCHER_VERSION}}", launcherVersion)
		page = strings.ReplaceAll(page, "{{LAUNCHER_COMMIT}}", launcherCommit)
		_, _ = w.Write([]byte(page))
	})
	mux.HandleFunc("/font/", handleFont)
	mux.HandleFunc("/api/news", in.handleNews)
	mux.HandleFunc("/api/defaults", in.handleDefaults)
	mux.HandleFunc("/api/state", in.handleState)
	mux.HandleFunc("/api/launcher-log", in.handleLauncherLog)
	if storeData == "" {
		mux.HandleFunc("/api/install", in.handleInstall)
		mux.HandleFunc("/api/apply-update", in.handleApplyUpdate)
	}
	srv := &http.Server{Handler: mux, ReadHeaderTimeout: 8 * time.Second}
	go func() { _ = srv.Serve(ln) }()

	fmt.Println("Nirnside Launcher", launcherVersion, "("+launcherCommit+")")
	return fmt.Sprintf("http://127.0.0.1:%d/", port), nil
}
