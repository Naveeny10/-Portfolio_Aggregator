const API_BASE = 'http://localhost:5000/api';

async function fetchJSON(endpoint) {
  const res = await fetch(`${API_BASE}${endpoint}`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {
  getUsers: () => fetchJSON('/users'),
  getPortfolioSummary: () => fetchJSON('/portfolio/summary'),
  getUserPortfolio: (userId) => fetchJSON(`/portfolio/${userId}`),
  getUserTransactions: (userId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchJSON(`/users/${userId}/transactions${qs ? '?' + qs : ''}`);
  },
  getUserHoldings: (userId, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchJSON(`/users/${userId}/holdings${qs ? '?' + qs : ''}`);
  },
  getOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchJSON(`/orders${qs ? '?' + qs : ''}`);
  },
  getDedupReport: () => fetchJSON('/dedup-report'),
  getUserDedupReport: (userId) => fetchJSON(`/dedup-report/${userId}`),
  getStats: () => fetchJSON('/stats'),
};
