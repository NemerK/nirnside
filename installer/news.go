package main

import (
	"encoding/json"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

/**
 * What the launcher's window shows besides progress: its typefaces, and
 * "What's new".
 *
 * What's new is a few lines about the Nirnside that is installed. They ship
 * inside the app (data/whats-new.json, copied into the bundle), so the
 * launcher reads them from disk and asks nobody: no host is contacted for
 * them, and they always describe the version on this computer. Before the
 * first install there is no app yet, so there is nothing to show, and the
 * window leaves the panel out.
 */
const (
	newsFileName  = "whats-new.json"
	newsMaxBytes  = 64 << 10
	newsMaxItems  = 5
	newsTitleMax  = 80
	newsTextMax   = 200
	fontCacheLife = "public, max-age=86400"
)

type newsItem struct {
	Date  string `json:"date"`
	Title string `json:"title"`
	Text  string `json:"text"`
}

type newsFile struct {
	Items []newsItem `json:"items"`
}

// The first whats-new.json found under these install roots: in the ready-built
// app, or beside a source checkout's own data.
func readNews(roots ...string) []newsItem {
	for _, root := range roots {
		if root == "" {
			continue
		}
		for _, p := range []string{
			filepath.Join(appDir(root), "data", newsFileName),
			filepath.Join(root, "data", newsFileName),
		} {
			if items := readNewsFile(p); len(items) > 0 {
				return items
			}
		}
	}
	return nil
}

func readNewsFile(path string) []newsItem {
	info, err := os.Stat(path)
	if err != nil || info.IsDir() || info.Size() > newsMaxBytes {
		return nil
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	var file newsFile
	if err := json.Unmarshal(data, &file); err != nil {
		return nil
	}
	out := make([]newsItem, 0, newsMaxItems)
	for _, it := range file.Items {
		title := clip(strings.TrimSpace(it.Title), newsTitleMax)
		if title == "" {
			continue
		}
		out = append(out, newsItem{
			Date:  clip(strings.TrimSpace(it.Date), 10),
			Title: title,
			Text:  clip(strings.TrimSpace(it.Text), newsTextMax),
		})
		if len(out) == newsMaxItems {
			break
		}
	}
	return out
}

func clip(s string, max int) string {
	r := []rune(s)
	if len(r) <= max {
		return s
	}
	return string(r[:max])
}

func (in *installer) handleNews(w http.ResponseWriter, _ *http.Request) {
	exe, _ := os.Executable()
	items := readNews(in.snapshot().Dest, filepath.Dir(exe))
	if items == nil {
		items = []newsItem{}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(newsFile{Items: items})
}

// The page's two typefaces, by name and nothing else.
func handleFont(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/font/")
	if name != "outfit.woff2" && name != "figtree.woff2" {
		http.NotFound(w, r)
		return
	}
	data, err := fs.ReadFile(wizardFS, "fonts/"+name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "font/woff2")
	w.Header().Set("Cache-Control", fontCacheLife)
	_, _ = w.Write(data)
}
