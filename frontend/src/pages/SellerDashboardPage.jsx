import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Link2, Megaphone, PackagePlus, UserPlus } from 'lucide-react';
import { api } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function SellerDashboardPage() {
  const [sellers, setSellers] = useState([]);
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [listings, setListings] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [exposureSummary, setExposureSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // New seller form state
  const [showNewSeller, setShowNewSeller] = useState(false);
  const [newSeller, setNewSeller] = useState({
    name: '',
    businessName: '',
    sellerCategory: 'NEW',
    businessDescription: '',
  });

  // Product submission state
  const [productForm, setProductForm] = useState({
    name: '',
    brand: '',
    category: 'Electronics',
    modelNumber: '',
    externalIdentifier: '',
    image: '',
    description: '',
    sellingPrice: 999,
    stock: 25,
    sellerSku: '',
  });
  const [duplicateReport, setDuplicateReport] = useState(null);
  const [checkingDup, setCheckingDup] = useState(false);

  // Campaign submission state
  const [campaignForm, setCampaignForm] = useState({
    sellerProductListingId: '',
    campaignName: '',
    maximumAdvertisingBudget: 2500,
    proposedSpend: 1500,
    expectedRevenue: 3400,
    estimatedRevenueNote: 'Estimated 2.2x return based on category CTR',
    duration: 7,
    objective: 'Sponsored Search Visibility',
  });

  async function loadDashboardData(preferredSellerId) {
    setLoading(true);
    try {
      const [sellerList, allListings, allCampaigns, exp] = await Promise.all([
        api.getSellers(),
        api.getListings(),
        api.getCampaigns(),
        api.getExposureSummary(),
      ]);
      setSellers(sellerList);
      setListings(allListings);
      setCampaigns(allCampaigns);
      setExposureSummary(exp);

      const activeId = preferredSellerId || selectedSellerId || sellerList[0]?._id || '';
      setSelectedSellerId(activeId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboardData();
  }, []);

  const currentSeller = sellers.find((s) => s._id === selectedSellerId) || null;
  const sellerListings = listings.filter((l) => l.sellerId === selectedSellerId);
  const sellerCampaigns = campaigns.filter((c) => c.sellerId === selectedSellerId);
  const sellerExposure =
    exposureSummary?.sellers?.find((s) => s.sellerId === selectedSellerId) || null;

  async function handleCreateSeller(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const created = await api.createSeller(newSeller);
      setShowNewSeller(false);
      setNewSeller({ name: '', businessName: '', sellerCategory: 'NEW', businessDescription: '' });
      setFeedback({ type: 'success', text: `Seller "${created.businessName}" created.` });
      await loadDashboardData(created._id);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProductForm((prev) => ({ ...prev, image: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  }

  async function handleCheckDuplicates() {
    if (!productForm.name || !productForm.brand) {
      setFeedback({ type: 'error', text: 'Enter at least Product Name and Brand to check duplicates.' });
      return;
    }
    setCheckingDup(true);
    setFeedback({ type: '', text: '' });
    try {
      const report = await api.checkDuplicate({
        name: productForm.name,
        brand: productForm.brand,
        modelNumber: productForm.modelNumber,
        externalIdentifier: productForm.externalIdentifier,
      });
      setDuplicateReport(report);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setCheckingDup(false);
    }
  }

  async function handleSubmitProduct(e, linkToProductId = null) {
    if (e) e.preventDefault();
    if (!selectedSellerId) {
      setFeedback({ type: 'error', text: 'Please select or create a seller first.' });
      return;
    }
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.createProduct({
        ...productForm,
        sellerId: selectedSellerId,
        linkToProductId: linkToProductId || undefined,
      });
      setDuplicateReport(null);
      setProductForm({
        name: '',
        brand: '',
        category: 'Electronics',
        modelNumber: '',
        externalIdentifier: '',
        image: '',
        description: '',
        sellingPrice: 999,
        stock: 25,
        sellerSku: '',
      });
      setFeedback({
        type: 'success',
        text: res.linkedToExisting
          ? `Linked listing (${res.listing.sellerSku}) to existing catalog product ${res.product.fairSlotProductId} (pending admin approval).`
          : `Created catalog product ${res.product.fairSlotProductId} & listing (pending admin approval).`,
      });
      await loadDashboardData(selectedSellerId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleSubmitCampaign(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const listingId = campaignForm.sellerProductListingId || sellerListings[0]?._id;
      if (!listingId) {
        setFeedback({ type: 'error', text: 'Select a seller product listing first.' });
        return;
      }
      if (Number(campaignForm.proposedSpend) > Number(campaignForm.maximumAdvertisingBudget)) {
        setFeedback({
          type: 'error',
          text: 'Proposed campaign spend cannot exceed the seller maximum advertising budget.',
        });
        return;
      }

      const created = await api.createCampaign({
        ...campaignForm,
        sellerId: selectedSellerId,
        sellerProductListingId: listingId,
      });
      setCampaignForm((prev) => ({ ...prev, campaignName: '' }));
      setFeedback({
        type: 'success',
        text: `Campaign "${created.campaignName}" submitted for Admin review.`,
      });
      await loadDashboardData(selectedSellerId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  const spendExceedsBudget =
    Number(campaignForm.proposedSpend) > Number(campaignForm.maximumAdvertisingBudget);

  if (loading && sellers.length === 0) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading Seller Dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header + Demo Seller Switcher */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Seller Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Submit catalog products with automatic duplicate detection and propose advertising campaigns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedSellerId}
            onChange={(e) => setSelectedSellerId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {sellers.map((s) => (
              <option key={s._id} value={s._id}>
                {s.businessName} ({s.sellerCategory})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewSeller((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <UserPlus className="h-4 w-4 text-indigo-600" />
            New Demo Seller
          </button>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-4 text-sm ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Optional New Seller Inline Form */}
      {showNewSeller && (
        <form
          onSubmit={handleCreateSeller}
          className="grid gap-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 sm:grid-cols-4"
        >
          <input
            type="text"
            required
            placeholder="Owner Name"
            value={newSeller.name}
            onChange={(e) => setNewSeller({ ...newSeller, name: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Business / Store Name"
            value={newSeller.businessName}
            onChange={(e) => setNewSeller({ ...newSeller, businessName: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <select
            value={newSeller.sellerCategory}
            onChange={(e) => setNewSeller({ ...newSeller, sellerCategory: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="NEW">NEW Seller (+3 fairness bonus)</option>
            <option value="SMALL">SMALL Business (+2 fairness bonus)</option>
            <option value="ESTABLISHED">ESTABLISHED Brand (0 bonus)</option>
          </select>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Seller
          </button>
        </form>
      )}

      {/* Seller KPIs */}
      {currentSeller && (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Seller Tier</div>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-base font-bold text-slate-900">{currentSeller.name}</span>
              <StatusBadge value={currentSeller.sellerCategory} />
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Product Listings</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{sellerListings.length}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Active / Selected Campaigns</div>
            <div className="mt-1 text-2xl font-bold text-indigo-600">
              {sellerCampaigns.filter((c) => c.isSelectedInActiveRound).length} / {sellerCampaigns.length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Historical Impressions</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {sellerExposure?.totalImpressions ?? 0}
            </div>
          </div>
        </div>
      )}

      {/* Forms Grid: Product Submission + Campaign Creation */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Product Submission Form with Duplicate Check */}
        <form
          onSubmit={(e) => handleSubmitProduct(e, null)}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              1. Submit Product & Listing
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            FairSlot generates an internal Product ID automatically and checks for catalog duplicates by External ID, Brand, Model, and Name.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Product Name *</label>
              <input
                type="text"
                required
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                placeholder="e.g. SoundPulse Pro ANC Earbuds"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Brand *</label>
              <input
                type="text"
                required
                value={productForm.brand}
                onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                placeholder="e.g. SoundPulse"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Category *</label>
              <input
                type="text"
                required
                value={productForm.category}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Model Number (Optional)</label>
              <input
                type="text"
                value={productForm.modelNumber}
                onChange={(e) => setProductForm({ ...productForm, modelNumber: e.target.value })}
                placeholder="e.g. SP-ANC-200"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">External ID (GTIN/UPC/EAN)</label>
              <input
                type="text"
                value={productForm.externalIdentifier}
                onChange={(e) =>
                  setProductForm({ ...productForm, externalIdentifier: e.target.value })
                }
                placeholder="e.g. 8901234500101"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Seller SKU (Optional)</label>
              <input
                type="text"
                value={productForm.sellerSku}
                onChange={(e) => setProductForm({ ...productForm, sellerSku: e.target.value })}
                placeholder="Auto-generated if blank"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Selling Price (₹) *</label>
              <input
                type="number"
                min="1"
                required
                value={productForm.sellingPrice}
                onChange={(e) =>
                  setProductForm({ ...productForm, sellingPrice: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Stock Qty *</label>
              <input
                type="number"
                min="0"
                required
                value={productForm.stock}
                onChange={(e) => setProductForm({ ...productForm, stock: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Image URL</label>
              <input
                type="url"
                value={productForm.image.startsWith('data:') ? '' : productForm.image}
                onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Or Upload Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="mt-1 w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={productForm.description}
              onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Duplicate Detection Results */}
          {duplicateReport && (
            <div
              className={`rounded-xl border p-4 text-xs ${
                duplicateReport.hasConflict
                  ? 'border-rose-300 bg-rose-50 text-rose-900'
                  : duplicateReport.hasMatches
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              {!duplicateReport.hasMatches ? (
                <p className="font-medium">No catalog duplicates detected. Safe to submit as a new FairSlot product.</p>
              ) : (
                <div className="space-y-2">
                  <p className="font-semibold">
                    {duplicateReport.hasConflict
                      ? 'Conflict Detected (Requires Admin Review):'
                      : 'Possible Catalog Matches Found:'}
                  </p>
                  {duplicateReport.matches.map((match, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2.5 border border-slate-200"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {match.product.brand} — {match.product.name} ({match.product.fairSlotProductId})
                        </p>
                        <p className="text-slate-600">{match.reason}</p>
                      </div>
                      {!match.conflict && (
                        <button
                          type="button"
                          onClick={() => handleSubmitProduct(null, match.product._id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          Link My Listing
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={checkingDup}
              onClick={handleCheckDuplicates}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {checkingDup ? 'Checking...' : 'Check Duplicates'}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Submit New Product
            </button>
          </div>
        </form>

        {/* Campaign Creation Form */}
        <form
          onSubmit={handleSubmitCampaign}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              2. Propose Advertising Campaign
            </h2>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
            <p>
              <strong>Knapsack Mapping:</strong>{' '}
              <code>Proposed Campaign Spend</code> = Item Weight ·{' '}
              <code>Expected Marketplace Revenue</code> = Item Value ·{' '}
              <code>Admin Marketplace Budget</code> = Knapsack Capacity.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Select Seller Product Listing *
            </label>
            <select
              value={campaignForm.sellerProductListingId || sellerListings[0]?._id || ''}
              onChange={(e) =>
                setCampaignForm({ ...campaignForm, sellerProductListingId: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {sellerListings.length === 0 ? (
                <option value="">No listings yet — submit a product first</option>
              ) : (
                sellerListings.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.product?.name || 'Product'} (SKU: {l.sellerSku} · ₹{l.sellingPrice} · {l.approvalStatus})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Campaign Name *</label>
            <input
              type="text"
              required
              value={campaignForm.campaignName}
              onChange={(e) => setCampaignForm({ ...campaignForm, campaignName: e.target.value })}
              placeholder="e.g. Festive Organic Spotlight"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Seller Max Ad Budget (₹) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={campaignForm.maximumAdvertisingBudget}
                onChange={(e) =>
                  setCampaignForm({
                    ...campaignForm,
                    maximumAdvertisingBudget: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Proposed Campaign Spend (₹) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={campaignForm.proposedSpend}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, proposedSpend: Number(e.target.value) })
                }
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm ${
                  spendExceedsBudget ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
                }`}
              />
              {spendExceedsBudget && (
                <p className="mt-1 text-xs text-rose-600">
                  Cannot exceed Seller Max Ad Budget.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Estimated Marketplace Revenue (₹) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={campaignForm.expectedRevenue}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, expectedRevenue: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Duration (Days) *</label>
              <input
                type="number"
                min="1"
                required
                value={campaignForm.duration}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, duration: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Revenue Estimation Approach / Note
            </label>
            <input
              type="text"
              value={campaignForm.estimatedRevenueNote}
              onChange={(e) =>
                setCampaignForm({ ...campaignForm, estimatedRevenueNote: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={sellerListings.length === 0 || spendExceedsBudget}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Submit Campaign for Admin Approval
          </button>
        </form>
      </div>

      {/* Seller Tables: Listings & Campaigns */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">
            Submitted Product Listings ({sellerListings.length})
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Price</th>
                  <th className="py-2 pr-3">Listing</th>
                  <th className="py-2">Catalog</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sellerListings.map((l) => (
                  <tr key={l._id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{l.product?.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {l.product?.fairSlotProductId} · {l.sellerSku}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-medium">₹{l.sellingPrice}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge value={l.approvalStatus} />
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge value={l.product?.approvalStatus} />
                        {l.product?.duplicateFlag && l.product.duplicateFlag !== 'NONE' && (
                          <StatusBadge value={l.product.duplicateFlag} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">
            Submitted Campaigns ({sellerCampaigns.length})
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Campaign</th>
                  <th className="py-2 pr-3">Spend</th>
                  <th className="py-2 pr-3">Est. Rev</th>
                  <th className="py-2 pr-3">Approval</th>
                  <th className="py-2">Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sellerCampaigns.map((c) => (
                  <tr key={c._id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{c.campaignName}</div>
                      <div className="text-[11px] text-slate-500">{c.duration} days</div>
                    </td>
                    <td className="py-2.5 pr-3 font-medium">₹{c.proposedSpend}</td>
                    <td className="py-2.5 pr-3 font-medium">₹{c.expectedRevenue}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge value={c.status} />
                    </td>
                    <td className="py-2.5">
                      {c.isSelectedInActiveRound ? (
                        <StatusBadge value="SPONSORED" label="Selected" />
                      ) : (
                        <span className="text-slate-400">Not selected</span>
                      )}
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
