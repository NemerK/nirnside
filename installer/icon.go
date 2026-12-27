package main

import (
	"bytes"
	"os"
	"path/filepath"
)

/*
 * Which icon file is Nirnside's (owner, 27 December 2026: the taskbar went
 * "back to the super old version").
 *
 * The icon ships inside the app: <install>\app\nirnside.ico, replaced with
 * every update. An install that began long ago, when the app's files lay in
 * the install folder itself, can still hold a nirnside.ico there, as old as
 * that install. The shortcut and the taskbar both looked there first, so
 * such an install showed a mark two logos old. The app's own file is the
 * one to use; the other is only for an install that has no app folder.
 */

// The icon file to show for this install; "" when it has none.
func currentIcon(root string) string {
	for _, p := range []string{filepath.Join(appDir(root), "nirnside.ico"), filepath.Join(root, "nirnside.ico")} {
		if st, err := os.Stat(p); err == nil && !st.IsDir() && st.Size() > 0 {
			return p
		}
	}
	return ""
}

// An old icon left in the install folder is brought up to the app's own, so
// that a shortcut made long ago, which points at it, shows today's mark.
// Only ever a file of that name in Nirnside's own folder, and only where the
// app has an icon to give. Says whether it changed anything.
func refreshOldIcon(root string) bool {
	if root == "" {
		return false
	}
	old := filepath.Join(root, "nirnside.ico")
	now, err := os.ReadFile(filepath.Join(appDir(root), "nirnside.ico"))
	if err != nil || len(now) == 0 {
		return false
	}
	was, err := os.ReadFile(old)
	if err != nil || bytes.Equal(was, now) {
		return false
	}
	// Whole or not at all: written beside it, then moved over it.
	tmp := old + ".new"
	if err := os.WriteFile(tmp, now, 0o644); err != nil {
		return false
	}
	if err := os.Rename(tmp, old); err != nil {
		_ = os.Remove(tmp)
		return false
	}
	return true
}
