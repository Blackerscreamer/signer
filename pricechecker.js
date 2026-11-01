const URL = "https://radio.mcdonalds.de/api/game/result";
const INTERVAL = 15000;    // Basis-Pause zwischen Versuchen (ms)
const JITTER = 3000;     // zusätzliche Zufallsstreuung (ms)
const LOSE_PRIZE = "rivet"; // solange DAS kommt, läuft es weiter

const PAYLOAD = {
  username: "redtomatoe37@gmail.com",
  answers: [
    { questionId: "i-kissed-a-girl", variantId: "i-kissed-a-girl-1", optionId: "2008" },
    { questionId: "traum",         variantId: "traum-2",         optionId: "elstner" },
    { questionId: "toxic",         variantId: "toxic-2",         optionId: "stewardess" },
    { questionId: "sk8er-boi",     variantId: "sk8er-boi-2",     optionId: "krawatte" },
    { questionId: "sorry",         variantId: "sorry-1",         optionId: "3" }
  ]
};

// Zentraler Zustand
const state = {
  running: false,
  attempts: 0,
  losses: 0,
  won: false,
  prize: null,
  lastError: null,
  lastAttemptTime: null
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function runLoop() {
  if (state.running) return;
  state.running = true;
  let backoff = 0;
  
  console.log("[PriceChecker] Loop gestartet.");

  while (state.running) {
    state.attempts++;
    state.lastAttemptTime = new Date().toISOString();
    const tag = `#${state.attempts}`;

    let res, text;
    try {
      res = await fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(PAYLOAD),
        cache: "no-store"
      });
      text = await res.text();
    } catch (e) {
      state.lastError = e.message;
      console.warn(tag, "Netzwerkfehler:", e.message);
      await sleep(INTERVAL + Math.random() * JITTER);
      continue;
    }

    if (res.status === 429) {
      backoff = backoff ? Math.min(backoff * 2, 180000) : 30000;
      state.lastError = `Rate-Limit (429) - warte ${backoff}ms`;
      console.warn(`${tag} [429] Rate-Limit – warte ${backoff} ms`);
      await sleep(backoff);
      continue;
    }
    backoff = 0;

    if (!res.ok) {
      state.lastError = `HTTP ${res.status}`;
      console.warn(`${tag} [HTTP ${res.status}]`, text.slice(0, 300));
      await sleep(INTERVAL + Math.random() * JITTER);
      continue;
    }

    let data = null;
    try { data = JSON.parse(text); } catch {}

    if (!data || !("prize" in data)) {
      state.lastError = "Antwort nicht parsebar";
      console.warn(tag, "Antwort nicht parsebar / kein prize-Feld:", text.slice(0, 300));
      await sleep(INTERVAL + Math.random() * JITTER);
      continue;
    }

    state.lastError = null;
    console.log(`${tag} [HTTP ${res.status}]`, JSON.stringify(data));

    if (data.prize === LOSE_PRIZE) {
      state.losses++;
    } else {
      state.won = true;
      state.prize = data.prize;
      state.running = false;
      console.log(`GEWONNEN: ${data.prize}`);
      break;
    }

    const wait = INTERVAL + Math.random() * JITTER;
    await sleep(wait);
  }
  console.log("[PriceChecker] Loop beendet.");
}

function stopLoop() {
  state.running = false;
}

// Automatisch beim Starten des Moduls im Hintergrund starten
runLoop();

module.exports = {
  getState: () => state,
  start: runLoop,
  stop: stopLoop
};
