import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function OrderTracker() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = filter ? { status: filter } : {};
    api.getOrders(params).then((data) => {
      setOrders(data.orders || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [filter]);

  const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const matched = orders.filter((o) => o.status === 'matched').length;
  const pending = orders.filter((o) => o.status === 'payment_pending').length;

  return (
    <div className="animate-in">
      <div className="page-header">
        <h2>Order Tracker</h2>
        <p>Platform order status from order.json — {orders.length} orders</p>
      </div>

      <div className="stats-grid animate-in-delay-1">
        <div className="stat-card">
          <div className="stat-icon green">✅</div>
          <div className="stat-label">Matched Orders</div>
          <div className="stat-value text-green">{matched}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber" style={{ background: 'rgba(245, 158, 11, 0.12)' }}>⏳</div>
          <div className="stat-label">Payment Pending</div>
          <div className="stat-value" style={{ color: 'var(--amber)' }}>{pending}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon blue">💰</div>
          <div className="stat-label">Total Order Value</div>
          <div className="stat-value">{fmt(orders.reduce((s, o) => s + (o.amount || 0), 0))}</div>
        </div>
      </div>

      <div className="card animate-in-delay-2">
        <div className="card-header">
          <div className="card-title">📋 All Orders</div>
          <div className="filters">
            <button className={`filter-btn ${!filter ? 'active' : ''}`} onClick={() => setFilter('')}>All</button>
            <button className={`filter-btn ${filter === 'matched' ? 'active' : ''}`} onClick={() => setFilter('matched')}>Matched</button>
            <button className={`filter-btn ${filter === 'payment_pending' ? 'active' : ''}`} onClick={() => setFilter('payment_pending')}>Pending</button>
          </div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading"><div className="spinner" />Loading...</div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Scheme</th>
                    <th>Investor</th>
                    <th className="text-right">Amount</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-mono" style={{ whiteSpace: 'nowrap' }}>{formatDate(order.date)}</td>
                      <td>
                        <div className="text-primary" style={{ fontWeight: 500, fontSize: 13, maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {order.schemeName}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{order.isin}</div>
                      </td>
                      <td style={{ fontSize: 13 }}>{order.investorName || order.investorUcc}</td>
                      <td className="text-right font-mono text-primary" style={{ fontWeight: 600 }}>{fmt(order.amount)}</td>
                      <td>
                        <span className={`card-badge ${order.status === 'matched' ? 'badge-green' : 'badge-amber'}`}>
                          {order.status === 'matched' ? '✓ Matched' : '⏳ Pending'}
                        </span>
                      </td>
                      <td style={{ fontSize: 12 }}>{order.paymentMode || '—'}</td>
                      <td style={{ fontSize: 12 }}>
                        <span className={`card-badge ${order.description?.includes('SCHEDULE') ? 'badge-purple' : 'badge-blue'}`}>
                          {order.description?.includes('SCHEDULE') ? 'Scheduled' : 'Instant'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
