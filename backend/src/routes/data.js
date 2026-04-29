const express = require('express');
const router = express.Router();


function createDataRoutes(dataStore) {


  router.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      phase: 'Phase 2 — Deduplication & Net Worth',
      data: {
        usersLoaded: dataStore.users.length,
        ordersLoaded: dataStore.orders.length,
        deduplicationApplied: true,
      },
    });
  });

 
  router.get('/users', (req, res) => {
    const users = dataStore.users.map((u) => {
      const portfolio = dataStore.portfolios.portfolios.find(
        (p) => p.userId === u.userId
      );
      return {
        userId: u.userId,
        email: u.email,
        netWorth: portfolio?.netWorth || 0,
        stats: {
          transactions: u.transactions.length,
          holdings: u.holdings.length,
          folios: u.folios.length,
        },
      };
    });
    res.json({ users });
  });

  router.get('/users/:userId', (req, res) => {
    const user = dataStore.users.find((u) => u.userId === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Return user data without raw field to reduce payload
    const cleanUser = {
      ...user,
      holdings: user.holdings.map(stripRaw),
      transactions: user.transactions.map(stripRaw),
    };
    res.json({ user: cleanUser });
  });


  /**
   * GET /api/portfolio/summary
   */
  router.get('/portfolio/summary', (req, res) => {
    res.json(dataStore.portfolios);
  });

  /**
   * GET /api/portfolio/:userId
   */
  router.get('/portfolio/:userId', (req, res) => {
    const portfolio = dataStore.portfolios.portfolios.find(
      (p) => p.userId === req.params.userId
    );
    if (!portfolio) return res.status(404).json({ error: 'User not found' });
    res.json({ portfolio });
  });

  // TRANSACTIONS 

  router.get('/users/:userId/transactions', (req, res) => {
    const user = dataStore.users.find((u) => u.userId === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    let transactions = user.transactions.map(stripRaw);

    // Filters
    if (req.query.source) {
      const src = req.query.source.toUpperCase();
      transactions = transactions.filter((t) => t.source === src);
    }
    if (req.query.assetClass) {
      const ac = req.query.assetClass.toUpperCase();
      transactions = transactions.filter((t) => t.assetClass === ac);
    }
    if (req.query.type) {
      transactions = transactions.filter(
        (t) => t.type === req.query.type.toUpperCase()
      );
    }

    // Sort by date descending
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const startIdx = (page - 1) * limit;
    const paginated = transactions.slice(startIdx, startIdx + limit);

    res.json({
      userId: user.userId,
      total: transactions.length,
      page,
      limit,
      totalPages: Math.ceil(transactions.length / limit),
      transactions: paginated,
    });
  });

  // HOLDINGS 

  router.get('/users/:userId/holdings', (req, res) => {
    const user = dataStore.users.find((u) => u.userId === req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    let holdings = user.holdings.map(stripRaw);

    if (req.query.assetClass) {
      holdings = holdings.filter(
        (h) => h.assetClass === req.query.assetClass.toUpperCase()
      );
    }
    if (req.query.source) {
      holdings = holdings.filter(
        (h) => h.source === req.query.source.toUpperCase()
      );
    }

    res.json({
      userId: user.userId,
      total: holdings.length,
      holdings,
    });
  });

  // ORDERS

  router.get('/orders', (req, res) => {
    let orders = dataStore.orders.map(stripRaw);

    if (req.query.status) {
      orders = orders.filter((o) => o.status === req.query.status.toLowerCase());
    }

    orders.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ total: orders.length, orders });
  });

  
  // DEDUP REPORT 

  /**
   * GET /api/dedup-report
   */
  router.get('/dedup-report', (req, res) => {
    res.json(dataStore.dedupReport);
  });

  /**
   * GET /api/dedup-report/:userId
   */
  router.get('/dedup-report/:userId', (req, res) => {
    const userReport = dataStore.dedupReport.perUser.find(
      (r) => r.userId === req.params.userId
    );
    if (!userReport) return res.status(404).json({ error: 'User not found' });
    res.json(userReport);
  });

  router.get('/stats', (req, res) => {
    const stats = {
      totalUsers: dataStore.users.length,
      totalOrders: dataStore.orders.length,
      deduplication: dataStore.dedupReport.summary,
      perUser: dataStore.users.map((u) => {
        const txnBySource = {};
        const txnByAsset = {};
        const holdingBySource = {};

        for (const t of u.transactions) {
          txnBySource[t.source] = (txnBySource[t.source] || 0) + 1;
          txnByAsset[t.assetClass] = (txnByAsset[t.assetClass] || 0) + 1;
        }
        for (const h of u.holdings) {
          holdingBySource[h.source] = (holdingBySource[h.source] || 0) + 1;
        }

        return {
          userId: u.userId,
          transactions: { total: u.transactions.length, bySource: txnBySource, byAssetClass: txnByAsset },
          holdings: { total: u.holdings.length, bySource: holdingBySource },
          folios: u.folios.length,
          depositAccounts: u.depositSummary.length,
        };
      }),
    };
    res.json(stats);
  });

  return router;
}


function stripRaw(obj) {
  const { raw, ...rest } = obj;
  return rest;
}

module.exports = { createDataRoutes };
