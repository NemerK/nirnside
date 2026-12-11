package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func envValue(env []string, key string) (string, bool) {
	value, found := "", false
	for _, e := range env {
		if strings.HasPrefix(e, key+"=") {
			value, found = strings.TrimPrefix(e, key+"="), true
		}
	}
	return value, found
}

func storeLayout(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, "app"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "app", "server.js"), []byte("//"), 0o644); err != nil {
		t.Fatal(err)
	}
	return root
}

func TestIsStorePackageNeedsTheMarkerAndTheApp(t *testing.T) {
	root := storeLayout(t)
	if isStorePackage(root) {
		t.Fatal("an install with no store.json is not the Store's")
	}
	if err := os.WriteFile(filepath.Join(root, storeMarker), []byte("{}"), 0o644); err != nil {
		t.Fatal(err)
	}
	if !isStorePackage(root) {
		t.Fatal("store.json beside the app is the Store build")
	}
	// The marker by itself, with no app beside it, is not a package to run.
	bare := t.TempDir()
	_ = os.WriteFile(filepath.Join(bare, storeMarker), []byte("{}"), 0o644)
	if isStorePackage(bare) {
		t.Fatal("store.json without the app is not a package")
	}
}

func TestADirectInstallKeepsItsDataBesideTheAppAndUpdatesItself(t *testing.T) {
	root := storeLayout(t)
	storeData = ""
	launcherBase = "http://127.0.0.1:43218"
	defer func() { launcherBase = "" }()
	env := bundleEnv(root)
	if db, _ := envValue(env, "NIRNSIDE_DB"); db != filepath.Join(root, "data", "nirnside.db") {
		t.Fatalf("data beside the app: got %q", db)
	}
	if got, _ := envValue(env, "NIRNSIDE_INSTALL_ROOT"); got != root {
		t.Fatalf("install root: got %q", got)
	}
	if _, found := envValue(env, "NIRNSIDE_STORE"); found {
		t.Fatal("a direct install is not told it is the Store's")
	}
	if _, found := envValue(env, "NIRNSIDE_LAUNCHER_URL"); !found {
		t.Fatal("a direct install can ask the launcher for an update")
	}
}

func TestAStoreInstallWritesOutsideThePackageAndLeavesUpdatesToTheStore(t *testing.T) {
	root := storeLayout(t)
	data := t.TempDir()
	storeData = data
	launcherBase = "http://127.0.0.1:43218"
	defer func() { storeData = ""; launcherBase = "" }()

	if writableRoot(root) != data {
		t.Fatal("a Store install writes to its data folder, never into the package")
	}
	env := bundleEnv(root)
	if db, _ := envValue(env, "NIRNSIDE_DB"); db != filepath.Join(data, "data", "nirnside.db") {
		t.Fatalf("data outside the package: got %q", db)
	}
	for _, key := range []string{"NIRNSIDE_INSTALL_ROOT", "NIRNSIDE_LAUNCHER_URL"} {
		if _, found := envValue(env, key); found {
			t.Fatalf("a Store install must not be given %s: it would look for its own updates", key)
		}
	}
	if got, _ := envValue(env, "NIRNSIDE_STORE"); got != "1" {
		t.Fatal("the app is told it came from the Store")
	}
	if got, _ := envValue(env, "NIRNSIDE_SKIP_UPDATE"); got != "1" {
		t.Fatal("the app does not look for updates in a Store install")
	}
}
