function deduplicateHoldings(holdings) {
  const mfcHoldings = []; // MF Central mutual fund holdings
  const aaMFHoldings = []; // AA mutual fund holdings
  const otherHoldings = []; // Equities, etc. — no dedup needed

  // Separate holdings by source and type
  for (const h of holdings) {
    if (h.assetClass === 'MUTUAL_FUND' && h.source === 'MF_CENTRAL') {
      mfcHoldings.push(h);
    } else if (h.assetClass === 'MUTUAL_FUND' && h.source === 'ACCOUNT_AGGREGATOR') {
      aaMFHoldings.push(h);
    } else {
      otherHoldings.push(h);
    }
  }

  // Build ISIN lookup from AA MF holdings
  const aaISINMap = new Map();
  for (const h of aaMFHoldings) {
    aaISINMap.set(h.isin, h);
  }

  // Deduplicate — MF Central is primary ,
  // AA duplicates are removed, but enrichment flows from AA to MFC
  const deduplicated = [];
  const duplicatesFound = [];
  const mergedRecords = [];

  for (const mfcHolding of mfcHoldings) {
    const aaMatch = aaISINMap.get(mfcHolding.isin);

    if (aaMatch) {
      const merged = {
        ...mfcHolding,
        source: 'MERGED',
        mergedFrom: ['MF_CENTRAL', 'ACCOUNT_AGGREGATOR'],
        aaNav: aaMatch.nav,
        aaUnits: aaMatch.units,
        aaCurrentValue: aaMatch.currentValue,
        isDeduplicated: true,
      };

      deduplicated.push(merged);
      mergedRecords.push({
        isin: mfcHolding.isin,
        schemeName: mfcHolding.name,
        mfcUnits: mfcHolding.units,
        mfcValue: mfcHolding.currentValue,
        aaUnits: aaMatch.units,
        aaValue: aaMatch.currentValue,
        keptSource: 'MF_CENTRAL',
        reason: 'MF Central has complete holding data (full units, costValue, marketValue)',
      });

      // Remove from AA map so it doesn't get added again
      aaISINMap.delete(mfcHolding.isin);
    } else {
      // No overlap — MF Central only
      deduplicated.push({ ...mfcHolding, isDeduplicated: false });
    }
  }

  //Add remaining AA MF holdings (ones that DON'T overlap with MFC)
  for (const [isin, aaHolding] of aaISINMap) {
    deduplicated.push({ ...aaHolding, isDeduplicated: false });
  }

  // Add non-MF holdings 
  for (const h of otherHoldings) {
    deduplicated.push({ ...h, isDeduplicated: false });
  }

  const report = {
    totalBefore: holdings.length,
    totalAfter: deduplicated.length,
    duplicatesRemoved: holdings.length - deduplicated.length,
    mfCentralHoldings: mfcHoldings.length,
    aaMFHoldings: aaMFHoldings.length,
    otherHoldings: otherHoldings.length,
    overlappingISINs: mergedRecords.length,
    mergedRecords,
  };

  return { deduplicated, report };
}

/**
 * Deduplicate transactions for a single user.
 * 1. For MF transactions: match on (ISIN + units + dateOnly)
 * 2. When overlap found: keep AA version (live timestamps), discard MFC/embedded
 * 3. Deposits and equity transactions pass through
 */
function deduplicateTransactions(transactions) {
  // Separate by asset class and source
  const mfTransactions = transactions.filter((t) => t.assetClass === 'MUTUAL_FUND');
  const nonMFTransactions = transactions.filter((t) => t.assetClass !== 'MUTUAL_FUND');

  const aaCDSL = mfTransactions.filter((t) => t.source === 'ACCOUNT_AGGREGATOR');
  const aaEmbed = mfTransactions.filter((t) => t.source === 'AA_MF_CENTRAL_EMBED');
  const mfc = mfTransactions.filter((t) => t.source === 'MF_CENTRAL');

  // Build dedup key set from AA sources
  // Key: "ISIN|units|dateOnly"
  const seenKeys = new Map(); 
  const duplicatesFound = [];

  // Add AA CDSL records first 
  for (const txn of aaCDSL) {
    const key = buildTxnDedupKey(txn);
    if (key) seenKeys.set(key, txn);
  }

  // Add AA embedded records (
  const dedupedAAEmbed = [];
  for (const txn of aaEmbed) {
    const key = buildTxnDedupKey(txn);
    if (key && seenKeys.has(key)) {
      duplicatesFound.push({
        key,
        kept: seenKeys.get(key).source,
        removed: txn.source,
        isin: txn.isin,
        units: txn.units,
        date: txn.dateOnly,
        schemeName: txn.schemeName,
      });
    } else {
      if (key) seenKeys.set(key, txn);
      dedupedAAEmbed.push(txn);
    }
  }

  // Add MF Central records (skip if key already seen from AA)
  const dedupedMFC = [];
  for (const txn of mfc) {
    const key = buildTxnDedupKey(txn);
    if (key && seenKeys.has(key)) {
      duplicatesFound.push({
        key,
        kept: seenKeys.get(key).source,
        removed: txn.source,
        isin: txn.isin,
        units: txn.units,
        date: txn.dateOnly,
        schemeName: txn.schemeName,
        removedAmount: txn.amount,
      });
    } else {
      if (key) seenKeys.set(key, txn);
      dedupedMFC.push(txn);
    }
  }

  // Combine all deduplicated transactions
  const deduplicated = [
    ...nonMFTransactions,
    ...aaCDSL,
    ...dedupedAAEmbed,
    ...dedupedMFC,
  ];

  // Sort by date descending
  deduplicated.sort((a, b) => new Date(b.date) - new Date(a.date));

  const report = {
    totalBefore: transactions.length,
    totalAfter: deduplicated.length,
    duplicatesRemoved: transactions.length - deduplicated.length,
    bySource: {
      aaCDSL: aaCDSL.length,
      aaEmbed: aaEmbed.length,
      aaEmbedAfterDedup: dedupedAAEmbed.length,
      mfCentral: mfc.length,
      mfCentralAfterDedup: dedupedMFC.length,
      nonMF: nonMFTransactions.length,
    },
    duplicatesFound,
  };

  return { deduplicated, report };
}

/**
 * Build a dedup key for a MF transaction.
 * Key format: "ISIN|units|dateOnly"
 */
function buildTxnDedupKey(txn) {
  if (!txn.isin || !txn.units || !txn.dateOnly) return null;
  const roundedUnits = Math.round(txn.units * 1000) / 1000;
  return `${txn.isin}|${roundedUnits}|${txn.dateOnly}`;
}


function deduplicateAllUsers(users) {
  const dedupedUsers = [];
  const perUserReports = [];

  let globalStats = {
    totalHoldingsBefore: 0,
    totalHoldingsAfter: 0,
    totalTxnsBefore: 0,
    totalTxnsAfter: 0,
    totalHoldingDupsRemoved: 0,
    totalTxnDupsRemoved: 0,
  };

  for (const user of users) {
    // Deduplicate holdings
    const holdingsResult = deduplicateHoldings(user.holdings);

    // Deduplicate transactions
    const txnsResult = deduplicateTransactions(user.transactions);

    // Create deduplicated user
    dedupedUsers.push({
      ...user,
      holdings: holdingsResult.deduplicated,
      transactions: txnsResult.deduplicated,
    });

    // Accumulate stats
    globalStats.totalHoldingsBefore += holdingsResult.report.totalBefore;
    globalStats.totalHoldingsAfter += holdingsResult.report.totalAfter;
    globalStats.totalTxnsBefore += txnsResult.report.totalBefore;
    globalStats.totalTxnsAfter += txnsResult.report.totalAfter;
    globalStats.totalHoldingDupsRemoved += holdingsResult.report.duplicatesRemoved;
    globalStats.totalTxnDupsRemoved += txnsResult.report.duplicatesRemoved;

    perUserReports.push({
      userId: user.userId,
      holdings: holdingsResult.report,
      transactions: txnsResult.report,
    });
  }

  const globalReport = {
    summary: {
      ...globalStats,
      totalDuplicatesRemoved:
        globalStats.totalHoldingDupsRemoved + globalStats.totalTxnDupsRemoved,
    },
    perUser: perUserReports,
  };

  console.log(
    `[Deduplication] ✅ Complete: ` +
    `${globalStats.totalHoldingDupsRemoved} holding dups + ` +
    `${globalStats.totalTxnDupsRemoved} txn dups removed across ${users.length} users`
  );

  return { users: dedupedUsers, globalReport };
}

module.exports = {
  deduplicateHoldings,
  deduplicateTransactions,
  deduplicateAllUsers,
  buildTxnDedupKey,
};
