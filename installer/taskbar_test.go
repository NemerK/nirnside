package main

import "testing"

func TestOnlyNirnsidesOwnWindowIsNamed(t *testing.T) {
	ours := windowFacts{class: "Chrome_WidgetWin_1", title: "Nirnside Launcher", program: "msedge.exe", appID: "MSEdge.127.0.0.1_/"}
	if judgeWindow(ours) != oursToName {
		t.Fatal("the launcher's window, as Edge names it on Windows, is ours to name")
	}
	app := ours
	app.title = "Nirnside — Orrery"
	if judgeWindow(app) != oursToName {
		t.Fatal("the same window once it shows the app")
	}
	profile := ours
	profile.appID = "MSEdge.127.0.0.1_/.UserData.Profile1"
	if judgeWindow(profile) != oursToName {
		t.Fatal("Edge adds the profile to the ID when it is not the first one")
	}
	named := ours
	named.appID = nirnsideAppID
	if judgeWindow(named) != alreadyNamed {
		t.Fatal("a window that carries Nirnside's ID is done")
	}

	for name, w := range map[string]windowFacts{
		// Nirnside open in a tab of the player's browser: Edge's own ID. Naming it would rename their browser.
		"a normal Edge window":            {class: "Chrome_WidgetWin_1", title: "Nirnside — Orrery - Personal - Microsoft Edge", program: "msedge.exe", appID: "MSEdge"},
		"an Edge window with no ID":       {class: "Chrome_WidgetWin_1", title: "Nirnside Launcher", program: "msedge.exe", appID: ""},
		"another site's app window":       {class: "Chrome_WidgetWin_1", title: "Nirnside fan page", program: "msedge.exe", appID: "MSEdge.example.com_/"},
		"another local tool's window":     {class: "Chrome_WidgetWin_1", title: "Router admin", program: "msedge.exe", appID: "MSEdge.127.0.0.1_/"},
		"another browser":                 {class: "Chrome_WidgetWin_1", title: "Nirnside Launcher", program: "chrome.exe", appID: "Chrome.127.0.0.1_/"},
		"another kind of window":          {class: "CabinetWClass", title: "Nirnside", program: "explorer.exe", appID: "MSEdge.127.0.0.1_/"},
		"a program whose name is unknown": {class: "Chrome_WidgetWin_1", title: "Nirnside Launcher", program: "", appID: "MSEdge.127.0.0.1_/"},
	} {
		if judgeWindow(w) != notOurs {
			t.Fatalf("%s must be left alone", name)
		}
	}
}

func TestTheIDIsOneTheTaskbarTakes(t *testing.T) {
	// Microsoft Learn, "How to Form an Application-Defined AppUserModelID": at most 128 characters, no spaces.
	if len(nirnsideAppID) == 0 || len(nirnsideAppID) > 128 {
		t.Fatal("length")
	}
	for _, r := range nirnsideAppID {
		if r == ' ' {
			t.Fatal("no spaces")
		}
	}
}
