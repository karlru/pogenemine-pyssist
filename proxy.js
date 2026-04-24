// Local dev only — production uses Cloudflare Pages Functions in functions/api/[[path]].js
// Usage: node proxy.js  →  http://localhost:3000

const http  = require("http");
const https = require("https");
const fs    = require("fs");
const path  = require("path");

const PORT          = 3000;
const SPORTREC_BASE = "https://sportrec.eu/gps/";
const PUBLIC_DIR    = path.join(__dirname, "public");

const MIME = {
  ".html":          "text/html",
  ".js":            "application/javascript",
  ".css":           "text/css",
  ".png":           "image/png",
  ".webmanifest":   "application/manifest+json",
  ".gpx":           "application/gpx+xml",
};

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET");

  // Proxy /api/* → https://sportrec.eu/gps/*
  if (req.url.startsWith("/api/")) {
    const upstreamPath = req.url.slice("/api/".length);
    https
      .get(SPORTREC_BASE + upstreamPath, (upstream) => {
        res.writeHead(upstream.statusCode, {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        });
        upstream.pipe(res);
      })
      .on("error", (e) => {
        res.writeHead(502);
        res.end(JSON.stringify({ error: e.message }));
      });
    return;
  }

  // Serve replay.html from root (dev-only, not in public/)
  if (req.url === "/replay.html") {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(path.join(__dirname, "replay.html")));
    return;
  }

  // Serve everything else from public/
  const urlPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const filePath = path.join(PUBLIC_DIR, urlPath);

  // Prevent path traversal outside public/
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); res.end("Forbidden"); return;
  }

  try {
    const data = fs.readFileSync(filePath);
    const ext  = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("Not found");
  }
});

server.listen(PORT, () => {
  console.log(`Proxy running at http://localhost:${PORT}`);
  console.log(`Open http://localhost:${PORT}/index.html in your browser`);
});
