import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const SOURCE_LABELS = {
  ACCOUNT_AGGREGATOR: { label: 'AA', cls: 'badge-purple' },
  MF_CENTRAL: { label: 'MFC', cls: 'badge-blue' },
  AA_MF_CENTRAL_EMBED: { label: 'AA-E', cls: 'badge-amber' },
  ORDER: { label: 'ORD', cls: 'badge-teal' },
};

export default function TransactionHistory({ userId }) {
  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ assetClass: '', type: '', page: 1 });

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    const params = { limit: 30, page: filters.page };
    if (filters.assetClass) params.assetClass = filters.assetClass;
    if (filters.type) params.type = filters.type;

    api.getUserTransactions(userId, params).then((data) => {
      setTransactions(data.transactions || []);
      setTotal(data.total || 0);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [userId, filters]);

  const setFilter = (key, val) => setFilters((f) => ({ ...f, [key]: f[key] === val ? '' : val, page: 1 }));

  const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <h2>Transaction History</h2>
        <p>Unified, deduplicated activity across all sources ({total} transactions)</p>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="filters">
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 4 }}>Asset:</span>
            {['MUTUAL_FUND', 'EQUITY', 'DEPOSIT'].map((ac) => (
              <button key={ac} className={`filter-btn ${filters.assetClass === ac ? 'active' : ''}`}
                onClick={() => setFilter('assetClass', ac)}>
                {ac === 'MUTUAL_FUND' ? '💎 MF' : ac === 'EQUITY' ? '📈 Equity' : '🏦 Deposit'}
              </button>
            ))}
            <span style={{ fontSize: 12, color: 'var(--text-muted)', margin: '0 4px' }}>|</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 4 }}>Type:</span>
            <button className={`filter-btn ${filters.type === 'BUY' ? 'active' : ''}`}
              onClick={() => setFilter('type', 'BUY')}>BUY</button>
            <button className={`filter-btn ${filters.type === 'SELL' ? 'active' : ''}`}
              onClick={() => setFilter('type', 'SELL')}>SELL</button>
          </div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading"><div className="spinner" />Loading...</div>
          ) : transactions.length === 0 ? (
            <div className="empty-state"><div className="icon">📭</div>No transactions found</div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Source</th>
                    <th>Type</th>
                    <th>Asset</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Units</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((txn, i) => {
                    const srcInfo = SOURCE_LABELS[txn.source] || { label: txn.source, cls: 'badge-blue' };
                    return (
                      <tr key={txn.id || i}>
                        <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>{formatDate(txn.date)}</td>
                        <td><span className={`card-badge ${srcInfo.cls}`}>{srcInfo.label}</span></td>
                        <td>
                          <span className={`card-badge ${txn.type === 'BUY' ? 'badge-green' : 'badge-red'}`}>
                            {txn.type}
                          </span>
                        </td>
                        <td>
                          <div className="text-primary" style={{ fontWeight: 500, fontSize: 13 }}>
                            {txn.schemeName || txn.description?.slice(0, 30) || '—'}
                          </div>
                          {txn.isin && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{txn.isin}</div>}
                        </td>
                        <td className="text-right font-mono text-primary" style={{ fontWeight: 500 }}>
                          {txn.amount ? fmt(txn.amount) : '—'}
                        </td>
                        <td className="text-right font-mono">{txn.units?.toFixed(3) || '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {txn.description || txn.mode || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {/* Pagination */}
        {total > 30 && (
          <div style={{ padding: '12px 24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Page {filters.page} of {Math.ceil(total / 30)} · {total} total
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="filter-btn" disabled={filters.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>← Prev</button>
              <button className="filter-btn" disabled={filters.page >= Math.ceil(total / 30)}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>Next →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
