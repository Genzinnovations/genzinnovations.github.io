const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3470;

// Root landing page and static assets
app.use(express.static(path.join(__dirname, 'public')));

// Sub-app routes
const subapps = [
  'reviewjet',
  'fleetbeacon',
  'hostops',
  'turfdoctor',
  'compliancegrid',
  'purescan',
  'scenenavigator',
  'chillsentry',
  'datepickerpro',
  'barreldrop',
  'careclear',
  'pharmfinance',
  'campuscompass',
  'farteater'
];

subapps.forEach(name => {
  const dirPath = path.join(__dirname, name);
  app.use('/' + name, express.static(dirPath));
});

// Also mount cartpulse and invoicejet from apps directory
app.use('/cartpulse', express.static('/Users/jaime/AI AGENT VAULT/apps/cartpulse/public'));
app.use('/invoicejet', express.static('/Users/jaime/AI AGENT VAULT/apps/invoicejet/public'));

app.listen(PORT, '0.0.0.0', () => {
  console.log('⚡ GenZ Innovations LLC Website & Sub-Apps running on http://0.0.0.0:' + PORT);
});
