package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

// The app answers once its first page is drawn: the launcher waits for that answer.
func TestFirstPageWaitsForTheAnswer(t *testing.T) {
	asked := ""
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		asked = r.URL.Path
		time.Sleep(300 * time.Millisecond)
		_, _ = w.Write([]byte(`{"ok":true,"app":"nirnside"}`))
	}))
	defer srv.Close()
	started := time.Now()
	if !firstPage(srv.URL+"/", 5*time.Second) {
		t.Fatal("an app that answered was taken as silent")
	}
	if asked != "/api/ready" {
		t.Fatalf("asked %q, want /api/ready", asked)
	}
	if waited := time.Since(started); waited < 300*time.Millisecond {
		t.Fatalf("did not wait for the answer: %v", waited)
	}
}

// An app from before /api/ready says 404 at once: nothing to wait for.
func TestFirstPageDoesNotWaitForAnOlderApp(t *testing.T) {
	srv := httptest.NewServer(http.NotFoundHandler())
	defer srv.Close()
	started := time.Now()
	firstPage(srv.URL, 5*time.Second)
	if waited := time.Since(started); waited > 2*time.Second {
		t.Fatalf("waited %v for an app that has no such address", waited)
	}
}

// An app that never answers costs the limit and no more, and the window is opened all the same.
func TestFirstPageGivesUpAtTheLimit(t *testing.T) {
	release := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-release:
		case <-r.Context().Done():
		}
	}))
	defer srv.Close()
	defer close(release)
	started := time.Now()
	if firstPage(srv.URL, 400*time.Millisecond) {
		t.Fatal("an app that never answered was taken as ready")
	}
	if waited := time.Since(started); waited > 3*time.Second {
		t.Fatalf("waited %v past a limit of 400ms", waited)
	}
}

// Nothing listening at all: the answer comes at once.
func TestFirstPageWithNothingListening(t *testing.T) {
	srv := httptest.NewServer(http.NotFoundHandler())
	url := srv.URL
	srv.Close()
	started := time.Now()
	if firstPage(url, 5*time.Second) {
		t.Fatal("nothing listening was taken as ready")
	}
	if waited := time.Since(started); waited > 2*time.Second {
		t.Fatalf("waited %v on a closed port", waited)
	}
}

func TestTheLimitIsShorterThanTheStartItself(t *testing.T) {
	if firstPageLimit < 20*time.Second || firstPageLimit > 90*time.Second {
		t.Fatalf("firstPageLimit = %v", firstPageLimit)
	}
}
