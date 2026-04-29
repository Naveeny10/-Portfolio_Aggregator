import React from 'react';

const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const pct = (n) => (n || 0).toFixed(1) + '%';

export default function PortfolioSummary({ portfolio }) {
  if (!portfolio) return <div className="loading"><div className="spinner" />Loading...</div>;

  const { netWorth, allocation, deposits, equities, mutualFunds, transactionSummary } = portfolio;
  const mfGain = mutualFunds.totalGainLoss;
  const isGain = mfGain >= 0;

  return (
    <div className="animate-in">
      {/* Hero Net Worth */}
      <div className="hero-section">
        <div className="hero-label">Total Net Worth</div>
        <div className="hero-value">{fmt(netWorth)}</div>
        <div className="hero-subtitle">
          Across {deposits.accounts.length} bank account · {equities.holdingsCount} stocks · {mutualFunds.holdingsCount} mutual funds
        </div>
      </div>

      {/* Allocation Bar */}
      <div className="card animate-in-delay-1">
        <div className="card-header">
          <div className="card-title">📊 Asset Allocation</div>
        </div>
        <div className="card-body">
          <div className="alloc-bar-container">
            <div className="alloc-bar">
              <div className="alloc-segment mf" style={{ width: `${allocation.mutualFunds.percent}%` }} />
              <div className="alloc-segment eq" style={{ width: `${allocation.equities.percent}%` }} />
              <div className="alloc-segment dep" style={{ width: `${allocation.deposits.percent}%` }} />
            </div>
            <div className="alloc-legend">
              <div className="alloc-legend-item">
                <div className="alloc-dot mf" />
                <span>Mutual Funds</span>
                <span className="alloc-legend-value">{fmt(allocation.mutualFunds.value)}</span>
                <span className="alloc-legend-pct">({pct(allocation.mutualFunds.percent)})</span>
              </div>
              <div className="alloc-legend-item">
                <div className="alloc-dot eq" />
                <span>Equities</span>
                <span className="alloc-legend-value">{fmt(allocation.equities.value)}</span>
                <span className="alloc-legend-pct">({pct(allocation.equities.percent)})</span>
              </div>
              <div className="alloc-legend-item">
                <div className="alloc-dot dep" />
                <span>Deposits</span>
                <span className="alloc-legend-value">{fmt(allocation.deposits.value)}</span>
                <span className="alloc-legend-pct">({pct(allocation.deposits.percent)})</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stats-grid animate-in-delay-2">
        <div className="stat-card">
          <div className="stat-icon blue">🏦</div>
          <div className="stat-label">Bank Balance</div>
          <div className="stat-value">{fmt(deposits.totalBalance)}</div>
          <div className="stat-change" style={{ color: 'var(--text-muted)' }}>
            {deposits.accounts[0]?.bankName?.split(' ').slice(0, 2).join(' ') || 'Savings'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple">📈</div>
          <div className="stat-label">Equity Portfolio</div>
          <div className="stat-value">{fmt(equities.totalValue)}</div>
          <div className="stat-change" style={{ color: 'var(--text-muted)' }}>{equities.holdingsCount} stocks</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon teal">💎</div>
          <div className="stat-label">Mutual Funds</div>
          <div className="stat-value">{fmt(mutualFunds.totalValue)}</div>
          <div className={`stat-change ${isGain ? 'positive' : 'negative'}`}>
            {isGain ? '▲' : '▼'} {fmt(Math.abs(mfGain))} ({pct(mutualFunds.totalGainLossPercent)})
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">🔄</div>
          <div className="stat-label">Total Transactions</div>
          <div className="stat-value">{transactionSummary.totalTransactions}</div>
          <div className="stat-change" style={{ color: 'var(--text-muted)' }}>
            {transactionSummary.buyCount} buys · {transactionSummary.sellCount} sells
          </div>
        </div>
      </div>

      {/* MF by AMC */}
      <div className="card animate-in-delay-3">
        <div className="card-header">
          <div className="card-title">🏛️ Mutual Funds by AMC</div>
          <span className="card-badge badge-blue">{mutualFunds.holdingsCount} schemes</span>
        </div>
        <div className="card-body">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>AMC</th>
                  <th className="text-right">Schemes</th>
                  <th className="text-right">Value</th>
                  <th className="text-right">% of MF</th>
                </tr>
              </thead>
              <tbody>
                {mutualFunds.byAMC.sort((a, b) => b.totalValue - a.totalValue).map((amc) => (
                  <tr key={amc.amc}>
                    <td className="text-primary">{amc.amc}</td>
                    <td className="text-right">{amc.schemes}</td>
                    <td className="text-right font-mono">{fmt(amc.totalValue)}</td>
                    <td className="text-right text-accent font-mono">
                      {pct((amc.totalValue / mutualFunds.totalValue) * 100)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
