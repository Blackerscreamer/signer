// prize-checker.js – in sich geschlossen, keine Globals, keine Seiteneffekte beim Import.
// Mounten:  app.use("/prize", createPrizeChecker().router)
// oder standalone:  node prize-checker.js
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULTS = {
  mountPath: "/prize",
  targetUrl: "https://radio.mcdonalds.de/api/game/result",
  username: "blackerscreamer@gmail.com",
  answers: [
    { questionId: "i-kissed-a-girl", variantId: "i-kissed-a-girl-1", optionId: "2008" },
    { questionId: "traum",          variantId: "traum-2",          optionId: "elstner" },
    { questionId: "toxic",          variantId: "toxic-2",          optionId: "stewardess" },
    { questionId: "sk8er-boi",      variantId: "sk8er-boi-2",      optionId: "krawatte" },
    { questionId: "sorry",          variantId: "sorry-1",          optionId: "3" }
  ],
  losePrize: "rivet",
  intervalMs: 15000,
  jitterMs: 3000,
  maxAttempts: 0,
  historyMax: 200,
  stateFile: path.join(__dirname, "prize-state.json"),
  autoStart: false
};

export function createPrizeChecker(options = {}) {
  const cfg = { ...DEFAULTS, ...options };

  // ---------- Zustand (gekapselt) ----------
  const fresh = () => ({
    running: false, attempts: 0, won: false, prize: null, lastPrize: null,
    lastError: null, lastHttpStatus: null, startedAt: null, finishedAt: null, history: []
  });

  let state = fresh();
  let timer = null;
  let generation = 0;
  let backoff = 0;
  let destroyed = false;

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------- Persistenz ----------
  async function save() {
    try { await fs.writeFile(cfg.stateFile, JSON.stringify(state, null, 2)); } catch {}
  }

  async function load() {
    try {
      const raw = await fs.readFile(cfg.stateFile, "utf8");
      state = { ...fresh(), ...JSON.parse(raw), running: false };
    } catch {}
  }

  function trim() {
    if (state.history.length > cfg.historyMax) state.history.length = cfg.historyMax;
  }

  // ---------- Ein Versuch ----------
  async function attemptOnce() {
    state.attempts++;

    let res, text;
    try {
      res = await fetch(cfg.targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json, text/plain, */*",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
          "Origin": "https://radio.mcdonalds.de",
          "Referer": "https://radio.mcdonalds.de/"
        },
        body: JSON.stringify({ username: cfg.username, answers: cfg.answers })
      });
      text = await res.text();
    } catch (e) {
      state.lastError = `Netzwerkfehler: ${e.message}`;
      state.history.unshift({ n: state.attempts, at: Date.now(), status: null, prize: null });
      trim(); await save();
      return "continue";
    }

    state.lastHttpStatus = res.status;

    if (res.status === 429) {
      backoff = backoff ? Math.min(backoff * 2, 180000) : 30000;
      state.lastError = `Rate-Limit (429) – warte ${backoff} ms`;
      await save();
      return "continue";
    }
    backoff = 0;

    if (!res.ok) {
      state.lastError = `HTTP ${res.status}: ${text.slice(0, 200)}`;
      state.history.unshift({ n: state.attempts, at: Date.now(), status: res.status, prize: null });
      trim(); await save();
      return "continue";
    }

    let data = null;
    try { data = JSON.parse(text); } catch {}

    if (!data || !("prize" in data)) {
      state.lastError = `Antwort ohne prize-Feld: ${text.slice(0, 200)}`;
      state.history.unshift({ n: state.attempts, at: Date.now(), status: res.status, prize: null });
      trim(); await save();
      return "continue";
    }

    state.lastError = null;
    state.lastPrize = data.prize;
    state.history.unshift({ n: state.attempts, at: Date.now(), status: res.status, prize: data.prize });
    trim();

    if (data.prize === cfg.losePrize) { await save(); return "continue"; }

    state.won = true;
    state.prize = data.prize;
    await save();
    return "stop";
  }

  // ---------- Loop (immer nur ein offener Timer) ----------
  function schedule(ms) {
    clearTimeout(timer);
    const gen = generation;
    timer = setTimeout(() => { if (gen === generation && !destroyed) tick(); }, ms);
  }

  async function tick() {
    if (destroyed) return;
    const gen = generation;

    if (cfg.maxAttempts && state.attempts >= cfg.maxAttempts) return finish();

    const outcome = await attemptOnce();
    if (gen !== generation || destroyed) return;      // zwischenzeitlich gestoppt/resettet
    if (outcome === "stop") return finish();

    schedule((backoff || cfg.intervalMs) + Math.random() * cfg.jitterMs);
  }

  function finish() {
    generation++;
    clearTimeout(timer);
    timer = null;
    state.running = false;
    state.finishedAt = new Date().toISOString();
    save();
  }

  function start() {
    if (destroyed || state.running) return false;
    if (state.won) return false;
    generation++;
    state.running = true;
    state.startedAt = state.startedAt || new Date().toISOString();
    state.finishedAt = null;
    save();
    tick();
    return true;
  }

  function stop() {
    const was = state.running;
    finish();
    return was;
  }

  async function reset() {
    generation++;
    clearTimeout(timer);
    timer = null;
    backoff = 0;
    state = fresh();
    await save();
  }

  function snapshot() {
    return {
      running: state.running, attempts: state.attempts, won: state.won, prize: state.prize,
      lastPrize: state.lastPrize, lastError: state.lastError, lastHttpStatus: state.lastHttpStatus,
      startedAt: state.startedAt, finishedAt: state.finishedAt,
      history: state.history.slice(0, 25),
      losePrize: cfg.losePrize, intervalMs: cfg.intervalMs
    };
  }

  // ---------- Router ----------
  const router = express.Router();

  router.get("/", (req, res) => {
    const base = req.baseUrl.replace(/\/+$/, "");
    res.type("html").send(PAGE.replaceAll("__BASE__", base));
  });

  router.get("/checkprize", (_req, res) => res.json(snapshot()));

  router.post("/start", (_req, res) => {
    if (state.won) return res.status(409).json({ error: "bereits_gewonnen" });
    res.json({ started: start() });
  });

  router.post("/stop", (_req, res) => res.json({ stopped: stop() }));

  router.post("/reset", async (_req, res) => {
    await reset();
    res.json({ ok: true });
  });

  // ---------- Öffentliche API ----------
  const api = {
    router,
    mount(app, mountPath = cfg.mountPath) {
      app.use(mountPath, router);
      return api;
    },
    start, stop, reset, snapshot,
    async destroy() {
      destroyed = true;
      generation++;
      clearTimeout(timer);
      timer = null;
      await save();
    },
    async ready() { await load(); if (cfg.autoStart) start(); return api; }
  };

  return api;
}

// ---------- Standalone-Betrieb ----------
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const PORT = Number(process.env.PORT || 3000);
  const app = express();
  const checker = createPrizeChecker({ mountPath: "/" });
  await checker.ready();
  app.use("/", checker.router);
  app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
}

// ---------- Frontend (kompakt, alles mit pc- prefixed, keine body-Styles) ----------
const PAGE = `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prize Checker</title>
<style>
.pc-root{color-scheme:dark;font:15px/1.5 ui-sans-serif,system-ui,sans-serif;background:#0d0f12;color:#e6e8eb;
  min-height:100vh;padding:32px 20px;display:flex;flex-direction:column;align-items:center;gap:18px}
.pc-root *{box-sizing:border-box}
.pc-card{width:100%;max-width:620px;background:#15181d;border:1px solid #23272e;border-radius:14px;padding:22px}
.pc-h{font-size:18px;margin:0 0 4px}
.pc-sub{color:#8b939f;font-size:13px;margin:0 0 20px}
.pc-status{padding:14px 16px;border-radius:10px;font-weight:600;margin-bottom:18px;background:#1d2127;border:1px solid #2b3038}
.pc-status.pc-win{background:#12341d;border-color:#1f6b38;color:#6ee89a}
.pc-status.pc-run{background:#14202e;border-color:#1f4a6b;color:#7cc4f5}
.pc-status.pc-err{background:#2e1616;border-color:#6b1f1f;color:#f58b8b}
.pc-count{display:flex;align-items:baseline;gap:10px;margin-bottom:6px}
.pc-count b{font-size:44px;font-variant-numeric:tabular-nums;line-height:1}
.pc-count span{color:#8b939f;font-size:13px;text-transform:uppercase;letter-spacing:.08em}
.pc-meta{color:#6b7480;font-size:12px}
.pc-row{display:flex;gap:10px;margin-top:18px;flex-wrap:wrap}
.pc-root button{font:inherit;font-weight:600;padding:10px 18px;border-radius:9px;cursor:pointer;
  background:#23272e;color:#e6e8eb;border:1px solid #333a44}
.pc-root button:hover{background:#2b3038}
.pc-root button.pc-primary{background:#1f6b38;border-color:#268045}
.pc-root button:disabled{opacity:.4;cursor:not-allowed}
.pc-list{list-style:none;margin:0;padding:0;max-height:260px;overflow-y:auto;font-size:13px}
.pc-list li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #1e2228}
.pc-list .pc-p{font-family:ui-monospace,monospace;color:#8b939f}
.pc-list .pc-p.pc-w{color:#6ee89a;font-weight:700}
.pc-mute{color:#6b7480;font-size:12px}
</style></head><body>
<div class="pc-root">
  <div class="pc-card">
    <h1 class="pc-h">Prize Checker</h1>
    <p class="pc-sub">Läuft, bis die Antwort nicht mehr &bdquo;rivet&ldquo; ist.</p>
    <div class="pc-status" id="pc-status">Verbinde&hellip;</div>
    <div class="pc-count"><b id="pc-attempts">0</b><span>Versuche</span></div>
    <div class="pc-meta" id="pc-meta"></div>
    <div class="pc-row">
      <button class="pc-primary" id="pc-start">Start</button>
      <button id="pc-stop">Stop</button>
      <button id="pc-reset">Reset</button>
    </div>
  </div>
  <div class="pc-card">
    <h1 class="pc-h" style="font-size:14px;margin-bottom:12px">Verlauf</h1>
    <ul class="pc-list" id="pc-history"><li class="pc-mute">&mdash;</li></ul>
  </div>
</div>
<script>
(function(){
  var BASE = "__BASE__";
  var $ = function(id){ return document.getElementById(id); };

  function render(s){
    var st = $("pc-status");
    st.className = "pc-status";
    if (s.won){ st.className += " pc-win"; st.textContent = "GEWONNEN: " + s.prize; }
    else if (s.running){ st.className += " pc-run"; st.textContent = "Laeuft... letzte Antwort: " + (s.lastPrize || "-"); }
    else if (s.lastError){ st.className += " pc-err"; st.textContent = "Gestoppt/Fehler: " + s.lastError; }
    else { st.textContent = "Bereit (gestoppt)"; }

    $("pc-attempts").textContent = s.attempts;
    $("pc-meta").textContent = s.won
      ? "Gewinn nach " + s.attempts + " Versuchen - " + new Date(s.finishedAt).toLocaleString("de-DE")
      : "Intervall " + Math.round(s.intervalMs / 1000) + " s - HTTP " + (s.lastHttpStatus || "-");

    $("pc-start").disabled = s.running || s.won;
    $("pc-stop").disabled = !s.running;

    var ul = $("pc-history");
    ul.textContent = "";
    if (!s.history.length){ var e = document.createElement("li"); e.className = "pc-mute"; e.textContent = "-"; ul.appendChild(e); return; }
    s.history.forEach(function(h){
      var li = document.createElement("li");
      var a = document.createElement("span"); a.className = "pc-mute";
      a.textContent = "#" + h.n + " - " + new Date(h.at).toLocaleTimeString("de-DE");
      var b = document.createElement("span");
      var win = h.prize && h.prize !== s.losePrize;
      b.className = "pc-p" + (win ? " pc-w" : "");
      b.textContent = h.prize || ("HTTP " + (h.status || "ERR"));
      li.appendChild(a); li.appendChild(b); ul.appendChild(li);
    });
  }

  function tick(){
    fetch(BASE + "/checkprize", { cache: "no-store" })
      .then(function(r){ return r.json(); })
      .then(render)
      .catch(function(){ var st = $("pc-status"); st.className = "pc-status pc-err"; st.textContent = "Server nicht erreichbar"; });
  }

  $("pc-start").onclick = function(){ fetch(BASE + "/start", { method: "POST" }).then(tick); };
  $("pc-stop").onclick  = function(){ fetch(BASE + "/stop",  { method: "POST" }).then(tick); };
  $("pc-reset").onclick = function(){ if (confirm("Zaehler und Verlauf zuruecksetzen?")) fetch(BASE + "/reset", { method: "POST" }).then(tick); };

  tick();
  setInterval(tick, 2000);
})();
</script>
</body></html>`;