const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../../data');

/**
 * Read and parse a JSON file from the data directory.
 */
function loadJSON(filename) {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Data file not found: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

/**
 * Load order.json
 */
function loadOrders() {
  return loadJSON('order.json');
}

/**
 * Load mf_cental.json
 * Structure: { users: [ { user, validateQRCode: { data: [{ dtStatic, dtTransaction, dtSummary }] } } ] }
 */
function loadMFCentral() {
  return loadJSON('mf_cental.json');
}

/**
 * Load finarkein_aa_transactions.json
 * Structure: { users: [ { user, accounts: [ { profile, summary, transactions } ] } ] }
 */
function loadAccountAggregator() {
  return loadJSON('finarkein_aa_transactions.json');
}

/**
 * Load all data sources at once.
 */
function loadAllData() {
  console.log(`[Ingestion] Loading data from: ${DATA_DIR}`);

  const orders = loadOrders();
  console.log(`[Ingestion] Loaded ${orders.length} orders from order.json`);

  const mfCentral = loadMFCentral();
  console.log(`[Ingestion] Loaded ${mfCentral.users.length} users from mf_cental.json`);

  const accountAggregator = loadAccountAggregator();
  console.log(`[Ingestion] Loaded ${accountAggregator.users.length} users from finarkein_aa_transactions.json`);

  return { orders, mfCentral, accountAggregator };
}

module.exports = {
  loadAllData,
  loadOrders,
  loadMFCentral,
  loadAccountAggregator,
};
