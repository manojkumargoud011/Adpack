const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }
  return payload.data !== undefined ? payload.data : payload;
}

export const api = {
  getHealth: () => request('/health'),
  resetDemo: () => request('/demo/reset', { method: 'POST' }),

  // Settings
  getSettings: () => request('/settings'),
  updateSettings: (body) => request('/settings', { method: 'PATCH', body: JSON.stringify(body) }),

  // Sellers
  getSellers: () => request('/sellers'),
  createSeller: (body) => request('/sellers', { method: 'POST', body: JSON.stringify(body) }),

  // Products & Listings
  getProducts: () => request('/products'),
  checkDuplicate: (body) =>
    request('/products/check-duplicate', { method: 'POST', body: JSON.stringify(body) }),
  createProduct: (body) => request('/products', { method: 'POST', body: JSON.stringify(body) }),
  updateProductApproval: (id, approvalStatus) =>
    request(`/products/${id}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus }),
    }),

  getListings: (sellerId) =>
    request(sellerId ? `/listings?sellerId=${encodeURIComponent(sellerId)}` : '/listings'),
  createListing: (body) => request('/listings', { method: 'POST', body: JSON.stringify(body) }),
  updateListingApproval: (id, approvalStatus) =>
    request(`/listings/${id}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus }),
    }),
  linkListingToProduct: (listingId, productId) =>
    request(`/listings/${listingId}/link-product`, {
      method: 'PATCH',
      body: JSON.stringify({ productId }),
    }),

  // Campaigns
  getCampaigns: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(query ? `/campaigns?${query}` : '/campaigns');
  },
  createCampaign: (body) => request('/campaigns', { method: 'POST', body: JSON.stringify(body) }),
  updateCampaignApproval: (id, status) =>
    request(`/campaigns/${id}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateCampaignDetails: (id, body) =>
    request(`/campaigns/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // Allocation Engine
  runGreedyAllocation: (body = {}) =>
    request('/allocation/greedy', { method: 'POST', body: JSON.stringify(body) }),
  runDpAllocation: (body = {}) =>
    request('/allocation/dp', { method: 'POST', body: JSON.stringify(body) }),
  runFairAllocation: (body = {}) =>
    request('/allocation/fair', { method: 'POST', body: JSON.stringify(body) }),
  getAllocationHistory: () => request('/allocation/history'),
  getLatestAllocation: () => request('/allocation/latest'),

  // Benchmarking
  runBenchmark: (body = {}) =>
    request('/benchmark/run', { method: 'POST', body: JSON.stringify(body) }),
  getBenchmarkResults: () => request('/benchmark/results'),

  // Exposure
  getExposureSummary: () => request('/exposure'),
  recordExposure: (body) =>
    request('/exposure/record', { method: 'POST', body: JSON.stringify(body) }),

  // Customer Marketplace
  getMarketplaceProducts: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(query ? `/marketplace/products?${query}` : '/marketplace/products');
  },
  getMarketplaceProductById: (id) => request(`/marketplace/products/${id}`),
  checkout: (body) =>
    request('/marketplace/checkout', { method: 'POST', body: JSON.stringify(body) }),
};
