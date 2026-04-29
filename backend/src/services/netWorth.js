/**
 * Net Worth Calculation Service
 * 
 * Calculates portfolio value from deduplicated holdings.
 * 
 * Formula:
 *   Net Worth = Bank Balance + Equity Value + Mutual Fund Value (deduplicated)
 */

function calculateUserPortfolio(user) {
  // Bank Balance 
  let bankBalance = 0;
  const depositAccounts = [];

  for (const dep of user.depositSummary || []) {
    bankBalance += dep.currentBalance || 0;
    depositAccounts.push({
      bankName: dep.bankName,
      branch: dep.branch,
      accountType: dep.accountType,
      balance: dep.currentBalance,
      maskedAccNumber: dep.maskedAccNumber,
    });
  }

  //Equity Value
  let equityValue = 0;
  const equityHoldings = [];

  for (const h of user.holdings) {
    if (h.assetClass !== 'EQUITY') continue;

    const value = h.currentValue || (h.units * h.nav) || 0;
    equityValue += value;
    equityHoldings.push({
      isin: h.isin,
      name: h.name,
      shortName: h.shortName || h.name,
      units: h.units,
      lastTradedPrice: h.nav,
      currentValue: value,
      source: h.source,
    });
  }

  //Mutual Fund Value 
  let mfValue = 0;
  let mfCostValue = 0;
  const mfHoldings = [];

  for (const h of user.holdings) {
    if (h.assetClass !== 'MUTUAL_FUND') continue;

    // Use marketValue/currentValue if available, otherwise units × nav
    const value = h.currentValue || (h.units * h.nav) || 0;
    const cost = h.costValue || 0;

    mfValue += value;
    mfCostValue += cost;

    mfHoldings.push({
      isin: h.isin,
      name: h.name,
      units: h.units,
      nav: h.nav,
      currentValue: value,
      costValue: cost,
      gainLoss: cost > 0 ? value - cost : null,
      gainLossPercent: cost > 0 ? ((value - cost) / cost) * 100 : null,
      amc: h.amc || '',
      amcName: h.amcName || '',
      source: h.source,
      isDeduplicated: h.isDeduplicated || false,
      mergedFrom: h.mergedFrom || null,
    });
  }

  //Net Worth 
  const netWorth = bankBalance + equityValue + mfValue;

  //Asset Allocation 
  const allocation = {
    deposits: {
      value: round(bankBalance),
      percent: netWorth > 0 ? round((bankBalance / netWorth) * 100) : 0,
    },
    equities: {
      value: round(equityValue),
      percent: netWorth > 0 ? round((equityValue / netWorth) * 100) : 0,
    },
    mutualFunds: {
      value: round(mfValue),
      percent: netWorth > 0 ? round((mfValue / netWorth) * 100) : 0,
    },
  };

  // MF Allocation by AMC 
  const mfByAMC = {};
  for (const mf of mfHoldings) {
    const amcKey = mf.amcName || mf.amc || 'Unknown';
    if (!mfByAMC[amcKey]) {
      mfByAMC[amcKey] = { amc: amcKey, totalValue: 0, schemes: 0 };
    }
    mfByAMC[amcKey].totalValue += mf.currentValue;
    mfByAMC[amcKey].schemes += 1;
  }

  //Transaction Summary 
  let totalInvested = 0;
  let totalRedeemed = 0;
  let txnCount = { BUY: 0, SELL: 0 };

  for (const txn of user.transactions) {
    if (txn.type === 'BUY') {
      totalInvested += txn.amount || 0;
      txnCount.BUY += 1;
    } else if (txn.type === 'SELL') {
      totalRedeemed += txn.amount || 0;
      txnCount.SELL += 1;
    }
  }

  return {
    userId: user.userId,
    email: user.email,
    netWorth: round(netWorth),
    allocation,
    deposits: {
      totalBalance: round(bankBalance),
      accounts: depositAccounts,
    },
    equities: {
      totalValue: round(equityValue),
      holdingsCount: equityHoldings.length,
      holdings: equityHoldings,
    },
    mutualFunds: {
      totalValue: round(mfValue),
      totalCost: round(mfCostValue),
      totalGainLoss: round(mfValue - mfCostValue),
      totalGainLossPercent: mfCostValue > 0
        ? round(((mfValue - mfCostValue) / mfCostValue) * 100)
        : 0,
      holdingsCount: mfHoldings.length,
      holdings: mfHoldings,
      byAMC: Object.values(mfByAMC).map((a) => ({
        ...a,
        totalValue: round(a.totalValue),
      })),
    },
    transactionSummary: {
      totalTransactions: user.transactions.length,
      buyCount: txnCount.BUY,
      sellCount: txnCount.SELL,
      totalInvested: round(totalInvested),
      totalRedeemed: round(totalRedeemed),
    },
  };
}

function calculateAllPortfolios(users) {
  const portfolios = [];
  let aggregateNetWorth = 0;
  let aggregateDeposits = 0;
  let aggregateEquities = 0;
  let aggregateMF = 0;

  for (const user of users) {
    const portfolio = calculateUserPortfolio(user);
    portfolios.push(portfolio);

    aggregateNetWorth += portfolio.netWorth;
    aggregateDeposits += portfolio.deposits.totalBalance;
    aggregateEquities += portfolio.equities.totalValue;
    aggregateMF += portfolio.mutualFunds.totalValue;
  }

  return {
    aggregate: {
      totalUsers: users.length,
      totalNetWorth: round(aggregateNetWorth),
      totalDeposits: round(aggregateDeposits),
      totalEquities: round(aggregateEquities),
      totalMutualFunds: round(aggregateMF),
    },
    portfolios,
  };
}

function round(num) {
  return Math.round(num * 100) / 100;
}

module.exports = {
  calculateUserPortfolio,
  calculateAllPortfolios,
};
