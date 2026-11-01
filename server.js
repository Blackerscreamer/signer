// server.js (CommonJS)
// Install: npm i express cors body-parser multer cloudinary

const express = require("express");
const crypto = require("crypto");
const bodyParser = require("body-parser");
const nodemailer = require("nodemailer");
const cors = require("cors");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const stream = require("stream");
const path = require("path");
const jwt = require("jsonwebtoken");
const priceChecker = require('./pricechecker.js');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json()); // Damit wir JSON vom Frontend parsen können
app.use(bodyParser.json({ limit: "10mb" }));
app.use(express.static("public"));

const stripe = require("stripe")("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");

const tokenCache = new Map();
const users = new Map();
const sessions = new Map();
const devices = new Map();
const files = new Map();
const folders = new Map();
const publicFiles = new Map();
const uploadFields = new Map(); // publicId -> { folder, useKeys: Map<key, expiresAt> }

// ===============================
// HELPERS
// ===============================
// Add helper for temporary keys
function generateTempKey() {
  return crypto.randomBytes(16).toString("hex");
}


function uid() {
  return crypto.randomUUID();
}

function getUser(req) {
  const auth = req.headers.authorization;
  if (!auth) return null;

  const token = auth.replace("Bearer ", "");

  try {
    const data = jwt.verify(token, "supersecret");
    return data;
  } catch {
    return null;
  }
}
// 1. API-Route, um den aktuellen Status abzufragen
app.get('/api/game-status', (req, res) => {
  res.json(priceChecker.getState());
});

// 2. Frontend-Route (Dashboard zur Überprüfung)
app.get('/game-dashboard', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#ffffff">
    <title>Game Monitor | McDonald's</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">

    <style>
        :root {
            --yellow: #ffbc0d;
            --red: #db0007;
            --black: #292929;
            --dark: #1b1b1b;
            --grey: #f5f5f5;
            --muted: #727272;
            --green: #16834a;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family: 'Roboto', Arial, sans-serif;
            color: var(--black);
            background: white;
            min-height: 100vh;
        }

        .topbar {
            height: 42px;
            background: #292929;
            color: white;
            display: flex;
            align-items: center;
            padding: 0 7%;
            font-size: 12px;
            font-weight: 500;
            justify-content: space-between;
        }

        .topbar-right {
            display: flex;
            gap: 25px;
            opacity: .85;
        }

        .navbar {
            height: 92px;
            display: flex;
            align-items: center;
            padding: 0 7%;
            justify-content: space-between;
            border-bottom: 1px solid #eee;
            background: white;
        }

        .brand {
            display: flex;
            align-items: center;
            gap: 17px;
        }

        .arches {
            width: 43px;
            height: 52px;
            color: var(--yellow);
        }

        .brand-name {
            font-size: 22px;
            font-weight: 900;
            letter-spacing: -1px;
        }

        .brand-name span {
            display: block;
            font-size: 10px;
            font-weight: 600;
            letter-spacing: 1.4px;
            color: var(--muted);
            margin-top: 3px;
        }

        .nav-links {
            display: flex;
            gap: 35px;
            align-items: center;
            font-size: 14px;
            font-weight: 700;
        }

        .nav-links a {
            color: var(--black);
            text-decoration: none;
        }

        .nav-links a:hover {
            color: var(--red);
        }

        .nav-button {
            background: var(--yellow);
            padding: 14px 23px;
            border-radius: 5px;
            font-weight: 700;
            font-size: 14px;
        }

        main {
            max-width: 1120px;
            margin: 0 auto;
            padding: 65px 25px 90px;
        }

        .breadcrumb {
            font-size: 12px;
            color: var(--muted);
            margin-bottom: 35px;
        }

        .hero {
            margin-bottom: 42px;
        }

        .eyebrow {
            color: var(--red);
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 1.5px;
            text-transform: uppercase;
            margin-bottom: 13px;
        }

        h1 {
            font-size: clamp(36px, 5vw, 53px);
            font-weight: 900;
            letter-spacing: -2px;
            line-height: 1.05;
            margin-bottom: 15px;
        }

        .hero p {
            color: var(--muted);
            font-size: 16px;
            line-height: 1.6;
        }

        .dashboard {
            border: 1px solid #e9e9e9;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 5px 25px rgba(0,0,0,.045);
        }

        .dashboard-header {
            padding: 24px 30px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-bottom: 1px solid #eee;
        }

        .dashboard-title {
            font-size: 17px;
            font-weight: 800;
        }

        .dashboard-subtitle {
            font-size: 12px;
            color: var(--muted);
            margin-top: 5px;
        }

        .live-indicator {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 12px;
            font-weight: 700;
            color: var(--green);
        }

        .live-dot {
            width: 8px;
            height: 8px;
            background: var(--green);
            border-radius: 50%;
            animation: pulse 1.8s infinite;
        }

        .status-section {
            padding: 32px 30px;
            background: #fafafa;
        }

        .status-label {
            font-size: 12px;
            font-weight: 700;
            color: var(--muted);
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 14px;
        }

        .status-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 15px;
        }

        .status-text {
            font-size: 25px;
            font-weight: 900;
            letter-spacing: -.6px;
        }

        .badge {
            padding: 10px 17px;
            border-radius: 5px;
            font-size: 12px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: .5px;
            background: #e8e8e8;
            color: #555;
        }

        .badge.running {
            background: #fff0c2;
            color: #865b00;
        }

        .badge.won {
            background: #d9f3e4;
            color: #08753c;
        }

        .badge.stopped {
            background: #eee;
            color: #555;
        }

        .stats {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
        }

        .stat-card {
            padding: 35px 30px;
            border-right: 1px solid #eee;
            min-height: 155px;
        }

        .stat-card:last-child {
            border-right: none;
        }

        .stat-label {
            font-size: 13px;
            font-weight: 600;
            color: var(--muted);
            margin-bottom: 18px;
        }

        .stat-number {
            font-size: 39px;
            font-weight: 900;
            letter-spacing: -1.5px;
            font-variant-numeric: tabular-nums;
        }

        .stat-card.loss .stat-number {
            color: var(--red);
        }

        .stat-card.success .stat-number {
            color: var(--green);
        }

        .prize-section {
            display: none;
            padding: 28px 30px;
            background: #fff9e9;
            border-top: 1px solid #f3e2b7;
        }

        .prize-title {
            font-size: 12px;
            color: #8a6400;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 8px;
        }

        .prize-value {
            font-size: 25px;
            font-weight: 900;
        }

        .footer-info {
            padding: 22px 30px;
            border-top: 1px solid #eee;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 12px;
            font-size: 12px;
            color: var(--muted);
        }

        .footer-info strong {
            color: var(--black);
        }

        .footer {
            background: #292929;
            color: white;
            padding: 40px 7%;
        }

        .footer-inner {
            max-width: 1120px;
            margin: auto;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 20px;
        }

        .footer-brand {
            font-size: 14px;
            font-weight: 800;
        }

        .footer-note {
            font-size: 11px;
            color: #aaa;
            margin-top: 7px;
        }

        .footer-links {
            display: flex;
            gap: 24px;
            font-size: 12px;
            color: #ddd;
        }

        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: .35; }
        }

        @media (max-width: 700px) {
            .topbar {
                padding: 0 20px;
            }

            .topbar-right {
                display: none;
            }

            .navbar {
                height: 75px;
                padding: 0 20px;
            }

            .nav-links {
                gap: 12px;
                font-size: 12px;
            }

            .nav-links a:not(.nav-button) {
                display: none;
            }

            main {
                padding: 42px 18px 65px;
            }

            h1 {
                letter-spacing: -1.5px;
            }

            .dashboard-header,
            .status-section,
            .footer-info {
                padding-left: 20px;
                padding-right: 20px;
            }

            .stats {
                grid-template-columns: 1fr;
            }

            .stat-card {
                min-height: auto;
                padding: 23px 20px;
                border-right: none;
                border-bottom: 1px solid #eee;
            }

            .stat-card:last-child {
                border-bottom: none;
            }

            .stat-number {
                font-size: 34px;
            }

            .status-text {
                font-size: 21px;
            }

            .footer {
                padding: 35px 20px;
            }
        }
    </style>
</head>

<body>

    <div class="topbar">
        <span>Deutschland</span>
        <div class="topbar-right">
            <span>McDonald's Fan-Projekt</span>
            <span>Game Monitor</span>
        </div>
    </div>

    <header class="navbar">
        <div class="brand">
            <svg class="arches" viewBox="0 0 100 110" fill="none">
                <path d="M5 105 C5 20 25 5 50 105 C75 5 95 20 95 105"
                    stroke="currentColor" stroke-width="12"
                    stroke-linecap="round"/>
            </svg>
            <div class="brand-name">
                GAME MONITOR
                <span>LIVE STATISTICS</span>
            </div>
        </div>

        <nav class="nav-links">
            <a href="#dashboard">Übersicht</a>
            <a href="#statistics">Statistiken</a>
            <span class="nav-button">LIVE MONITOR</span>
        </nav>
    </header>

    <main>
        <div class="breadcrumb">
            Startseite &nbsp; / &nbsp; Game Monitor
        </div>

        <section class="hero">
            <div class="eyebrow">GAME MONITORING</div>
            <h1>Dein Spiel.<br>Deine Statistiken.</h1>
            <p>
                Verfolge den aktuellen Spielstatus und alle wichtigen
                Statistiken in Echtzeit.
            </p>
        </section>

        <section class="dashboard" id="dashboard">

            <div class="dashboard-header">
                <div>
                    <div class="dashboard-title">Spielübersicht</div>
                    <div class="dashboard-subtitle">
                        Automatische Statusaktualisierung
                    </div>
                </div>

                <div class="live-indicator">
                    <span class="live-dot"></span>
                    LIVE
                </div>
            </div>

            <div class="status-section">
                <div class="status-label">Aktueller Spielstatus</div>

                <div class="status-row">
                    <div class="status-text" id="statusText">
                        System wird geladen
                    </div>

                    <span id="statusBadge" class="badge">
                        VERBINDUNG...
                    </span>
                </div>
            </div>

            <div class="stats" id="statistics">

                <div class="stat-card">
                    <div class="stat-label">Gesamte Versuche</div>
                    <div class="stat-number" id="attempts">0</div>
                </div>

                <div class="stat-card loss">
                    <div class="stat-label">Nieten (Rivet)</div>
                    <div class="stat-number" id="losses">0</div>
                </div>

                <div class="stat-card success">
                    <div class="stat-label">Erfolge</div>
                    <div class="stat-number" id="wins">0</div>
                </div>

            </div>

            <div class="prize-section" id="prizeContainer">
                <div class="prize-title">Gewinn registriert</div>
                <div class="prize-value" id="prizeText">-</div>
            </div>

            <div class="footer-info">
                <span>Letzte Aktualisierung: <strong id="lastTime">-</strong></span>
                <span>Aktualisierung alle 2 Sekunden</span>
            </div>

        </section>
    </main>

    <footer class="footer">
        <div class="footer-inner">
            <div>
                <div class="footer-brand">GAME MONITOR</div>
                <div class="footer-note">
                    Inoffizielles, unabhängiges Fan-Projekt.
                    Nicht mit McDonald's verbunden.
                </div>
            </div>

            <div class="footer-links">
                <span>Dashboard</span>
                <span>Statistiken</span>
                <span>Live-Status</span>
            </div>
        </div>
    </footer>

    <script>
        const $ = id => document.getElementById(id);

        let previousWon = false;

        async function updateStatus() {
            try {
                const res = await fetch('/api/game-status', {
                    cache: 'no-store'
                });

                if (!res.ok) {
                    throw new Error('HTTP ' + res.status);
                }

                const data = await res.json();

                $('attempts').textContent =
                    Number(data.attempts || 0).toLocaleString('de-DE');

                $('losses').textContent =
                    Number(data.losses || 0).toLocaleString('de-DE');

                $('wins').textContent =
                    Math.max(0, Number(data.attempts || 0) -
                    Number(data.losses || 0)).toLocaleString('de-DE');

                const badge = $('statusBadge');
                const statusText = $('statusText');

                if (data.won) {
                    badge.className = 'badge won';
                    badge.textContent = 'GEWONNEN';

                    statusText.textContent = 'Gewinn erzielt!';

                    $('prizeContainer').style.display = 'block';
                    $('prizeText').textContent =
                        data.prize || 'Gewinn registriert';

                } else if (data.running) {
                    badge.className = 'badge running';
                    badge.textContent = 'AKTIV';

                    statusText.textContent = 'Spiel läuft aktiv';

                    $('prizeContainer').style.display = 'none';

                } else {
                    badge.className = 'badge stopped';
                    badge.textContent = 'GESTOPPT';

                    statusText.textContent = 'Spiel ist gestoppt';

                    $('prizeContainer').style.display = 'none';
                }

                if (data.lastAttemptTime) {
                    $('lastTime').textContent =
                        new Date(data.lastAttemptTime).toLocaleTimeString(
                            'de-DE'
                        );
                } else {
                    $('lastTime').textContent = 'Noch keine Versuche';
                }

                previousWon = !!data.won;

            } catch (error) {
                $('statusBadge').className = 'badge stopped';
                $('statusBadge').textContent = 'VERBINDUNG FEHLERHAFT';
                $('statusText').textContent = 'Server nicht erreichbar';

                console.error('Statusfehler:', error);
            }
        }

        updateStatus();
        setInterval(updateStatus, 2000);
    </script>

</body>
</html>
`);
});
app.post("/geeds/api/checkout", async (req, res) => {
  try {
    const { items } = req.body;

    const line_items = items.map(item => ({
      price_data: {
        currency: "eur",
        product_data: {
          name: `${item.product_name} ${item.color} Size ${item.size}`,
          metadata: {
            color: item.color || "",
            size: item.size || ""
          },
        },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity,
    }));

    // Hier wird die Session erstellt
    const session = await stripe.checkout.sessions.create({
      line_items: line_items,
      mode: 'payment',
      allow_promotion_codes: true,
      payment_method_types: ["card", "paypal"],
      shipping_address_collection: {
        allowed_countries: ["DE", "AT", "CH"]
      },
      success_url: "https://geeds.store/checkoutdata?sid={CHECKOUT_SESSION_ID}",
      cancel_url:  "https://geeds.store/checkoutdata?sid={CHECKOUT_SESSION_ID}",
    });

    res.json({ url: session.url });

  } catch (err) {
    console.error("stripe error:", err);
    res.status(500).json({ error: err.message });
  }
});


// Beispiel mit Express + stripe npm package
app.get('/geeds/api/check-payment', async (req, res) => {
  const sessionId = req.query.session_id;

  // Session-ID fehlt oder ist ungültig
  if (!sessionId || !sessionId.startsWith('cs_')) {
    return res.json({ ok: false });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid') {
      return res.json({ ok: true }); // bezahlt
    } else {
      return res.json({ ok: 'exists' }); // Session existiert, aber noch nicht bezahlt
    }
  } catch (err) {
    console.error(err);

    // Wenn Stripe die Session nicht findet, liefern wir false
    if (err.type === 'StripeInvalidRequestError') {
      return res.json({ ok: false });
    }

    // Alle anderen Fehler (z.B. Netzwerk) optional behandeln
    return res.status(500).json({ ok: false, error: 'Server error' });
  }
});


const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || "https://api.duerenerferienspass.de";

// ===== In-Memory-Store für Tokens / SSE (für das Signatur-Flow) =====
const store = {
  tokens: new Map(),
  sseClients: new Map(),
};

const mailer = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true, // 🔑 wichtig
  auth: {
    user: "api.ferienspass@gmail.com",
    pass: "oaialxkthwllqxvz",
  },
  connectionTimeout: 20_000,
});


// Abgelaufene Tokens regelmäßig löschen
setInterval(() => {
  const now = Date.now();

  for (const [token, data] of tokenCache.entries()) {
    if (data.expiresAt <= now) {
      tokenCache.delete(token);
    }
  }
}, 30 * 1000); // alle 30 Sekunden


function generateToken(l) {
  const n = Number(l)
  return crypto.randomBytes(n).toString("hex");
}

// ===== Cloudinary-Konfiguration (direkt im Code) =====
cloudinary.config({
  cloud_name: "dr3jl8twj",
  api_key: "951714535196224",
  api_secret: "D5ixTGxIvpW3GmVdSfu9PH-eJRM",
});

// Ordnername
const folderName = "signed_pdfs";

// ===== Routes für Signatur-Flow (wie in deinem Beispiel) =====

// Link generieren und zurückgeben (keine Mail)
app.post("/api/request-signature", (req, res) => {
  const { name, firstname, email } = req.body;
  const token = generateToken(16);
  store.tokens.set(token, {
    formData: { name, firstname, email },
    signatureBase64: null,
    signed: false,
  });
  const link = `${BASE_URL}/auth/form/signature/${token}`;
  res.json({ ok: true, token, link });
});

app.post("/api/alr/request-signature", (req, res) => {
  const { name, firstname, email } = req.body;
  const token = generateToken(16);
  store.tokens.set(token, {
    formData: { name, firstname, email },
    signatureBase64: null,
    signed: false,
  });
  const link = `${BASE_URL}/auth/form/signature/${token}`;
  res.json({ ok: true, token, link });
});


app.post("/api/alr-435/request-signature", (req, res) => {
  const { name, firstname, email, verifyToken } = req.body;

  if (!verifyToken || typeof verifyToken !== "string") {
    return res.status(400).json({
      ok: false,
      message: "Token fehlt",
    });
  }

  const verifyData = tokenCache.get(verifyToken);

  if (!verifyData) {
    return res.status(401).json({
      ok: false,
      message: "Ungültiger oder abgelaufener Token",
    });
  }

  if (verifyData.expiresAt <= Date.now()) {
    tokenCache.delete(verifyToken);

    return res.status(401).json({
      ok: false,
      message: "Token abgelaufen",
    });
  }

  // Optional: prüfen, ob die Mail auch wirklich zur verifizierten Mail passt
  if (verifyData.email !== email?.trim().toLowerCase()) {
    return res.status(403).json({
      ok: false,
      message: "Token gehört nicht zu dieser E-Mail",
    });
  }

  // Optional: verifyToken direkt löschen, damit er nur einmal nutzbar ist
  tokenCache.delete(verifyToken);

  const token = generateToken(16);

  store.tokens.set(token, {
    formData: { name, firstname, email },
    signatureBase64: null,
    signed: false,
    createdAt: Date.now(),
  });

  const link = `${BASE_URL}/auth/form/signature/${token}`;

  res.json({
    ok: true,
    token,
    link,
  });
});
// SSE für Signatur-Wartefunktion
app.get("/api/subscribe/:token", (req, res) => {
  const token = req.params.token;
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();

  const clients = store.sseClients.get(token) || [];
  clients.push(res);
  store.sseClients.set(token, clients);

  const t = store.tokens.get(token);
  if (t && t.signed) {
    res.write(`event: signed\ndata: ${JSON.stringify({ signed: true })}\n\n`);
  }

  req.on("close", () => {
    const list = store.sseClients.get(token) || [];
    const idx = list.indexOf(res);
    if (idx !== -1) list.splice(idx, 1);
    store.sseClients.set(token, list);
  });
});

// Route für Signatur-Seite (liefert public/sign.html)
app.get("/auth/form/signature/:token", (req, res) => {
  const token = req.params.token;
  if (!store.tokens.has(token)) return res.status(404).send("Token nicht gefunden");
  res.sendFile(path.join(__dirname, "sign.html"));
});

// Signatur abrufen (als Bild)
app.get("/api/signature/:token", (req, res) => {
  const token = req.params.token;
  const entry = store.tokens.get(token);
  if (!entry || !entry.signatureBase64) return res.status(404).send("Not found");
  const matches = entry.signatureBase64.match(/^data:(image\/png|image\/jpeg);base64,(.+)$/);
  if (!matches) return res.status(400).send("Bad data");
  res.setHeader("Content-Type", matches[1]);
  res.send(Buffer.from(matches[2], "base64"));
});

// Signatur empfangen (POST)
app.post("/api/sign/:token", (req, res) => {
  const token = req.params.token;
  const entry = store.tokens.get(token);
  if (!entry) return res.status(404).json({ error: "Token not found" });

  const { imageBase64 } = req.body;
  if (!imageBase64) return res.status(400).json({ error: "imageBase64 required" });

  entry.signatureBase64 = imageBase64;
  entry.signed = true;
  store.tokens.set(token, entry);

  // SSE an alle Clients senden
  const clients = store.sseClients.get(token) || [];
  clients.forEach((r) => {
    try {
      r.write(`event: signed\ndata: ${JSON.stringify({ signed: true })}\n\n`);
    } catch (e) {}
  });

  res.json({ ok: true });
});

// Route: /download-proxy/:folder/:publicId
app.get("/download-proxy/:folder/:publicId", async (req, res) => {
  const { folder, publicId } = req.params;
  const ext = req.query.ext || "pdf";

  try {
    // Erzeuge die Cloudinary URL direkt (öffentlich)
    const fileUrl = `https://res.cloudinary.com/dr3jl8twj/raw/upload/f_auto/${folder}/${publicId}`;

    const fetch = (await import("node-fetch")).default;
    const response = await fetch(fileUrl);
    if (!response.ok) throw new Error("Fehler beim Abruf der Datei");

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.setHeader("Content-Type", "application/pdf"); // oder application/octet-stream
    res.setHeader("Content-Disposition", `attachment; filename="${publicId}.${ext}"`);
    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).send("Download fehlgeschlagen");
  }
});


// ===== Upload-Endpoint: PDF empfangen und zu Cloudinary hochladen =====
// Wir speichern PDFs als "raw" und als "authenticated" (damit private_download_url funktioniert)
app.post("/pdf/new/sign/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Keine Datei erhalten" });

    const { firstname, lastname } = req.body; // vom Frontend senden

    // Generiere einen sauberen public_id
    const publicId = `${firstname.toLowerCase()}_${lastname.toLowerCase()}`;

    const bufferStream = new stream.PassThrough();
    bufferStream.end(req.file.buffer);

  const uploadStream = cloudinary.uploader.upload_stream(
  { resource_type: "raw", folder: "signed_pdfs", public_id: publicId },
  async (error, result) => {
    if (error) {
      return res.status(500).json({ error: "Upload zu Cloudinary fehlgeschlagen" });
    }

    res.json({
      success: true,
      resp: `Neuanmeldungs PDF erfolgreich auf Server gespeichert`,
    });
  }
);


    bufferStream.pipe(uploadStream);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Serverfehler" });
  }
});


app.post("/pdf/alr/sign/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Keine Datei erhalten" });

    const { firstname, lastname } = req.body; // vom Frontend senden

    // Generiere einen sauberen public_id
    const publicId = `${firstname.toLowerCase()}_${lastname.toLowerCase()}`;

    const bufferStream = new stream.PassThrough();
    bufferStream.end(req.file.buffer);

const uploadStream = cloudinary.uploader.upload_stream(
  { resource_type: "raw", folder: "signed_pdfs_alr", public_id: publicId },
  async (error, result) => {
    if (error) {
      return res.status(500).json({ error: "Upload zu Cloudinary fehlgeschlagen" });
    }
    res.json({
      success: true,
      resp: `Vater-Kind-Zelten Anmeldungs PDF auf Server gespeichert`,
    });
  }
);


    bufferStream.pipe(uploadStream);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

function generateSafeId(public_id) {
  const hash = crypto.createHash('sha256')
    .update(public_id)
    .digest('hex');
  
  // UUID-ähnliches Format (36 Zeichen)
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    hash.slice(12, 16),
    hash.slice(16, 20),
    hash.slice(20, 32)
  ].join('-');
}

// ===== Liste aller PDFs – nur Metadaten + anonymer Hash-ID =====
app.get("/api/files/new", async (req, res) => {
  try {
    const result = await cloudinary.search
      .expression(`folder:signed_pdfs/*`)
      .sort_by("public_id", "asc")
      .max_results(100)
      .execute({ resource_type: "raw" });

    const files = result.resources.map(file => {
      const safeId = generateSafeId(file.public_id);

      return {
        id: safeId,                           // ← das ist jetzt der öffentliche Identifier
        filename: file.filename,             // generisch – kein Leak!
        createdAt: file.created_at || new Date().toISOString(),
        format: file.format,
        downloadUrl: `https://api.duerenerferienspass.de/pdf/raw/${safeId}`
        // Alternativ: `https://api.duerenerferienspass.de/pdf/raw/${safeId}`
      };
    });

    res.json({ success: true, files });
  } catch (err) {
    console.error("Cloudinary Fehler (new):", err);
    res.status(500).json({ success: false, message: "Fehler beim Abrufen der Dateien" });
  }
});

app.get("/api/files/alr", async (req, res) => {
  try {
    const result = await cloudinary.search
      .expression(`folder:signed_pdfs_alr/*`)
      .sort_by("public_id", "asc")
      .max_results(100)
      .execute({ resource_type: "raw" });

    const files = result.resources.map(file => {
      const safeId = generateSafeId(file.public_id);

      return {
        id: safeId,
        filename: file.filename,  // generisch
        createdAt: file.created_at || new Date().toISOString(),
        format: file.format,
        downloadUrl: `https://api.duerenerferienspass.de/pdf/raw/${safeId}`
      };
    });

    res.json({ success: true, files });
  } catch (err) {
    console.error("Cloudinary Fehler (alr):", err);
    res.status(500).json({ success: false, message: "Fehler beim Abrufen der Dateien" });
  }
});
app.get("/pdf/raw/:safeId", async (req, res) => {
  const { safeId } = req.params;

  try {
    const folders = ["signed_pdfs", "signed_pdfs_alr"];
    let match = null;

    for (const folder of folders) {
      const result = await cloudinary.search
        .expression(`folder:${folder}/*`)
        .max_results(500)
        .execute({ resource_type: "raw" });

      match = result.resources.find(file => generateSafeId(file.public_id) === safeId);
      if (match) break;
    }

    if (!match) {
      return res.status(404).json({ success: false, message: "Datei nicht gefunden" });
    }

    const fileUrl = cloudinary.url(match.public_id, {
      resource_type: "raw",
      secure: true,
    });

    const fetch = (await import("node-fetch")).default;
    const upstream = await fetch(fileUrl);
    if (!upstream.ok) throw new Error("Cloudinary fetch fehlgeschlagen");

    const baseName = (match.filename || "anmeldung").replace(/\.[^/.]+$/, "");
    const filename = `${baseName}_anmeldung.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    upstream.body.pipe(res);

  } catch (err) {
    console.error("Download-Fehler:", err);
    res.status(500).json({ success: false, message: "Interner Fehler beim Download" });
  }
});

const activeUsers = new Map();      // userId → { lastActive: Date, ... }
const activityLog = [];             // { date: "2026-02-18", count: number }
if (activityLog.length > 2000) activityLog.shift();
// Hilfsfunktion: aktuelle aktive User (letzte 5 Minuten als "online")
function getCurrentOnline() {
  const now = Date.now();
  const fiveMinAgo = now - 5 * 60 * 1000;

  const online = [];
  for (const [userId, data] of activeUsers.entries()) {
    if (data.lastActive > fiveMinAgo) {
      online.push({
        userId,
        lastActive: data.lastActive.toISOString(),
        // hier ggf. mehr Infos: ip, sessionId, device, ...
      });
    } else {
      // optional: alte Einträge aufräumen
      activeUsers.delete(userId);
    }
  }
  return online;
}

// Hilfsfunktion: History der letzten 30 Tage
function getLast30DaysHistory() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const history = [];

  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dateStr = date.toISOString().split("T")[0];

    // Zähle Einträge für diesen Tag
    const count = activityLog.filter(entry => {
      const entryDate = new Date(entry.timestamp);
      entryDate.setHours(0, 0, 0, 0);
      return entryDate.getTime() === date.getTime();
    }).length;

    history.push({ date: dateStr, count });
  }

  // neueste zuerst (wie im Chart üblich)
  return history.reverse();
}

// ────────────────────────────────────────────────
// GET /admin/u/0/activity/
// ────────────────────────────────────────────────
app.get("/admin/u/0/activity/", (req, res) => {
  try {
    const current = getCurrentOnline();
    const history = getLast30DaysHistory();

    res.json({
      ok: true,
      currentOnline: current,
      history,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Internal server error" });
  }
});


app.post("/admin/u/0/activity/", (req, res) => {
  try {
    const { userId, action, page, ip } = req.body;

    if (!userId) {
      return res.status(400).json({ ok: false, error: "userId is required" });
    }

    const now = new Date();

    // Aktuellen User updaten / hinzufügen
    activeUsers.set(userId, {
      lastActive: now,
      lastAction: action || "unknown",
      lastPage: page || null,
      ip: ip || req.ip,
    });

    // Log für History
    activityLog.push({
      timestamp: now.toISOString(),
      userId,
      action: action || "view",
    });

    res.json({ ok: true, message: "Activity registered" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Internal server error" });
  }
});

app.post("/api/ferienspass/verifyUser", async (req, res) => {
  try {
    const { email, firstname, name } = req.body;

    if ((!email || typeof email !== "string") && (!firstname || !name)) {
      return res.status(400).json({
        ok: false,
        message: "Email oder Vor- und Nachname erforderlich",
      });
    }

    const response = await fetch(
      "https://duerenerferienspass.de/a3746307946907346509734865/?ferienspass=r"
    );

    if (!response.ok) {
      return res.status(500).json({
        ok: false,
        message: "Fehler beim Laden der Datenbank",
      });
    }

    const rawText = await response.text();
    console.log("RAW RESPONSE:", rawText);

    const users = JSON.parse(rawText);

    const normalizedEmail = email?.trim().toLowerCase();
    const normalizedFirstname = firstname?.trim().toLowerCase();
    const normalizedName = name?.trim().toLowerCase();

    const allUsers =
      users && typeof users === "object"
        ? Object.values(users).flat().filter(Boolean)
        : [];

    console.log("ALL USERS COUNT:", allUsers.length);

    let existingUser = null;

    if (normalizedEmail) {
      existingUser = allUsers.find(
        (user) =>
          user &&
          typeof user.e_mail_adresse === "string" &&
          user.e_mail_adresse.trim().toLowerCase() === normalizedEmail
      );
    }

    if (!existingUser && normalizedFirstname && normalizedName) {
      existingUser = allUsers.find(
        (user) =>
          user &&
          typeof user.vorname === "string" &&
          typeof user.name === "string" &&
          user.vorname.trim().toLowerCase() === normalizedFirstname &&
          user.name.trim().toLowerCase() === normalizedName
      );
    }

    if (!existingUser) {
      return res.json({
        ok: true,
        exists: false,
      });
    }

    const token = generateToken(50);
    const expiresAt = Date.now() + 5 * 60 * 1000;

    tokenCache.set(token, {
      email: normalizedEmail || null,
      firstname: normalizedFirstname || null,
      name: normalizedName || null,
      exists: true,
      expiresAt,
    });

    return res.json({
      ok: true,
      exists: true,
      token,
      expiresIn: 300,
    });
  } catch (error) {
    console.error("verifyUser error:", error);
    return res.status(500).json({
      ok: false,
      message: "Serverfehler",
      error: error.message,
    });
  }
});


app.post("/api/save-saveNewUser-user", async (req, res) => {
  try {
    const {
      bic,
      ort,
      plz,
      bank,
      iban,
      name,
      strasse,
      vorname,
      tel_handy,
      bemerkungen,
      jahresbeitrag,
      austrittsdatum,
      e_mail_adresse,
      eintrittsdatum,
      geworben_durch,
      postanschreiben,
      nicht_erreichbar,
      e_mail_validiert_am,
      mailing_per_briefpost
    } = req.body;

    // Pflichtfelder prüfen
    if (!name || !vorname || !strasse || !plz || !ort || !iban || !bank) {
      return res.status(400).json({
        ok: false,
        message: "Pflichtfelder fehlen"
      });
    }

    const year = String(eintrittsdatum || new Date().getFullYear());

    // 1. Aktuelle Datenbank laden
    const readRes = await fetch(
      "https://duerenerferienspass.de/a3746307946907346509734865/?ferienspass=r"
    );

    if (!readRes.ok) {
      return res.status(500).json({
        ok: false,
        message: "Fehler beim Laden der Datenbank"
      });
    }

    const db = await readRes.json();

    // Falls Jahr noch nicht existiert
    if (!Array.isArray(db[year])) {
      db[year] = [];
    }

    // Optional: Duplikat-Prüfung
    const normalizedEmail = e_mail_adresse?.trim().toLowerCase() || null;
    const normalizedName = name.trim().toLowerCase();
    const normalizedVorname = vorname.trim().toLowerCase();

    const alreadyExists = db[year].some((user) => {
      const sameEmail =
        normalizedEmail &&
        user.e_mail_adresse &&
        String(user.e_mail_adresse).trim().toLowerCase() === normalizedEmail;

      const sameName =
        String(user.name || "").trim().toLowerCase() === normalizedName &&
        String(user.vorname || "").trim().toLowerCase() === normalizedVorname;

      return sameEmail || sameName;
    });

    if (alreadyExists) {
      return res.status(409).json({
        ok: false,
        message: "Mitglied existiert bereits"
      });
    }

    // 2. Neuen User bauen
    const newUser = {
      bic: bic || null,
      ort: ort || null,
      plz: plz ? Number(plz) : null,
      bank: bank || null,
      iban: iban || null,
      name: name || null,
      strasse: strasse || null,
      vorname: vorname || null,
      tel_handy: tel_handy || null,
      bemerkungen: bemerkungen || null,
      jahresbeitrag: jahresbeitrag ?? 36,
      austrittsdatum: austrittsdatum || null,
      e_mail_adresse: normalizedEmail,
      eintrittsdatum: Number(year),
      geworben_durch: geworben_durch || null,
      postanschreiben: postanschreiben || null,
      nicht_erreichbar: nicht_erreichbar || "X",
      e_mail_validiert_am: e_mail_validiert_am || null,
      mailing_per_briefpost: mailing_per_briefpost || null
    };

    db[year].push(newUser);

    // 3. DB zurückschreiben
    const writeRes = await fetch(
      "https://duerenerferienspass.de/a3746307946907346509734865/?ferienspass=w",
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(db)
      }
    );

    if (!writeRes.ok) {
      const errText = await writeRes.text();
      return res.status(500).json({
        ok: false,
        message: "Fehler beim Speichern des neuen Mitglieds",
        error: errText
      });
    }

    return res.status(200).json({
      ok: true,
      message: "Neues Mitglied erfolgreich gespeichert",
      user: newUser
    });
  } catch (error) {
    console.error("save-saveNewUser-user error:", error);

    return res.status(500).json({
      ok: false,
      message: "Serverfehler",
      error: error.message
    });
  }
});
 
// _________________ GEEDS CLOUD ___________________
let userData = {
  username: "geedsadmin",
  password: "geeds123",
};

// ===============================
// LOGIN
// ===============================
app.get("/login", (req, res) => {
  const { user, pass } = req.query;

  if (!user || !pass) {
    return res.status(400).json({ error: "missing" });
  }

  if (user !== userData.username || pass !== userData.password) {
    return res.status(401).json({ error: "invalid credentials" });
  }

  const deviceId = uid();

  const token = jwt.sign(
    { user: userData.username, deviceId },
    "supersecret",
    { expiresIn: "7d" }
  );

  sessions.set(token, {
    user: userData.username,
    deviceId,
    createdAt: Date.now(),
  });

  if (!devices.has(userData.username)) {
    devices.set(userData.username, []);
  }

  devices.get(userData.username).push({
    deviceId,
    ip: req.ip,
    lastSeen: Date.now(),
  });

  res.json({ key: token, session: token });
});


// ===============================
// ME
// ===============================
app.get("/me", (req, res) => {
  const token = req.query.key;
  if (!token) return res.status(401).json({ ok: false });

  try {
    const data = jwt.verify(token, "supersecret");
    res.json({ ok: true, user: data.user });
  } catch {
    res.status(401).json({ ok: false });
  }
});

// ===============================
// LOGOUT
// ===============================
app.post("/logout", (req, res) => {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "unauthorized" });

  const token = auth.replace("Bearer ", "");

  let user;
  try {
    user = jwt.verify(token, "supersecret");
  } catch {
    return res.status(401).json({ error: "invalid token" });
  }

  sessions.delete(token);

  const list = devices.get(user.user) || [];
  devices.set(
    user.user,
    list.filter(d => d.deviceId !== user.deviceId)
  );

  res.json({ ok: true });
});

// ===============================
// DEVICES
// ===============================
app.get("/devices", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  res.json(devices.get(user.user) || []);
});

// ===============================
// UPLOAD
// ===============================
app.post("/upload", upload.single("file"), async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const path = req.body.path || "/";

  const bufferStream = new stream.PassThrough();
  bufferStream.end(req.file.buffer);

const uploadStream = cloudinary.uploader.upload_stream(
  {
    resource_type: req.file.mimetype === "application/pdf" ? "raw" : "auto",
    folder: `drive/${user.user}${path}`,
    access_mode: "public", // 👈 wichtig
  },
  (err, result) => {
      if (err) return res.status(500).json({ error: "cloud error" });

      const file = {
        id: uid(),
        user: user.user,
        name: req.file.originalname,
        path,
        url: result.secure_url,
        cloudId: result.public_id,
        size: req.file.size,
        createdAt: Date.now(),

        // 🔥 SINGLE SOURCE OF TRUTH FOR PUBLIC STATE
        publicId: null,
      };

      if (!files.has(user.user)) files.set(user.user, []);
      files.get(user.user).push(file);

      res.json(file);
    }
  );

  bufferStream.pipe(uploadStream);
});

app.get("/files", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { id } = req.query;
  if (!id) return res.status(400).json({ error: "missing id" });

  const userFiles = files.get(user.user) || [];

  const file = userFiles.find(f => f.id === id);

  if (!file) {
    return res.status(404).json({ error: "file not found" });
  }

  res.json(file);
});

// ================================
// NEW UPLOAD FIELD
// ================================
app.post("/newuploadfield", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { name } = req.body || req.query;
  if (!name || typeof name !== "string" || name.trim() === "") {
    return res.status(400).json({ error: "Name is required" });
  }

  const folderNameClean = name.trim();

  const publicId = uid();

  const folder = {
    id: uid(),
    name: folderNameClean,
    parentPath: "/",
    user: user.user,
    createdAt: Date.now(),
    publicId: publicId,
    isUploadField: true,
    activated: true,           // ← neu
  };

  if (!folders.has(user.user)) folders.set(user.user, []);
  folders.get(user.user).push(folder);

  uploadFields.set(publicId, {
    folder,
    useKeys: new Map(),
  });

  const fieldLink = `/public/upload/${publicId}`;
  const bucketLink = `/public/share/${publicId}`;

  res.json({
    ok: true,
    publicId,
    fieldLink,
    bucketLink,
    name: folderNameClean,
    activated: true
  });
});

// ================================
// ACTIVATE / DEACTIVATE UPLOAD FIELD
// ================================
app.get("/activate", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { publicId } = req.query;
  if (!publicId) return res.status(400).json({ error: "publicId required" });

  const fieldData = uploadFields.get(publicId);
  if (!fieldData) return res.status(404).json({ error: "Upload field not found" });

  // Nur Besitzer darf ändern
  if (fieldData.folder.user !== user.user) {
    return res.status(403).json({ error: "forbidden" });
  }

  fieldData.folder.activated = true;
  res.json({ ok: true, activated: true, message: "Upload field activated" });
});

app.get("/deactivate", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { publicId } = req.query;
  if (!publicId) return res.status(400).json({ error: "publicId required" });

  const fieldData = uploadFields.get(publicId);
  if (!fieldData) return res.status(404).json({ error: "Upload field not found" });

  if (fieldData.folder.user !== user.user) {
    return res.status(403).json({ error: "forbidden" });
  }

  fieldData.folder.activated = false;
  res.json({ ok: true, activated: false, message: "Upload field deactivated" });
});

// ===============================
// PARSE (PRIVATE + PUBLIC)
// ===============================
// ===============================
// PARSE (PRIVATE + PUBLIC) - UPDATED
// ===============================
app.get("/parse", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const type = req.query.type || "private";
  const path = req.query.path || "/";

  const userFiles = files.get(user.user) || [];
  const userFolders = folders.get(user.user) || [];

  // ========================
  // PUBLIC VIEW
  // ========================
  if (type === "public") {
    const publicFilesList = [];
    const publicFoldersList = [];

    // 1. Öffentlich freigegebene Dateien
    for (const allFiles of files.values()) {
      publicFilesList.push(
        ...allFiles.filter(f => f.publicId)
      );
    }

    // 2. Öffentlich freigegebene Ordner + Upload Fields
    for (const [owner, allFolders] of folders.entries()) {
      for (const folder of allFolders) {
        if (!folder.publicId) continue;

        const folderPath = folder.parentPath === "/" 
          ? `/${folder.name}` 
          : `${folder.parentPath}/${folder.name}`;

        const filesInFolder = files.get(owner)?.filter(f => f.path === folderPath) || [];

        const folderData = { 
          ...folder,
          fileCount: filesInFolder.length 
        };

        // Upload Field spezifische Infos
        if (folder.isUploadField) {
          folderData.isUploadField = true;
          folderData.activated = folder.activated !== false; // default true
          
          // Optional: Links für Frontend
          folderData.fieldLink = `/public/upload/${folder.publicId}`;
          folderData.bucketLink = `/public/share/${folder.publicId}`;
        }

        publicFoldersList.push(folderData);
      }
    }

    return res.json({
      files: publicFilesList,
      folders: publicFoldersList
    });
  }

  // ========================
  // PRIVATE VIEW (unverändert)
  // ========================
  const filteredFiles = userFiles.filter(
    f => (f.path || "/") === path
  );

  const filteredFolders = userFolders
    .filter(f => (f.parentPath || "/") === path)
    .map(folder => {
      const folderPath =
        folder.parentPath === "/"
          ? `/${folder.name}`
          : `${folder.parentPath}/${folder.name}`;

      const size = getFolderSize(folderPath, userFiles, userFolders);

      return {
        ...folder,
        size,
        sizeMB: size / (1024 * 1024),
        sizeGB: size / (1024 * 1024 * 1024),
      };
    });

  res.json({
    files: filteredFiles,
    folders: filteredFolders,
  });
});


app.get("/download/:id", async (req, res) => {
  try {
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: "unauthorized" });

    const userFiles = files.get(user.user) || [];
    const file = userFiles.find(f => f.id === req.params.id);

    if (!file) {
      return res.status(404).json({ error: "file not found" });
    }

    const fetch = (await import("node-fetch")).default;
    const upstream = await fetch(file.url);

    if (!upstream.ok) {
      throw new Error("Cloudinary fetch fehlgeschlagen");
    }

    // 🧠 Name sauber bauen
    const baseName = file.name.replace(/\.[^/.]+$/, "");
    const ext = file.name.split(".").pop() || "pdf";
    const filename = `${baseName}.${ext}`;

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );

    res.setHeader(
      "Content-Type",
      file.mime || "application/octet-stream"
    );

    upstream.body.pipe(res);
  } catch (err) {
    console.error("Download-Fehler:", err);
    res.status(500).json({ error: "internal error" });
  }
});

// ===============================
// PUBLISH SYSTEM (FIXED)
// ===============================
app.post("/publish", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { fileId } = req.body;

  const userFiles = files.get(user.user) || [];
  const file = userFiles.find(f => f.id === fileId);

  if (!file) return res.status(404).json({ error: "not found" });

  // already published → return same id
  if (file.publicId) {
    return res.json({
      id: file.publicId,
      url: `/public/share/${file.publicId}`,
    });
  }

  const publicId = uid();
  file.publicId = publicId;

  res.json({
    id: publicId,
    url: `/public/share/${publicId}`,
  });
});

app.post("/publishfolder", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { folderId } = req.body;

  const userFolders = folders.get(user.user) || [];
  const folder = userFolders.find(f => f.id === folderId);

  if (!folder) {
    return res.status(404).json({ error: "folder not found" });
  }

  if (folder.publicId) {
    return res.json({
      id: folder.publicId,
      type: "folder",
      url: `/public/share/${folder.publicId}`
    });
  }

  folder.publicId = uid();

  res.json({
    id: folder.publicId,
    type: "folder",
    url: `/public/share/${folder.publicId}`
  });
});

// ===============================
// UNPUBLISH
// ===============================
app.post("/unpublish", (req, res) => {
  const user = getUser(req);
  if (!user) {
    return res.status(401).json({ error: "unauthorized" });
  }

  const raw = req.body.publicId || req.body.id;

  const publicId =
    typeof raw === "string"
      ? raw
      : raw?.publicId;

  // Dateien prüfen
  const userFiles = files.get(user.user) || [];

  const file = userFiles.find(
    f => String(f.publicId) === String(publicId)
  );

  if (file) {
    file.publicId = null;
    return res.json({ ok: true, type: "file" });
  }

  // Ordner prüfen
  const userFolders = folders.get(user.user) || [];

  const folder = userFolders.find(
    f => String(f.publicId) === String(publicId)
  );

  if (folder) {
    folder.publicId = null;
    return res.json({ ok: true, type: "folder" });
  }

  return res.status(404).json({ error: "not found" });
});

// ===============================
// PUBLIC CHECK
// ===============================
function buildFolderTree(folderPath, userFiles, userFolders) {
  const filesInFolder = userFiles.filter(
    f => (f.path || "/") === folderPath
  );

  const childFolders = userFolders
    .filter(f => f.parentPath === folderPath)
    .map(folder => {
      const childPath =
        folder.parentPath === "/"
          ? `/${folder.name}`
          : `${folder.parentPath}/${folder.name}`;

      return {
        ...folder,
        children: buildFolderTree(
          childPath,
          userFiles,
          userFolders
        )
      };
    });

  return {
    files: filesInFolder,
    folders: childFolders
  };
}

app.get("/checkpublic", (req, res) => {
  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: "missing id" });
  }

  // Check files first
  for (const userFiles of files.values()) {
    const file = userFiles.find(f => f.publicId === id);
    if (file) {
      return res.json({
        type: "file",
        ...file
      });
    }
  }

  // Check regular folders + upload fields
  for (const [username, userFolders] of folders.entries()) {
    const folder = userFolders.find(f => f.publicId === id);

    if (!folder) continue;

    const userFiles = files.get(username) || [];

    const folderPath =
      folder.parentPath === "/"
        ? `/${folder.name}`
        : `${folder.parentPath}/${folder.name}`;

    const tree = buildFolderTree(folderPath, userFiles, userFolders);

    const response = {
      type: "folder",
      ...folder,
      ...tree
    };

    // === UPLOAD FIELD SPECIFIC ===
    if (folder.isUploadField) {
      const fieldData = uploadFields.get(id);
      if (fieldData) {
        const tempKey = generateTempKey();
        const expiresAt = Date.now() + 20 * 1000; // 20 seconds

        fieldData.useKeys.set(tempKey, expiresAt);

        // Cleanup old keys
        for (const [k, exp] of fieldData.useKeys.entries()) {
          if (exp < Date.now()) fieldData.useKeys.delete(k);
        }

        response.isUploadField = true;
        response.useKey = tempKey; // one-time use key
        response.expiresIn = 20;
      }
    }

    return res.json(response);
  }

  res.status(404).json({ error: "not found" });
});

// ================================
// FIELD UPLOAD (public, key-protected)
// ================================
// ================================
// FIELD UPLOAD (public, key-protected)
// ================================
app.post("/fieldUpload", upload.single("file"), async (req, res) => {
  const { id, key } = req.body;

  if (!id || !key) {
    return res.status(400).json({ error: "id and key required" });
  }

  const fieldData = uploadFields.get(id);
  if (!fieldData) {
    return res.status(404).json({ error: "Upload field not found" });
  }

  // ← NEU: Deaktiviert-Prüfung
  if (fieldData.folder.activated === false) {
    return res.status(403).json({ error: "Upload field is deactivated" });
  }

  const expiresAt = fieldData.useKeys.get(key);
  if (!expiresAt || expiresAt < Date.now()) {
    fieldData.useKeys.delete(key);
    return res.status(403).json({ error: "Invalid or expired key" });
  }

  fieldData.useKeys.delete(key);

  if (!req.file) {
    return res.status(400).json({ error: "No file received" });
  }

  const user = fieldData.folder.user;
  const folderPath = fieldData.folder.parentPath === "/"
    ? `/${fieldData.folder.name}`
    : `${fieldData.folder.parentPath}/${fieldData.folder.name}`;

  const bufferStream = new stream.PassThrough();
  bufferStream.end(req.file.buffer);

  const uploadStream = cloudinary.uploader.upload_stream(
    {
      resource_type: req.file.mimetype === "application/pdf" ? "raw" : "auto",
      folder: `drive/${user}${folderPath}`,
      access_mode: "public",
    },
    (err, result) => {
      if (err) {
        console.error("Cloudinary upload error:", err);
        return res.status(500).json({ error: "Upload failed" });
      }

      const newFile = {
        id: uid(),
        user: user,
        name: req.file.originalname,
        path: folderPath,
        url: result.secure_url,
        cloudId: result.public_id,
        size: req.file.size,
        createdAt: Date.now(),
        publicId: null,
      };

      if (!files.has(user)) files.set(user, []);
      files.get(user).push(newFile);

      res.json({
        ok: true,
        message: "File uploaded successfully",
        file: { name: newFile.name, size: newFile.size }
      });
    }
  );

  bufferStream.pipe(uploadStream);
});

setInterval(() => {
  const now = Date.now();
  for (const [pid, data] of uploadFields.entries()) {
    for (const [k, exp] of data.useKeys.entries()) {
      if (exp < now) data.useKeys.delete(k);
    }
  }
}, 10_000);


// ===============================
// DELETE FILE
// ===============================
app.delete("/file", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const id = req.query.id;
  const type = req.query.type || "file";

  // =====================
  // DELETE FILE
  // =====================
  if (type === "file") {
    let userFiles = files.get(user.user) || [];
    userFiles = userFiles.filter(f => f.id !== id);

    files.set(user.user, userFiles);

    return res.json({ ok: true, type: "file" });
  }

  // =====================
  // DELETE FOLDER
  // =====================
  if (type === "folder") {
    let userFolders = folders.get(user.user) || [];

    // folder finden
    const folder = userFolders.find(f => f.id === id);
    if (!folder) {
      return res.status(404).json({ error: "folder not found" });
    }

    const folderPath =
      folder.parentPath === "/"
        ? `/${folder.name}`
        : `${folder.parentPath}/${folder.name}`;

    // 1. delete folder itself
    userFolders = userFolders.filter(f => f.id !== id);

    // 2. delete subfolders
    userFolders = userFolders.filter(f => {
      const fp =
        f.parentPath === "/"
          ? `/${f.name}`
          : `${f.parentPath}/${f.name}`;

      return !fp.startsWith(folderPath);
    });

    folders.set(user.user, userFolders);

    // 3. delete files inside folder + subfolders
    let userFiles = files.get(user.user) || [];

    userFiles = userFiles.filter(f => {
      return !f.path.startsWith(folderPath);
    });

    files.set(user.user, userFiles);

    return res.json({ ok: true, type: "folder" });
  }

  return res.status(400).json({ error: "invalid type" });
});

// ===============================
// MOVE
// ===============================
app.post("/move", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { fileId, newPath } = req.body;

  const userFiles = files.get(user.user) || [];

  const file = userFiles.find(f => f.id === fileId);
  if (!file) return res.status(404).json({ error: "not found" });

  file.path = newPath;

  res.json({ ok: true });
});

// ===============================
// RENAME
// ===============================
app.post("/rename", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { id, newName } = req.body;

  const userFiles = files.get(user.user) || [];

  const file = userFiles.find(f => f.id === id);
  if (!file) return res.status(404).json({ error: "not found" });

  file.name = newName;

  res.json({ ok: true });
});

// ===============================
// FOLDERS
// ===============================
app.post("/newFolder", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const { name, parentPath } = req.body;

  const folder = {
    id: uid(),
    name,
    parentPath: parentPath || "/",
    user: user.user,
    createdAt: Date.now(),
    publicId: null
  };

  if (!folders.has(user.user)) folders.set(user.user, []);
  folders.get(user.user).push(folder);

  res.json(folder);
});

app.get("/folders", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  res.json(folders.get(user.user) || []);
});

// ===============================
// STORAGE
// ===============================
app.get("/getStorage", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "unauthorized" });

  const userFiles = files.get(user.user) || [];
  const userFolders = folders.get(user.user) || [];

  const limit = 2 * 1024 * 1024 * 1024;

  // TOTAL USED
  const usedBytes = userFiles.reduce((sum, f) => sum + (f.size || 0), 0);

  // TOP 5 BIGGEST FILES
  const top5Files = [...userFiles]
    .sort((a, b) => (b.size || 0) - (a.size || 0))
    .slice(0, 5)
    .map(f => ({
      id: f.id,
      name: f.name,
      path: f.path,
      size: f.size || 0,
      sizeMB: ((f.size || 0) / (1024 * 1024)).toFixed(2),
    }));

  res.json({
    usedBytes,
    usedGB: usedBytes / (1024 * 1024 * 1024),
    freeBytes: limit - usedBytes,
    freeGB: (limit - usedBytes) / (1024 * 1024 * 1024),
    percentUsed: (usedBytes / limit) * 100,
    percentFree: 100 - (usedBytes / limit) * 100,
    fileCount: userFiles.length,
    top5Files,
  });
});

function getFolderSize(folderPath, files, folders) {
  let size = 0;

  // add files in this folder
  for (const f of files) {
    if ((f.path || "/") === folderPath) {
      size += f.size || 0;
    }
  }

  // add subfolders recursively
  for (const folder of folders) {
    const fullPath = folder.parentPath === "/" 
      ? `/${folder.name}` 
      : `${folder.parentPath}/${folder.name}`;

    if (folder.parentPath === folderPath) {
      size += getFolderSize(fullPath, files, folders);
    }
  }

  return size;
}

// Fallback root
app.get("/", (req, res) => {
  res.send("Signer server is running.");
});

// Start
app.listen(PORT, () => console.log(`Server läuft auf http://localhost:${PORT}`));

