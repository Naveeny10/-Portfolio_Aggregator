import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function DedupReport({ userId }) {
  const [report, setReport] = useState(null);
  const [globalReport, setGlobalReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getDedupReport(),
      userId ? api.getUserDedupReport(userId) : Promise.resolve(null),
    ]).then(([global, user]) => {
      setGlobalReport(global);
      setReport(user);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [userId]);

  if (loading) return <div className="loading"><div className="spinner" />Loading...</div>;

  const summary = globalReport?.summary || {};

  return (
    <div className="animate-in">
      <div className="page-header">
        <h2>Deduplication Report</h2>
        <p>Evidence that duplicate data from different sources has been merged correctly</p>
      </div>

      {/* Global Stats */}
      <div className="stats-grid animate-in-delay-1">
        <div className="stat-card">
          <div className="stat-icon red">🔍</div>
          <div className="stat-label">Total Duplicates Found</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>{summary.totalDuplicatesRemoved || 0}</div>
          <div className="stat-change" style={{ color: 'var(--text-muted)' }}>Across {globalReport?.perUser?.length || 0} users</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple">📦</div>
          <div className="stat-label">Holdings Deduped</div>
          <div className="stat-value">{summary.totalHoldingDupsRemoved || 0}</div>
          <div className="dedup-arrow">
            <span className="before">{summary.totalHoldingsBefore}</span> → <span className="after">{summary.totalHoldingsAfter}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon teal">🔄</div>
          <div className="stat-label">Transactions Deduped</div>
          <div className="stat-value">{summary.totalTxnDupsRemoved || 0}</div>
          <div className="dedup-arrow">
            <span className="before">{summary.totalTxnsBefore}</span> → <span className="after">{summary.totalTxnsAfter}</span>
          </div>
        </div>
      </div>

      {/* Per-User Detail */}
      {report && (
        <>
          {/* Holding Merges */}
          <div className="card animate-in-delay-2">
            <div className="card-header">
              <div className="card-title">🔗 Merged Holdings (ISIN Match)</div>
              <span className="card-badge badge-teal">{report.holdings?.overlappingISINs || 0} overlaps</span>
            </div>
            <div className="card-body">
              {(report.holdings?.mergedRecords || []).length === 0 ? (
                <div className="empty-state"><div className="icon">✅</div>No overlapping holdings found</div>
              ) : (
                report.holdings.mergedRecords.map((rec, i) => (
                  <div className="merge-card" key={i}>
                    <div className="merge-card-title">
                      <span>🔗</span> {rec.schemeName}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>ISIN: {rec.isin}</div>
                    <div className="merge-card-detail">
                      <span>
                        <span className="card-badge badge-blue" style={{ marginRight: 4 }}>MF Central</span>
                        {rec.mfcUnits} units · {fmt(rec.mfcValue)}
                      </span>
                      <span>
                        <span className="card-badge badge-purple" style={{ marginRight: 4 }}>AA</span>
                        {rec.aaUnits} units · {fmt(rec.aaValue)}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, marginTop: 8, padding: '6px 10px', background: 'var(--green-glow)', borderRadius: 6, color: 'var(--green)' }}>
                      ✓ Kept: {rec.keptSource} — {rec.reason}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Transaction Duplicates */}
          <div className="card animate-in-delay-3">
            <div className="card-header">
              <div className="card-title">🗑️ Removed Transaction Duplicates</div>
              <span className="card-badge badge-red">{report.transactions?.duplicatesRemoved || 0} removed</span>
            </div>
            <div className="card-body">
              <div className="dedup-stat" style={{ marginBottom: 16 }}>
                <div>
                  <div className="dedup-label">
                    Transaction sources: <strong>AA CDSL: {report.transactions?.bySource?.aaCDSL || 0}</strong> ·
                    <strong> AA Embedded: {report.transactions?.bySource?.aaEmbed || 0}</strong> ·
                    <strong> MF Central: {report.transactions?.bySource?.mfCentral || 0}</strong> →
                    After dedup: <strong style={{ color: 'var(--green)' }}>{report.transactions?.bySource?.mfCentralAfterDedup || 0}</strong>
                  </div>
                </div>
              </div>
              {(report.transactions?.duplicatesFound || []).length === 0 ? (
                <div className="empty-state"><div className="icon">✅</div>No transaction duplicates found</div>
              ) : (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>ISIN</th>
                        <th>Scheme</th>
                        <th className="text-right">Units</th>
                        <th>Date</th>
                        <th>Kept</th>
                        <th>Removed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.transactions.duplicatesFound.map((dup, i) => (
                        <tr key={i}>
                          <td className="font-mono" style={{ fontSize: 11 }}>{dup.isin}</td>
                          <td className="text-primary">{dup.schemeName || '—'}</td>
                          <td className="text-right font-mono">{dup.units}</td>
                          <td className="font-mono">{dup.date}</td>
                          <td><span className="card-badge badge-green">{dup.kept.includes('AA') || dup.kept.includes('ACCOUNT') ? 'AA' : 'MFC'}</span></td>
                          <td><span className="card-badge badge-red">{dup.removed.includes('MF_CENTRAL') ? 'MFC' : 'AA'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
