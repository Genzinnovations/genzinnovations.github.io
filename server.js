const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = parseInt(process.env.PORT || '3470', 10);

// Root landing page and static assets
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(__dirname));

// Track active mounted prototypes
const mountedApps = [];

// Sub-app routes within the repository
const subapps = [
  'reviewjet',
  'fleetbeacon',
  'hostops',
  'turfdoctor',
  'compliancegrid',
  'purescan',
  'scenenavigator',
  'neuroflow',
  'routinepulse',
  'expresspulse',
  'vaguscalm',
  'chillsentry',
  'datepickerpro',
  'barreldrop',
  'careclear',
  'pharmfinance',
  'campuscompass',
  'farteater',
  'aria',
  'apexmesh',
  'rvoyage',
  'trailpulse'
];

subapps.forEach(name => {
  const dirPath = path.join(__dirname, name);
  if (fs.existsSync(dirPath)) {
    app.use('/' + name, express.static(dirPath));
    mountedApps.push({ name, route: '/' + name, type: 'internal', path: dirPath });
  }
});

// External Vault app mounts with existence checks
const externalApps = [
  { name: 'cartpulse', route: '/cartpulse', dir: '/Users/jaime/AI AGENT VAULT/apps/cartpulse/public' },
  { name: 'invoicejet', route: '/invoicejet', dir: '/Users/jaime/AI AGENT VAULT/apps/invoicejet/public' }
];

externalApps.forEach(ext => {
  if (fs.existsSync(ext.dir)) {
    app.use(ext.route, express.static(ext.dir));
    mountedApps.push({ name: ext.name, route: ext.route, type: 'external_vault', path: ext.dir });
  }
});

// Corporate Health API
app.get('/api/health', (req, res) => {
  res.json({
    status: "ok",
    firm: "GenZ Innovations LLC",
    port: PORT,
    timestamp: new Date().toISOString()
  });
});

// Sub-App Observability API
app.get('/api/subapps', (req, res) => {
  res.json({
    status: "ok",
    totalMounted: mountedApps.length,
    apps: mountedApps
  });
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`⚡ GenZ Innovations LLC Website & Multi-App Showcase running on http://0.0.0.0:${PORT}`);
    console.log(`  - Active prototypes mounted: ${mountedApps.length}`);
  });
}

module.exports = app;
