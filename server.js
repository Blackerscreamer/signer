const express = require("express");
const crypto = require("crypto");
const bodyParser = require("body-parser");
const cors = require("cors");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const stream = require("stream");


const app = express();
const upload = multer({ storage: multer.memoryStorage() });
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static('public'));

const PORT = 3000;
const BASE_URL = `https://signer-j6o7.onrender.com`;

const store = {
  tokens: new Map(),
  sseClients: new Map()
};

function generateToken() {
  return crypto.randomBytes(16).toString('hex');
}

// Link generieren und zurückgeben (keine Mail)
app.post('/api/request-signature', (req, res) => {
  const { name, firstname, email} = req.body;
  const token = generateToken();
  store.tokens.set(token, { formData: { name, firstname, email }, signatureBase64: null, signed: false });
  const link = `${BASE_URL}/auth/form/signature/${token}`;
  res.json({ ok: true, token, link });
});

// SSE für Signatur-Wartefunktion
app.get('/api/subscribe/:token', (req, res) => {
  const token = req.params.token;
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });
  res.flushHeaders();

  const clients = store.sseClients.get(token) || [];
  clients.push(res);
  store.sseClients.set(token, clients);

  const t = store.tokens.get(token);
  if (t && t.signed) {
    res.write(`event: signed\ndata: ${JSON.stringify({ signed: true })}\n\n`);
  }

  req.on('close', () => {
    const list = store.sseClients.get(token) || [];
    const idx = list.indexOf(res);
    if (idx !== -1) list.splice(idx, 1);
    store.sseClients.set(token, list);
  });
});

// Signatur empfangen
const path = require('path');

// Route für Signatur-Seite
app.get('/auth/form/signature/:token', (req, res) => {
  const token = req.params.token;

  // Optional: prüfen, ob Token existiert
  if (!store.tokens.has(token)) {
    return res.status(404).send('Token nicht gefunden');
  }

  // Liefere die Signatur-Seite aus dem public-Ordner
  res.sendFile(path.join(__dirname, 'sign.html'));
});


// Signatur abrufen
app.get('/api/signature/:token', (req, res) => {
  const token = req.params.token;
  const entry = store.tokens.get(token);
  if (!entry || !entry.signatureBase64) return res.status(404).send('Not found');
  const matches = entry.signatureBase64.match(/^data:(image\/png|image\/jpeg);base64,(.+)$/);
  if (!matches) return res.status(400).send('Bad data');
  res.setHeader('Content-Type', matches[1]);
  res.send(Buffer.from(matches[2], 'base64'));
});

// Signatur empfangen (POST)
app.post('/api/sign/:token', (req, res) => {
  const token = req.params.token;
  const entry = store.tokens.get(token);
  if (!entry) return res.status(404).json({ error: 'Token not found' });

  const { imageBase64 } = req.body;
  if (!imageBase64) return res.status(400).json({ error: 'imageBase64 required' });

  entry.signatureBase64 = imageBase64;
  entry.signed = true;
  store.tokens.set(token, entry);

  // SSE an alle Clients senden
  const clients = store.sseClients.get(token) || [];
  clients.forEach(r => {
    try { r.write(`event: signed\ndata: ${JSON.stringify({ signed: true })}\n\n`); } catch(e){}
  });

  res.json({ ok: true });
});

cloudinary.config({
  cloud_name: "dr3jl8twj",
  api_key: "951714535196224",
  api_secret: "D5ixTGxIvpW3GmVdSfu9PH-eJRM",
});
const folderName = "signed_pdfs"; // 🔹 der Ordner, in dem die PDFs liegen

// Endpoint zum Empfangen der PDF und Upload zu Cloudinary
app.post("/pdf/sign/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Keine Datei erhalten" });

    const bufferStream = new stream.PassThrough();
    bufferStream.end(req.file.buffer);

    const uploadStream = cloudinary.v2.uploader.upload_stream(
      { resource_type: "auto", folder: "signed_pdfs" },
      (error, result) => {
        if (error) {
          console.error("Cloudinary-Error:", error);
          return res.status(500).json({ error: "Upload zu Cloudinary fehlgeschlagen" });
        }
        // Gib die sichere URL zurück
        res.json({ url: result.secure_url, public_id: result.public_id });
      }
    );

    // Datei streamen
    bufferStream.pipe(uploadStream);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Serverfehler" });
  }
});


app.get("/api/files", async (req, res) => {
  try {
    const result = await cloudinary.search
      .expression(`folder:${folderName}/*`)
      .sort_by("public_id", "asc")
      .max_results(100)
      .execute({ resource_type: "raw" });

    const files = result.resources.map(file => ({
      public_id: file.public_id,
      format: file.format,
      // 🔹 temporäre URL (gültig 1 Stunde)
      url: cloudinary.utils.private_download_url(file.public_id, file.format, { attachment: true, expire_at: Math.floor(Date.now()/1000) + 3600 }),
      filename: file.filename
    }));

    res.json({ success: true, files });
  } catch (err) {
    console.error("Cloudinary Fehler:", err);
    res.status(500).json({ success: false, message: "Fehler beim Abrufen der Dateien" });
  }
});



app.listen(PORT, () => console.log(`Server läuft auf http://localhost:${PORT}`));
