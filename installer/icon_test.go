package main

import (
	"os"
	"path/filepath"
	"testing"
)

func put(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestTheAppsOwnIconWinsOverAnOldOneInTheInstallFolder(t *testing.T) {
	root := t.TempDir()
	if currentIcon(root) != "" {
		t.Fatal("no icon anywhere: none")
	}
	// An install from long ago: the icon of that day lies in the install folder.
	put(t, filepath.Join(root, "nirnside.ico"), "the mark of two logos ago")
	if currentIcon(root) != filepath.Join(root, "nirnside.ico") {
		t.Fatal("with no app folder, the install folder's icon is all there is")
	}
	// The app ships its own, replaced with every update: that is the one.
	put(t, filepath.Join(root, "app", "nirnside.ico"), "today's mark")
	if currentIcon(root) != filepath.Join(root, "app", "nirnside.ico") {
		t.Fatal("the app's own icon must win over the old one beside it")
	}
	// An empty file is no icon.
	put(t, filepath.Join(root, "app", "nirnside.ico"), "")
	if currentIcon(root) != filepath.Join(root, "nirnside.ico") {
		t.Fatal("an empty file is not an icon")
	}
}

func TestAnOldIconIsBroughtUpToTheAppsOwn(t *testing.T) {
	root := t.TempDir()
	old := filepath.Join(root, "nirnside.ico")
	read := func() string {
		b, _ := os.ReadFile(old)
		return string(b)
	}
	// Nothing to give, or nothing to bring up: nothing is written.
	if refreshOldIcon(root) || refreshOldIcon("") {
		t.Fatal("no icons: nothing to do")
	}
	put(t, filepath.Join(root, "app", "nirnside.ico"), "today's mark")
	if refreshOldIcon(root) {
		t.Fatal("no old icon in the install folder: none is made")
	}
	if _, err := os.Stat(old); err == nil {
		t.Fatal("it must not create the file")
	}
	put(t, old, "the mark of two logos ago")
	if !refreshOldIcon(root) || read() != "today's mark" {
		t.Fatalf("the old icon should now be today's, got %q", read())
	}
	if refreshOldIcon(root) {
		t.Fatal("already the same: nothing is written again")
	}
	if _, err := os.Stat(old + ".new"); err == nil {
		t.Fatal("nothing is left beside it")
	}
	// The app without an icon never empties the old one.
	put(t, filepath.Join(root, "app", "nirnside.ico"), "")
	if refreshOldIcon(root) || read() != "today's mark" {
		t.Fatal("an empty app icon changes nothing")
	}
}
