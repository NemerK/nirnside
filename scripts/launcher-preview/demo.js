/*
  Preview only: stands in for the launcher's own program, so the page can be
  looked at with nothing installed. Not part of what ships.
*/
(function () {
  const SCENES = {
    start: { label: "A normal start", first: false, steps: [[20, "Checking for updates", "", 500], [98, "Starting Nirnside", "", 900]] },
    update: { label: "An update", first: false, steps: [[10, "Checking for updates", "", 700], [35, "Downloading Nirnside", "Version d50ac77, ready to run.", 600], [48, "Downloading Nirnside", "14 of 48 MB", 700], [61, "Downloading Nirnside", "28 of 48 MB", 700], [76, "Downloading Nirnside", "44 of 48 MB", 700], [82, "Unpacking Nirnside", "", 900], [98, "Starting Nirnside", "", 1100]] },
    install: { label: "First install", first: true, steps: [[4, "Creating the Nirnside folder", "", 500], [8, "Downloading the app runtime", "A private Node.js copy for Nirnside only, not a system install.", 1400], [32, "Unpacking the app runtime", "", 800], [40, "Downloading Nirnside", "From GitHub, onto this PC only.", 900], [52, "Downloading Nirnside", "21 of 48 MB", 800], [62, "Unpacking Nirnside", "", 900], [72, "Preparing the app", "", 900], [88, "Checking the local database", "", 600], [92, "Looking for Elder Scrolls Online", "Addons are copied if the game is on this PC.", 800], [96, "Creating a desktop shortcut", "", 500], [98, "Starting Nirnside", "", 900]] },
    error: { label: "Something went wrong", first: false, fail: "could not download Nirnside: no answer from github.com\nThe start log is C:\\Users\\You\\AppData\\Local\\Nirnside\\nirnside-installer.log", steps: [[10, "Checking for updates", "", 700], [35, "Downloading Nirnside", "Version d50ac77, ready to run.", 900]] },
  };
  const name = (location.hash || "").replace("#", "");
  const scene = SCENES[name] || SCENES.start;
  const key = SCENES[name] ? name : "start";
  const dest = "C:\\Users\\You\\AppData\\Local\\Nirnside";
  let started = !scene.first, t0 = performance.now(), failedOnce = false, retried = false;
  let state = { phase: scene.first ? "welcome" : "installing", step: scene.first ? "Ready to install" : "Starting Nirnside", detail: "", percent: 5, dest, ready: false,
    launcher: { version: "1.9.4", commit: "765c3fb", status: "Checking…" } };

  function now() {
    const t = performance.now() - t0;
    state.launcher.status = t > 600 ? "Up to date" : "Checking…";
    if (!started) return state;
    let at = 0;
    for (const [pct, step, detail, ms] of scene.steps) {
      at += ms;
      if (t < at) { Object.assign(state, { phase: "installing", percent: pct, step, detail }); return state; }
    }
    if (scene.fail && !retried) { Object.assign(state, { phase: "error", step: "Could not update Nirnside", error: scene.fail }); return state; }
    Object.assign(state, { phase: "installing", percent: 100, step: "Nirnside is ready", detail: "", ready: true, appUrl: "#opened", appRevision: "765c3fb", error: "" });
    return state;
  }
  const json = (v) => new Response(JSON.stringify(v), { headers: { "Content-Type": "application/json" } });
  const real = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (u.endsWith("/api/defaults")) return json({ dest });
    if (u.endsWith("/api/state")) return json(now());
    if (u.endsWith("/api/install")) { if (scene.fail) { retried = true; scene.steps = [[70, "Downloading Nirnside", "40 of 48 MB", 900], [98, "Starting Nirnside", "", 900]]; } started = true; t0 = performance.now(); return json({ ok: true }); }
    if (u.endsWith("/api/launcher-log")) return new Response("[nirnside] 10% Checking for updates\n[nirnside] 35% Downloading Nirnside Version d50ac77, ready to run.\n[nirnside] 82% Unpacking Nirnside\n[nirnside] 98% Starting Nirnside\n[nirnside] ready at http://127.0.0.1:43217");
    if (u.endsWith("/api/news")) return json({ items: [
      { when: "Dec 27", title: "Everything opens faster", text: "Pages that took half a second now take a blink." },
      { when: "Dec 26", title: "Icons for your roles", text: "Pick one of 41 for each role, from Setup or any character." },
      { when: "Dec 26", title: "Skills say when they are done", text: "A tick on each finished skill and morph." },
    ] });
    return real(url, opts);
  };

  // The strip that picks what to look at, and the card where Nirnside would open.
  const css = document.createElement("style");
  css.textContent = `.demo{position:fixed;left:0;right:0;top:0;height:42px;z-index:50;display:flex;gap:4px;align-items:center;justify-content:center;background:rgb(7 10 22/.92);border-bottom:1px dashed rgb(169 214 255/.35);font:500 12.5px/1 Figtree,system-ui,sans-serif;color:#a9b4d0}.ui{padding-top:64px!important}.panel{padding-top:66px!important}
.demo b{font-weight:600;padding:0 8px 0 10px;color:#7f8aab}.demo a{padding:8px 12px;border-radius:999px;color:#a9b4d0;text-decoration:none}.demo a:hover{color:#fff}.demo a[aria-current]{background:#d9ecff;color:#071022}
.opened{position:fixed;inset:0;z-index:60;display:none;place-items:center;text-align:center;color:#a9b4d0;font:16px/1.5 Figtree,system-ui,sans-serif}.opened.on{display:grid;animation:fade 500ms both}.opened strong{display:block;font:500 30px/1.1 Outfit,system-ui,sans-serif;color:#e9eefc;margin-bottom:10px}
.opened button{margin-top:22px;height:46px;padding:0 22px;border-radius:14px;border:1px solid rgb(169 214 255/.3);background:transparent;color:#e9eefc;cursor:pointer;font:500 15px Outfit,system-ui,sans-serif}.opened button:hover{background:rgb(169 214 255/.1)}`;
  document.head.append(css);
  const strip = document.createElement("nav");
  strip.className = "demo"; strip.setAttribute("aria-label", "Preview");
  strip.innerHTML = "<b>Preview</b>" + Object.entries(SCENES).map(([k, v]) => `<a href="#${k}"${k === key ? ' aria-current="true"' : ""}>${v.label}</a>`).join("");
  document.body.append(strip);
  const opened = document.createElement("div");
  opened.className = "opened";
  opened.innerHTML = "<div><strong>Here the window becomes Nirnside</strong>The launcher is gone; the app is in the same window.<br><button type='button'>Play it again</button></div>";
  document.body.append(opened);
  opened.querySelector("button").addEventListener("click", () => { location.hash = "#" + key; location.reload(); });
  addEventListener("hashchange", () => {
    const h = location.hash.replace("#", "");
    if (h === "opened") opened.classList.add("on");
    else if (SCENES[h]) location.reload();
  });
})();
