const express = require("express");
const fs = require("fs");
const path = require("path");
const app = express();
const PORT = parseInt(process.env.PORT || "3470", 10);

// Root landing page and static assets
app.use(express.static(path.join(__dirname, "public")));
app.use(express.static(__dirname));

// Track active mounted prototypes
const mountedApps = [];

// Ignored system directories
const IGNORE_DIRS = new Set(["node_modules", ".git", "public", "test", "audio", "creative"]);
// DeepSeek Security Guard: Valid directory names only (prevents traversal)
const VALID_DIR_REGEX = /^[a-zA-Z0-9_-]+$/;

// Qwen Dynamic Subapp Auto-Discovery Scanner
try {
  const entries = fs.readdirSync(__dirname, { withFileTypes: true });
  entries.forEach(entry => {
    if (entry.isDirectory() && !IGNORE_DIRS.has(entry.name) && VALID_DIR_REGEX.test(entry.name)) {
      const dirPath = path.join(__dirname, entry.name);
      const indexPath = path.join(dirPath, "index.html");
      if (fs.existsSync(indexPath)) {
        app.use("/" + entry.name, express.static(dirPath));
        mountedApps.push({ name: entry.name, route: "/" + entry.name, type: "internal", path: dirPath });
      }
    }
  });
} catch (err) {
  console.error("Error during dynamic subapp auto-discovery:", err);
}

// Dynamic External Vault Mounts with Existence Checks
const VAULT_ROOT = process.env.VAULT_ROOT || "/Users/jaime/AI AGENT VAULT";
const externalApps = [
  { name: "cartpulse", route: "/cartpulse", dir: path.join(VAULT_ROOT, "01_PROJECTS/cartpulse/public") },
  { name: "invoicejet", route: "/invoicejet", dir: path.join(VAULT_ROOT, "apps/invoicejet/public") },
  { name: "stylevault_ai", route: "/stylevault-app", dir: path.join(VAULT_ROOT, "01_PROJECTS/stylevault_ai") },
  { name: "farteater_game", route: "/farteater-game", dir: path.join(VAULT_ROOT, "01_PROJECTS/farteater") }
];

externalApps.forEach(ext => {
  if (fs.existsSync(ext.dir)) {
    app.use(ext.route, express.static(ext.dir));
    mountedApps.push({ name: ext.name, route: ext.route, type: "external_vault", path: ext.dir });
  }
});

// Corporate Health API
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    firm: "GenZ Innovations LLC",
    port: PORT,
    node: process.env.NODE_NAME || "Node 1 (Orchestrator)",
    timestamp: new Date().toISOString()
  });
});

// Sub-App Observability API
app.get("/api/subapps", (req, res) => {
  res.json({
    status: "ok",
    totalMounted: mountedApps.length,
    apps: mountedApps
  });
});

// DeepSeek Centralized 404 Handler
app.use((req, res) => {
  res.status(404);
  if (req.accepts("html")) {
    res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>404 — GenZ Innovations LLC</title><style>body{background:#0b0f17;color:#f0f6fc;font-family:system-ui;text-align:center;padding-top:15vh;}h1{color:#6366f1;font-size:48px;margin-bottom:10px;}p{color:#94a3b8;font-size:16px;}a{color:#38bdf8;text-decoration:none;font-weight:600;display:inline-block;margin-top:20px;padding:10px 22px;border:1px solid #38bdf8;border-radius:8px;}</style></head><body><h1>404</h1><p>The requested prototype or system path does not exist in the active cluster registry.</p><a href="/">← Return to GenZ Innovations Central Hub</a></body></html>`);
    return;
  }
  res.json({ error: "Not Found", status: 404, requestedPath: req.originalUrl });
});

// DeepSeek Centralized 500 Error Handler
app.use((err, req, res, next) => {
  console.error("Server Error:", err);
  res.status(500).json({ error: "Internal Server Error", status: 500 });
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`⚡ GenZ Innovations LLC Website & Multi-App Showcase running on http://0.0.0.0:${PORT}`);
    console.log(`  - Active prototypes dynamically mounted: ${mountedApps.length}`);
  });
}

module.exports = app;