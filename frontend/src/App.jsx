import React, { useState, useEffect } from 'react';
import { api } from './services/api';
import PortfolioSummary from './components/PortfolioSummary';
import HoldingsView from './components/HoldingsView';
import TransactionHistory from './components/TransactionHistory';
import DedupReport from './components/DedupReport';
import OrderTracker from './components/OrderTracker';

const NAV_ITEMS = [
  { id: 'portfolio', icon: '📊', label: 'Portfolio Summary' },
  { id: 'holdings', icon: '💎', label: 'Holdings' },
  { id: 'transactions', icon: '🔄', label: 'Transactions' },
  { id: 'orders', icon: '📋', label: 'Order Tracker' },
  { id: 'dedup', icon: '🔍', label: 'Dedup Report' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('portfolio');
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState('');
  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load users list
  useEffect(() => {
    api.getUsers()
      .then((data) => {
        const userList = data.users || [];
        setUsers(userList);
        if (userList.length > 0) setSelectedUser(userList[0].userId);
        setLoading(false);
      })
      .catch((err) => {
        setError('Cannot connect to backend. Make sure the server is running on port 5000.');
        setLoading(false);
      });
  }, []);

  // Load portfolio for selected user
  useEffect(() => {
    if (!selectedUser) return;
    setPortfolio(null);
    api.getUserPortfolio(selectedUser)
      .then((data) => setPortfolio(data.portfolio))
      .catch(() => {});
  }, [selectedUser]);

  if (error) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', width: '100vw' }}>
        <div style={{ textAlign: 'center', padding: 40 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
          <h2 style={{ marginBottom: 8 }}>Connection Error</h2>
          <p style={{ color: 'var(--text-muted)' }}>{error}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', width: '100vw' }}>
        <div className="loading"><div className="spinner" />Loading dashboard...</div>
      </div>
    );
  }

  return (
    <>
      {/* Sidebar */}
      <nav className="sidebar">
        <div className="sidebar-logo">💰 Portfolio Aggregator</div>

        <div className="sidebar-section">Dashboard</div>
        {NAV_ITEMS.map((item) => (
          <div key={item.id}
            className={`sidebar-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}>
            <span className="icon">{item.icon}</span>
            {item.label}
          </div>
        ))}

        {/* User Selector */}
        <div className="user-selector">
          <label>Active User</label>
          <select value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)}>
            {users.map((u) => (
              <option key={u.userId} value={u.userId}>
                {u.userId.replace('pivot_asgmt_', '').replace('_', ' ').toUpperCase()} — ₹{Number(u.netWorth).toLocaleString('en-IN')}
              </option>
            ))}
          </select>
        </div>
      </nav>

      {/* Main Content */}
      <main className="main-content">
        {activeTab === 'portfolio' && <PortfolioSummary portfolio={portfolio} />}
        {activeTab === 'holdings' && <HoldingsView portfolio={portfolio} />}
        {activeTab === 'transactions' && <TransactionHistory userId={selectedUser} />}
        {activeTab === 'orders' && <OrderTracker />}
        {activeTab === 'dedup' && <DedupReport userId={selectedUser} />}
      </main>
    </>
  );
}
