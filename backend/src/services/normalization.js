/**
 * Normalization Service
 * Transforms raw data from all 3 sources into a unified schema.
 * 
 * The normalized schemas:
 * 
 * NormalizedTransaction {
 *   id, source, userId, date, type (BUY/SELL), assetClass,
 *   isin, schemeName, folio, amount, units, nav, mode, description, status, raw
 * }
 * 
 * NormalizedHolding {
 *   source, userId, assetClass, isin, name, folio,
 *   units, nav, currentValue, costValue, amc, raw
 * }
 * 
 * NormalizedOrder {
 *   id, userId, date, type, isin, schemeName, folio,
 *   amount, status, paymentMode, settlementDate, history, raw
 * }
 */

const { parseMFCentralDate, parseEpochMs, parseISODate, toDateOnly } = require('../utils/dateUtils');

// NORMALIZE ORDERS 

function normalizeOrders(orders) {
  return orders.map((order) => ({
    id: `order_${order.id}`,
    source: 'ORDER',
    userId: null, 
    investorUcc: order.investor?.ucc || '',
    investorName: order.ucc_full_name || '',
    date: parseISODate(order.placed_at),
    dateOnly: toDateOnly(parseISODate(order.placed_at)),
    type: order.type === 'p' ? 'BUY' : 'SELL',
    assetClass: 'MUTUAL_FUND',
    isin: order.order_src_info?.src_isin || '',
    schemeName: order.src_scheme_name || '',
    schemeCode: order.scheme || '',
    folio: order.folio_num || '',
    amount: parseFloat(order.amount) || 0,
    units: null, // units are in allotment_details (often null for pending orders)
    nav: null,
    mode: order.info?.src || 'lumpsum',
    description: `${order.order_action || 'PLACE_NOW'} - ${order.info?.src || 'lumpsum'}`,
    status: order.status || '',
    paymentMode: order.payment_mode || '',
    settlementDate: order.settlement_date || null,
    holdingNature: order.holding_nature || '',
    holders: (order.holder || []).map((h) => ({
      rank: h.holder_rank,
      email: h.email,
      phone: h.mobnum,
    })),
    history: (order.history || []).map((h) => ({
      status: h.event_status,
      message: h.msg,
      timestamp: parseISODate(h.when),
    })),
    raw: order,
  }));
}

// NORMALIZE MF CENTRAL (mf_cental.json)


function normalizeMFCFolios(userData) {
  const userId = userData.user?.userId;
  const dataBlocks = userData.validateQRCode?.data || [];
  const folios = [];

  for (const block of dataBlocks) {
    for (const folio of block.dtStatic || []) {
      folios.push({
        source: 'MF_CENTRAL',
        userId,
        folio: folio.folio,
        amc: folio.amc,
        amcName: folio.amcName,
        pan: folio.pan,
        investorName: (folio.investorFirstName || '').trim(),
        email: folio.email,
        mobile: folio.mobile,
        city: folio.city,
        state: folio.state,
        kycStatus: folio.kycStatus,
        lastTrxnDate: parseMFCentralDate(folio.lastTrxnDate),
      });
    }
  }
  return folios;
}

/**
 * Normalize MF Central transactions into unified schema.
 * Maps trxnSign: "+" → BUY, "-" → SELL
 */
function normalizeMFCTransactions(userData) {
  const userId = userData.user?.userId;
  const dataBlocks = userData.validateQRCode?.data || [];
  const transactions = [];

  for (const block of dataBlocks) {
    for (const txn of block.dtTransaction || []) {
      const parsedDate = parseMFCentralDate(txn.trxnDate);
      transactions.push({
        id: `mfc_${userId}_${txn.isin}_${txn.trxnDate}_${txn.trxnUnits}`,
        source: 'MF_CENTRAL',
        userId,
        date: parsedDate,
        dateOnly: toDateOnly(parsedDate),
        type: txn.trxnSign === '+' ? 'BUY' : 'SELL',
        assetClass: 'MUTUAL_FUND',
        isin: txn.isin || '',
        schemeName: txn.schemeName || '',
        schemeCode: txn.scheme || '',
        folio: txn.folio || '',
        amount: parseFloat(txn.trxnAmount) || 0,
        units: parseFloat(txn.trxnUnits) || 0,
        nav: parseFloat(txn.purchasePrice) || 0,
        mode: mapTrxnTypeFlag(txn.trxnTypeFlag),
        description: txn.trxnDesc || '',
        status: 'COMPLETED',
        stampDuty: parseFloat(txn.stampDuty) || 0,
        amc: txn.amc || '',
        amcName: txn.amcName || '',
        raw: txn,
      });
    }
  }
  return transactions;
}

/**
 * Map trxnTypeFlag codes to readable names
 */
function mapTrxnTypeFlag(flag) {
  const map = {
    SIN: 'SIP',
    PUR: 'Purchase',
    SWI: 'Switch In',
    SWO: 'Switch Out',
    LUM: 'Lumpsum',
    DRP: 'DRIP/Reinvestment',
    RED: 'Redemption',
  };
  return map[flag] || flag || 'Unknown';
}

/**
 * Normalize MF Central current holdings (dtSummary).
 */
function normalizeMFCHoldings(userData) {
  const userId = userData.user?.userId;
  const dataBlocks = userData.validateQRCode?.data || [];
  const holdings = [];

  for (const block of dataBlocks) {
    for (const h of block.dtSummary || []) {
      holdings.push({
        source: 'MF_CENTRAL',
        userId,
        assetClass: 'MUTUAL_FUND',
        isin: h.isin || '',
        name: h.schemeName || '',
        schemeCode: h.scheme || '',
        folio: h.folio || '',
        units: parseFloat(h.closingBalance) || 0,
        nav: parseFloat(h.nav) || 0,
        currentValue: parseFloat(h.marketValue) || 0,
        costValue: parseFloat(h.costValue) || 0,
        amc: h.amc || '',
        amcName: h.amcName || '',
        assetType: h.assetType || '',
        isDemat: h.isDemat === 'Y',
        lastNavDate: parseMFCentralDate(h.lastNavDate),
        raw: h,
      });
    }
  }
  return holdings;
}


// NORMALIZE ACCOUNT AGGREGATOR (finarkein_aa_transactions.json)

/**
 * Normalize AA deposit (bank) transactions.
 * Maps: DEBIT → BUY (outflow), CREDIT → SELL (inflow)
 */
function normalizeAADepositTransactions(userData) {
  const userId = userData.user?.userId;
  const transactions = [];

  for (const account of userData.accounts || []) {
    const accountType = account.summary?.account_type || account.profile?.[0]?.account_type;
    if (accountType !== 'deposit') continue;

    for (const txn of account.transactions || []) {
      const parsedDate = parseEpochMs(txn.transactionTimestamp);
      transactions.push({
        id: `aa_dep_${userId}_${txn.txnId}`,
        source: 'ACCOUNT_AGGREGATOR',
        userId,
        date: parsedDate,
        dateOnly: toDateOnly(parsedDate),
        type: txn.type === 'DEBIT' ? 'BUY' : 'SELL',
        assetClass: 'DEPOSIT',
        isin: null,
        schemeName: null,
        schemeCode: null,
        folio: null,
        amount: parseFloat(txn.amount) || 0,
        units: null,
        nav: null,
        mode: txn.mode || '',
        description: txn.narration || '',
        status: 'COMPLETED',
        currentBalance: parseFloat(txn.currentBalance) || 0,
        maskedAccNumber: txn.maskedAccNumber || '',
        raw: txn,
      });
    }
  }
  return transactions;
}

/**
 * Normalize AA deposit summary.
 */
function normalizeAADepositSummary(userData) {
  const userId = userData.user?.userId;
  const summaries = [];

  for (const account of userData.accounts || []) {
    const summary = account.summary;
    // Deposit summary is a single object 
    if (!summary || summary.account_type !== 'deposit') continue;

    summaries.push({
      source: 'ACCOUNT_AGGREGATOR',
      userId,
      assetClass: 'DEPOSIT',
      accountType: summary.type || 'SAVINGS',
      bankName: summary.fipName || '',
      branch: summary.branch || '',
      ifsc: summary.ifscCode || '',
      currentBalance: parseFloat(summary.currentBalance) || 0,
      maskedAccNumber: summary.maskedAccNumber || '',
      status: summary.status || '',
      openingDate: summary.openingDate || '',
      currency: summary.currency || 'INR',
    });
  }
  return summaries;
}

/**
 * Normalize AA equity transactions.
 * The type field is already "BUY" or "SELL" .
 */
function normalizeAAEquityTransactions(userData) {
  const userId = userData.user?.userId;
  const transactions = [];

  for (const account of userData.accounts || []) {
    // Equity accounts have summary as an array
    const summaryArr = Array.isArray(account.summary) ? account.summary : [];
    const isEquity = summaryArr.some((s) => s.account_type === 'equities') ||
                     account.profile?.[0]?.account_type === 'equities';
    if (!isEquity) continue;

    for (const txn of account.transactions || []) {
      if (txn.account_type !== 'equities') continue;
      const parsedDate = parseEpochMs(txn.transactionDateTime);
      transactions.push({
        id: `aa_eq_${userId}_${txn.txnId}`,
        source: 'ACCOUNT_AGGREGATOR',
        userId,
        date: parsedDate,
        dateOnly: toDateOnly(parsedDate),
        type: txn.type || 'BUY', // Already BUY/SELL
        assetClass: 'EQUITY',
        isin: txn.isin || '',
        schemeName: txn.isinDescription || '',
        schemeCode: null,
        folio: null,
        amount: (parseFloat(txn.units) || 0) * (parseFloat(txn.rate) || 0),
        units: parseFloat(txn.units) || 0,
        nav: parseFloat(txn.rate) || 0,
        mode: 'DEMAT',
        description: txn.narration || '',
        status: 'COMPLETED',
        raw: txn,
      });
    }
  }
  return transactions;
}

/**
 * Normalize AA equity holdings .
 */
function normalizeAAEquityHoldings(userData) {
  const userId = userData.user?.userId;
  const holdings = [];

  for (const account of userData.accounts || []) {
    const summaryArr = Array.isArray(account.summary) ? account.summary : [];

    for (const h of summaryArr) {
      if (h.account_type !== 'equities') continue;

      holdings.push({
        source: 'ACCOUNT_AGGREGATOR',
        userId,
        assetClass: 'EQUITY',
        isin: h.isin || '',
        name: h.issuerName || h.isinDescription || '',
        shortName: h.isinDescription || '',
        folio: null,
        units: parseFloat(h.units) || 0,
        nav: parseFloat(h.lastTradedPrice) || 0,
        currentValue: parseFloat(h.currentValue) || 0,
        costValue: null, // Not available in AA equity data
        amc: null,
        raw: h,
      });
    }
  }
  return holdings;
}


function normalizeAAMFTransactions(userData) {
  const userId = userData.user?.userId;
  const transactions = [];

  for (const account of userData.accounts || []) {
    const summaryArr = Array.isArray(account.summary) ? account.summary : [];
    const isMF = summaryArr.some((s) => s.account_type === 'mutualfunds') ||
                 account.profile?.[0]?.account_type === 'mutualfunds';
    if (!isMF) continue;

    for (const txn of account.transactions || []) {
      // Detect if this is a CDSL-style record or embedded MF Central record
      if (txn.trxnSign !== undefined) {
        // This is an embedded MF Central-style record inside the AA file
        const parsedDate = parseMFCentralDate(txn.trxnDate);
        transactions.push({
          id: `aa_mf_mfc_${userId}_${txn.isin}_${txn.trxnDate}_${txn.trxnUnits}`,
          source: 'AA_MF_CENTRAL_EMBED',
          userId,
          date: parsedDate,
          dateOnly: toDateOnly(parsedDate),
          type: txn.trxnSign === '+' ? 'BUY' : 'SELL',
          assetClass: 'MUTUAL_FUND',
          isin: txn.isin || '',
          schemeName: txn.schemeName || '',
          schemeCode: txn.scheme || '',
          folio: txn.folio || '',
          amount: parseFloat(txn.trxnAmount) || 0,
          units: parseFloat(txn.trxnUnits) || 0,
          nav: parseFloat(txn.purchasePrice) || 0,
          mode: mapTrxnTypeFlag(txn.trxnTypeFlag),
          description: txn.trxnDesc || '',
          status: 'COMPLETED',
          raw: txn,
        });
      } else {
        // This is a CDSL demat MF record
        const parsedDate = parseEpochMs(txn.transactionDate);
        const units = parseFloat(txn.units) || 0;
        const nav = parseFloat(txn.nav) || 0;
        transactions.push({
          id: `aa_mf_${userId}_${txn.txnId}`,
          source: 'ACCOUNT_AGGREGATOR',
          userId,
          date: parsedDate,
          dateOnly: toDateOnly(parsedDate),
          type: txn.type || 'BUY',
          assetClass: 'MUTUAL_FUND',
          isin: txn.isin || '',
          schemeName: txn.isinDescription || '',
          schemeCode: txn.schemeCode || '',
          folio: null, // CDSL records don't always have folio
          amount: units * nav,
          units,
          nav,
          mode: txn.mode || 'DEMAT',
          description: txn.narration || '',
          status: 'COMPLETED',
          raw: txn,
        });
      }
    }
  }
  return transactions;
}

/**
 * Normalize AA mutual fund holdings .
 */
function normalizeAAMFHoldings(userData) {
  const userId = userData.user?.userId;
  const holdings = [];

  for (const account of userData.accounts || []) {
    const summaryArr = Array.isArray(account.summary) ? account.summary : [];

    for (const h of summaryArr) {
      if (h.account_type !== 'mutualfunds') continue;

      holdings.push({
        source: 'ACCOUNT_AGGREGATOR',
        userId,
        assetClass: 'MUTUAL_FUND',
        isin: h.isin || '',
        name: h.isinDescription || '',
        folio: h.folioNo || '',
        units: parseFloat(h.closingUnits) || 0,
        nav: parseFloat(h.nav) || 0,
        currentValue: parseFloat(h.currentValue) || 0,
        costValue: parseFloat(h.costValue) || 0,
        amc: h.amc || '',
        registrar: h.registrar || '',
        navDate: parseEpochMs(h.navDate),
        raw: h,
      });
    }
  }
  return holdings;
}

// MASTER NORMALIZATION: Process all data for all users

/**
 * Takes raw data from all 3 sources and returns fully normalized data
 * organized by user and by type.
 */
function normalizeAllData(rawData) {
  const { orders, mfCentral, accountAggregator } = rawData;

  //  Normalize orders 
  const normalizedOrders = normalizeOrders(orders);
  console.log(`[Normalization] Normalized ${normalizedOrders.length} orders`);

  // Process each user from MF Central + AA 
  const usersMap = new Map(); 

  // Process MF Central users
  for (const userData of mfCentral.users || []) {
    const userId = userData.user?.userId;
    if (!userId) continue;

    if (!usersMap.has(userId)) {
      usersMap.set(userId, {
        userId,
        email: userData.user?.email || '',
        folios: [],
        transactions: [],
        holdings: [],
        depositSummary: [],
      });
    }
    const userEntry = usersMap.get(userId);

    userEntry.folios.push(...normalizeMFCFolios(userData));
    userEntry.transactions.push(...normalizeMFCTransactions(userData));
    userEntry.holdings.push(...normalizeMFCHoldings(userData));
  }

  // Process AA users
  for (const userData of accountAggregator.users || []) {
    const userId = userData.user?.userId;
    if (!userId) continue;

    if (!usersMap.has(userId)) {
      usersMap.set(userId, {
        userId,
        email: userData.user?.email || '',
        folios: [],
        transactions: [],
        holdings: [],
        depositSummary: [],
      });
    }
    const userEntry = usersMap.get(userId);

    // Deposit
    userEntry.transactions.push(...normalizeAADepositTransactions(userData));
    userEntry.depositSummary.push(...normalizeAADepositSummary(userData));

    // Equities
    userEntry.transactions.push(...normalizeAAEquityTransactions(userData));
    userEntry.holdings.push(...normalizeAAEquityHoldings(userData));

    // Mutual Funds
    userEntry.transactions.push(...normalizeAAMFTransactions(userData));
    userEntry.holdings.push(...normalizeAAMFHoldings(userData));
  }

  // Convert map to array
  const users = Array.from(usersMap.values());

  // Log stats
  for (const user of users) {
    console.log(
      `[Normalization] User ${user.userId}: ` +
      `${user.transactions.length} txns, ` +
      `${user.holdings.length} holdings, ` +
      `${user.folios.length} folios, ` +
      `${user.depositSummary.length} deposit accounts`
    );
  }

  return {
    orders: normalizedOrders,
    users,
  };
}

module.exports = {
  normalizeAllData,
  normalizeOrders,
  normalizeMFCFolios,
  normalizeMFCTransactions,
  normalizeMFCHoldings,
  normalizeAADepositTransactions,
  normalizeAADepositSummary,
  normalizeAAEquityTransactions,
  normalizeAAEquityHoldings,
  normalizeAAMFTransactions,
  normalizeAAMFHoldings,
};
