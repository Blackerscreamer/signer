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

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(bodyParser.json({ limit: "10mb" }));
app.use(express.static("public"));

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



function generateToken() {
  return crypto.randomBytes(16).toString("hex");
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
  const token = generateToken();
  store.tokens.set(token, {
    formData: { name, firstname, email },
    signatureBase64: null,
    signed: false,
  });
  const link = `${BASE_URL}/auth/form/signature/${token}`;
  res.json({ ok: true, token, link });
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


// ===== Liste aller PDFs – gibt nur Metadaten + eigene ID/URL zurück =====
app.get("/api/files/new", async (req, res) => {
  try {
    const result = await cloudinary.search
      .expression(`folder:signed_pdfs/*`)
      .sort_by("public_id", "asc")
      .max_results(100)
      .execute({ resource_type: "raw" });

    const files = result.resources.map(file => {
      // Wir nehmen z. B. den letzten Teil des public_id als Identifier
      // oder den kompletten public_id – je nachdem was dir lieber ist
      const id = file.public_id.split('/').pop(); // z. B. "oug_tomato"

      return {
        id,                           // → für den Download-Link
        public_id: file.public_id,    // optional – falls Frontend es braucht
        filename: file.filename || `${id}.pdf`,
        format: file.format,
        // KEINE Cloudinary-URL mehr nach außen!
        downloadUrl: `/pdf/raw/${id}`,           // ← eigene URL
        // Alternativ schöner: `/download/signed/${id}.pdf`
      };
    });

    res.json({ success: true, files });
  } catch (err) {
    console.error("Cloudinary Fehler:", err);
    res.status(500).json({ success: false, message: "Fehler beim Abrufen der Dateien" });
  }
});

// Gleiches Prinzip für den anderen Ordner
app.get("/api/files/alr", async (req, res) => {
  try {
    const result = await cloudinary.search
      .expression(`folder:signed_pdfs_alr/*`)
      .sort_by("public_id", "asc")
      .max_results(100)
      .execute({ resource_type: "raw" });

    const files = result.resources.map(file => {
      const id = file.public_id.split('/').pop();

      return {
        id,
        public_id: file.public_id,
        filename: file.filename || `${id}.pdf`,
        format: file.format,
        downloadUrl: `/pdf/raw/${id}`,   // oder anderer Pfad
      };
    });

    res.json({ success: true, files });
  } catch (err) {
    console.error("Cloudinary Fehler:", err);
    res.status(500).json({ success: false, message: "Fehler beim Abrufen der Dateien" });
  }
});

// =============================================
//   Eigener Download-Proxy – versteckt Cloudinary
// =============================================
app.get("/pdf/raw/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Du kannst hier noch zusätzliche Logik einbauen:
    // - Authentifizierung prüfen
    // - Download-Limit pro User / IP
    // - Ablaufdatum simulieren
    // - Logging

    // Wir nehmen an, dass alle Dateien im Ordner "signed_pdfs" liegen
    // Falls du beide Ordner unterstützen willst → Query-Parameter oder anderer Pfad
    const public_id = `signed_pdfs/${id}`;

    // Cloudinary URL zur Laufzeit generieren
    const url = cloudinary.url(public_id, {
      resource_type: "raw",
      type: "upload",           // meistens upload
      secure: true,
      // sign_url: true,        // nur wenn du Signed URLs brauchst (meist nicht nötig bei raw + eigener App)
      // expires_at: Math.floor(Date.now() / 1000) + 3600, // z. B. 1 Stunde gültig
    });

    // 302 Redirect → sauberster Weg (Client sieht nur deine Domain)
    res.redirect(302, url);

    // Alternative: Streamen statt Redirect (wenn du mehr Kontrolle willst)
    // const response = await fetch(url);
    // res.setHeader("Content-Type", "application/pdf");
    // res.setHeader("Content-Disposition", `attachment; filename="${id}.pdf"`);
    // response.body.pipe(res);

  } catch (err) {
    console.error("Download-Fehler:", err);
    res.status(404).json({ success: false, message: "Datei nicht gefunden oder Fehler" });
  }
});

// Fallback root
app.get("/", (req, res) => {
  res.send("Signer server is running.");
});

// Start
app.listen(PORT, () => console.log(`Server läuft auf http://localhost:${PORT}`));

