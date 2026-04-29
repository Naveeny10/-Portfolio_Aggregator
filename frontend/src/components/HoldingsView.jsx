import React from 'react';

const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const pct = (n) => (n || 0).toFixed(2) + '%';

export default function HoldingsView({ portfolio }) {
  if (!portfolio) return <div className="loading"><div className="spinner" />Loading...</div>;

  const { equities, mutualFunds, deposits } = portfolio;

  return (
    <div className="animate-in">
      <div className="page-header">
        <h2>Holdings</h2>
        <p>All current positions across mutual funds, equities, and deposits</p>
      </div>

      {/* Mutual Fund Holdings */}
      <div className="card animate-in-delay-1">
        <div className="card-header">
          <div className="card-title">💎 Mutual Fund Holdings</div>
          <span className="card-badge badge-blue">{mutualFunds.holdingsCount} schemes · {fmt(mutualFunds.totalValue)}</span>
        </div>
        <div className="card-body">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Scheme</th>
                  <th>Source</th>
                  <th className="text-right">Units</th>
                  <th className="text-right">NAV</th>
                  <th className="text-right">Invested</th>
                  <th className="text-right">Current Value</th>
                  <th className="text-right">Gain/Loss</th>
                </tr>
              </thead>
              <tbody>
                {mutualFunds.holdings.map((h) => {
                  const isGain = (h.gainLoss || 0) >= 0;
                  return (
                    <tr key={h.isin}>
                      <td>
                        <div className="text-primary" style={{ fontWeight: 500 }}>{h.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{h.isin}</div>
                      </td>
                      <td>
                        <span className={`card-badge ${h.isDeduplicated ? 'badge-teal' : h.source === 'MF_CENTRAL' ? 'badge-blue' : 'badge-purple'}`}>
                          {h.isDeduplicated ? 'MERGED' : h.source === 'MF_CENTRAL' ? 'MFC' : 'AA'}
                        </span>
                      </td>
                      <td className="text-right font-mono">{h.units?.toFixed(3)}</td>
                      <td className="text-right font-mono">{fmt(h.nav)}</td>
                      <td className="text-right font-mono">{h.costValue ? fmt(h.costValue) : '—'}</td>
                      <td className="text-right font-mono text-primary" style={{ fontWeight: 600 }}>{fmt(h.currentValue)}</td>
                      <td className={`text-right font-mono ${isGain ? 'text-green' : 'text-red'}`}>
                        {h.gainLoss != null ? (
                          <>
                            {isGain ? '+' : ''}{fmt(h.gainLoss)}
                            <div style={{ fontSize: 11 }}>{isGain ? '▲' : '▼'} {pct(h.gainLossPercent)}</div>
                          </>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Equity Holdings */}
        <div className="card animate-in-delay-2">
          <div className="card-header">
            <div className="card-title">📈 Equity Holdings</div>
            <span className="card-badge badge-purple">{equities.holdingsCount} stocks</span>
          </div>
          <div className="card-body">
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Stock</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">LTP</th>
                    <th className="text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {equities.holdings.sort((a, b) => b.currentValue - a.currentValue).map((h) => (
                    <tr key={h.isin}>
                      <td>
                        <div className="text-primary" style={{ fontWeight: 500 }}>{h.shortName || h.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.isin}</div>
                      </td>
                      <td className="text-right font-mono">{h.units}</td>
                      <td className="text-right font-mono">{fmt(h.lastTradedPrice)}</td>
                      <td className="text-right font-mono text-primary" style={{ fontWeight: 600 }}>{fmt(h.currentValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Deposit */}
        <div className="card animate-in-delay-3">
          <div className="card-header">
            <div className="card-title">🏦 Bank Account</div>
            <span className="card-badge badge-green">Active</span>
          </div>
          <div className="card-body">
            {deposits.accounts.map((acc, i) => (
              <div key={i} style={{ padding: 16, background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>{acc.bankName}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>{acc.branch} · {acc.maskedAccNumber}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>Current Balance</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--green)' }}>{fmt(acc.balance)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{acc.accountType} Account</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
