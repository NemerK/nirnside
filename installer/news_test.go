package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func writeNews(t *testing.T, root, body string) {
	t.Helper()
	dir := filepath.Join(root, "app", "data")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, newsFileName), []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestNewsComesFromTheInstalledApp(t *testing.T) {
	root := t.TempDir()
	writeNews(t, root, `{"items":[{"date":"2026-12-27","title":"Everything opens faster","text":"Pages come in a blink."},{"date":"2026-12-26","title":"Icons for your roles","text":""}]}`)
	items := readNews("", root)
	if len(items) != 2 || items[0].Title != "Everything opens faster" || items[0].Date != "2026-12-27" || items[1].Text != "" {
		t.Fatalf("got %+v", items)
	}
}

func TestNewsFromASourceCheckout(t *testing.T) {
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, "data"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "data", newsFileName), []byte(`{"items":[{"title":"From the checkout"}]}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if items := readNews(root); len(items) != 1 || items[0].Title != "From the checkout" {
		t.Fatalf("got %+v", items)
	}
}

func TestNewsIsNothingWhenThereIsNoneOrItIsBroken(t *testing.T) {
	if items := readNews(t.TempDir()); items != nil {
		t.Fatalf("no file: got %+v", items)
	}
	broken := t.TempDir()
	writeNews(t, broken, `{"items":[{"title":`)
	if items := readNews(broken); items != nil {
		t.Fatalf("broken file: got %+v", items)
	}
	huge := t.TempDir()
	writeNews(t, huge, `{"items":[{"title":"x","text":"`+strings.Repeat("a", newsMaxBytes)+`"}]}`)
	if items := readNews(huge); items != nil {
		t.Fatalf("a file past the limit is not read: got %d items", len(items))
	}
}

func TestNewsIsKeptShort(t *testing.T) {
	root := t.TempDir()
	var b strings.Builder
	b.WriteString(`{"items":[{"title":"   "},`)
	for i := 0; i < 9; i++ {
		b.WriteString(`{"date":"2026-12-27T10:00:00Z","title":"` + strings.Repeat("é", 200) + `","text":"` + strings.Repeat("t", 500) + `"},`)
	}
	b.WriteString(`{"title":"last"}]}`)
	writeNews(t, root, b.String())
	items := readNews(root)
	if len(items) != newsMaxItems {
		t.Fatalf("want %d items, got %d", newsMaxItems, len(items))
	}
	if n := len([]rune(items[0].Title)); n != newsTitleMax {
		t.Fatalf("title is %d runes", n)
	}
	if len(items[0].Text) != newsTextMax || items[0].Date != "2026-12-27" {
		t.Fatalf("text %d, date %q", len(items[0].Text), items[0].Date)
	}
}

func TestNewsHandlerAnswersAnEmptyListBeforeAnInstall(t *testing.T) {
	in := newInstaller()
	in.set(func(s *jobState) { s.Dest = t.TempDir() })
	rec := httptest.NewRecorder()
	in.handleNews(rec, httptest.NewRequest(http.MethodGet, "/api/news", nil))
	var got newsFile
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Items == nil || len(got.Items) != 0 || !strings.Contains(rec.Body.String(), `"items":[]`) {
		t.Fatalf("got %s", rec.Body.String())
	}
}

func TestThePageAndItsTypefacesAreInTheLauncher(t *testing.T) {
	for _, name := range []string{"outfit.woff2", "figtree.woff2"} {
		rec := httptest.NewRecorder()
		handleFont(rec, httptest.NewRequest(http.MethodGet, "/font/"+name, nil))
		if rec.Code != 200 || rec.Header().Get("Content-Type") != "font/woff2" || !strings.HasPrefix(rec.Body.String(), "wOF2") {
			t.Fatalf("%s: %d %q", name, rec.Code, rec.Header().Get("Content-Type"))
		}
	}
	for _, path := range []string{"/font/", "/font/launcher.html", "/font/../launcher.html", "/font/other.woff2"} {
		rec := httptest.NewRecorder()
		handleFont(rec, httptest.NewRequest(http.MethodGet, "http://127.0.0.1"+path, nil))
		if rec.Code != 404 {
			t.Fatalf("%s: %d", path, rec.Code)
		}
	}
	page, err := wizardFS.ReadFile("launcher.html")
	if err != nil {
		t.Fatal(err)
	}
	text := string(page)
	// The window draws from the launcher alone: no address of anyone else's in anything it loads.
	for _, needle := range []string{`src="http`, `url("http`, `url(http`, `@import`, `rel="stylesheet"`, `<link rel="icon" href="http`, `<link rel="icon" href="/`} {
		if strings.Contains(text, needle) {
			t.Fatalf("the page loads something from outside: %s", needle)
		}
	}
	for _, needle := range []string{"{{LAUNCHER_VERSION}}", "{{LAUNCHER_COMMIT}}", `url("/font/outfit.woff2")`, `url("/font/figtree.woff2")`, `"/api/state"`, `"/api/install"`, `"/api/news"`} {
		if !strings.Contains(text, needle) {
			t.Fatalf("the page lost %s", needle)
		}
	}
}

// The window as the launcher really serves it: every address the page asks
// for answers, and the page is stamped. With NIRNSIDE_LAUNCHER_HOLD set to a
// number of seconds, the test then keeps serving, so a person or a browser
// can look at the real window (the address is printed).
func TestTheLauncherServesItsWindow(t *testing.T) {
	root := t.TempDir()
	writeNews(t, root, `{"items":[{"date":"2026-12-27","title":"A new launcher","text":"A night sky of its own."}]}`)
	in := newInstaller()
	in.set(func(s *jobState) { s.Dest = root })
	base, err := in.serveLauncher()
	if err != nil {
		t.Fatal(err)
	}
	for path, kind := range map[string]string{
		"":                   "text/html",
		"font/outfit.woff2":  "font/woff2",
		"font/figtree.woff2": "font/woff2",
		"api/news":           "application/json",
		"api/state":          "application/json",
		"api/defaults":       "application/json",
		"api/launcher-log":   "text/plain",
	} {
		res, err := http.Get(base + path)
		if err != nil {
			t.Fatalf("%s: %v", path, err)
		}
		body := new(strings.Builder)
		buf := make([]byte, 64<<10)
		for {
			n, rerr := res.Body.Read(buf)
			body.Write(buf[:n])
			if rerr != nil {
				break
			}
		}
		res.Body.Close()
		if res.StatusCode != 200 || !strings.HasPrefix(res.Header.Get("Content-Type"), kind) {
			t.Fatalf("/%s: %d %q", path, res.StatusCode, res.Header.Get("Content-Type"))
		}
		switch path {
		case "":
			if strings.Contains(body.String(), "{{") || !strings.Contains(body.String(), "Launcher "+launcherVersion) {
				t.Fatalf("the page is not stamped with the launcher's version")
			}
		case "api/news":
			if !strings.Contains(body.String(), "A new launcher") {
				t.Fatalf("news: %s", body.String())
			}
		}
	}
	if hold := os.Getenv("NIRNSIDE_LAUNCHER_HOLD"); hold != "" {
		secs, _ := strconv.Atoi(hold)
		fmt.Println("The launcher's window is at", base)
		time.Sleep(time.Duration(secs) * time.Second)
	}
}
