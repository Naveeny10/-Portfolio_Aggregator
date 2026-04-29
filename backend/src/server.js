

const express = require('express');
const cors = require('cors');
const { loadAllData } = require('./services/dataIngestion');
const { normalizeAllData } = require('./services/normalization');
const { deduplicateAllUsers } = require('./services/deduplication');
const { calculateAllPortfolios } = require('./services/netWorth');
const { createDataRoutes } = require('./routes/data');

const app = express();
const PORT = process.env.PORT || 5000;

//  Middleware
app.use(cors());
app.use(express.json());

let dataStore;

try {
  // Ingest + Normalize 
  console.log('Starting data ingestion...');
  const rawData = loadAllData();

  console.log('Starting normalization...');
  const normalizedData = normalizeAllData(rawData);

  console.log(`Ingestion complete: ${normalizedData.orders.length} orders, ${normalizedData.users.length} users`);
  console.log('');

  //  Deduplicate
  console.log('Starting deduplication...');
  const { users: dedupedUsers, globalReport: dedupReport } = deduplicateAllUsers(normalizedData.users);


  //  Calculate Net Worth 
  console.log('Calculating net worth...');
  const portfolios = calculateAllPortfolios(dedupedUsers);

  console.log(`Net worth calculated for ${portfolios.portfolios.length} users`);
  console.log('');

  // Build data store 
  dataStore = {
    orders: normalizedData.orders,
    users: dedupedUsers,
    dedupReport,
    portfolios,
  };

} catch (err) {
  console.error('Failed to process data:', err.message);
  console.error(err.stack);
  process.exit(1);
}

// ROUTES

app.use('/api', createDataRoutes(dataStore));

app.get('/', (req, res) => {
  res.json({
    name: 'Financial Portfolio Aggregator API',
    version: '2.0.0',
    phase: 'Deduplication & Net Worth',
    endpoints: {
      meta: ['GET /api/health', 'GET /api/stats'],
      users: ['GET /api/users', 'GET /api/users/:userId'],
      portfolio: ['GET /api/portfolio/summary', 'GET /api/portfolio/:userId'],
      data: [
        'GET /api/users/:userId/transactions?source=&assetClass=&type=&page=&limit=',
        'GET /api/users/:userId/holdings?assetClass=&source=',
      ],
      orders: ['GET /api/orders?status='],
      dedup: ['GET /api/dedup-report', 'GET /api/dedup-report/:userId'],
    },
  });
});

// START SERVER

app.listen(PORT, () => {
  console.log(`API running at http://localhost:${PORT}`);
  console.log('');
});
