package main

import "strings"

/*
 * Which window is Nirnside's, for its place on the taskbar: the rule, apart
 * from the Windows calls that apply it (taskbar_windows.go), so that it can
 * be tested anywhere.
 */

const (
	taskbarHelperArg = "--taskbar-identity"
	// Company.Product, no spaces (Microsoft Learn, "How to Form an Application-Defined AppUserModelID").
	nirnsideAppID = "NemerK.Nirnside"
	// What Edge puts in the ID of an --app window on this host: the host, "_", the path.
	// Seen on Windows (December 2026): "MSEdge.127.0.0.1_/".
	edgeAppMark = "127.0.0.1_"
	edgeClass   = "Chrome_WidgetWin_1"
	edgeProgram = "msedge.exe"
	titleStart  = "Nirnside"
)

// Set by a Store install: no helper is started there.
var taskbarOff bool

type windowFacts struct {
	class   string
	title   string
	program string // the owning program's file name, lowercase
	appID   string // the Application User Model ID the window carries now
}

type windowVerdict int

const (
	notOurs      windowVerdict = iota // leave it alone
	oursToName                        // Nirnside's window, still named as Edge named it
	alreadyNamed                      // Nirnside's window, carrying Nirnside's ID
)

// A window is Nirnside's only when everything says so. A normal Edge window
// with Nirnside open in a tab carries Edge's own ID and is never named: that
// would turn the player's browser into "Nirnside" on their taskbar.
func judgeWindow(w windowFacts) windowVerdict {
	if w.class != edgeClass || w.program != edgeProgram || !strings.HasPrefix(w.title, titleStart) {
		return notOurs
	}
	if w.appID == nirnsideAppID {
		return alreadyNamed
	}
	if strings.Contains(w.appID, edgeAppMark) {
		return oursToName
	}
	return notOurs
}
