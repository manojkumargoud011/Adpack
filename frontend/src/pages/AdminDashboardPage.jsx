import { useEffect, useState } from 'react';
import {
  Cpu,
  Check,
  X,
  Edit3,
  Eye,
  RotateCcw,
  Link2,
  Scale,
} from 'lucide-react';
import { api } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboardPage() {
  const [sellers, setSellers] = useState([]);
  const [products, setProducts] = useState([]);
  const [listings, setListings] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [settings, setSettings] = useState({ marketplaceBudget: 5000, revenueRetentionThreshold: 0.9 });
  const [budgetInput, setBudgetInput] = useState(5000);
  const [exposureSummary, setExposureSummary] = useState(null);

  const [greedyRun, setGreedyRun] = useState(null);
  const [dpRun, setDpRun] = useState(null);
  const [fairRun, setFairRun] = useState(null);
  const [latestRound, setLatestRound] = useState(null);

  const [editingCampaignId, setEditingCampaignId] = useState(null);
  const [editValues, setEditValues] = useState({ proposedSpend: 0, expectedRevenue: 0, duration: 7 });
  const [linkingListingId, setLinkingListingId] = useState(null);
  const [targetProductId, setTargetProductId] = useState('');

  const [activeTab, setActiveTab] = useState('allocation');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadAdminData() {
    try {
      const [s, p, l, c, cfg, exp, latest] = await Promise.all([
        api.getSellers(),
        api.getProducts(),
        api.getListings(),
        api.getCampaigns(),
        api.getSettings(),
        api.getExposureSummary(),
        api.getLatestAllocation(),
      ]);
      setSellers(s);
      setProducts(p);
      setListings(l);
      setCampaigns(c);
      setSettings(cfg);
      setBudgetInput(cfg.marketplaceBudget);
      setExposureSummary(exp);
      setLatestRound(latest);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function handleSaveBudget(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const updated = await api.updateSettings({ marketplaceBudget: Number(budgetInput) });
      setSettings(updated);
      setMessage(`Marketplace advertising budget updated to ₹${updated.marketplaceBudget}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRunComparison() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const budget = Number(budgetInput);
      // Run Greedy without overwriting active placement, then Standard DP as active
      const greedy = await api.runGreedyAllocation({ budget, activateRound: false });
      const dp = await api.runDpAllocation({ budget, activateRound: true });
      setGreedyRun(greedy);
      setDpRun(dp);
      setFairRun(null);
      setMessage(
        `Ran Greedy (₹${greedy.result.totalExpectedRevenue}) vs Standard 0/1 Knapsack DP (₹${dp.result.totalExpectedRevenue}). Active marketplace slots updated with Standard DP.`
      );
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRunSingleMode(mode) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const budget = Number(budgetInput);
      if (mode === 'GREEDY') {
        const res = await api.runGreedyAllocation({ budget, activateRound: true });
        setGreedyRun(res);
        setMessage(`Greedy allocation executed and activated (₹${res.result.totalExpectedRevenue} expected revenue).`);
      } else if (mode === 'DP') {
        const res = await api.runDpAllocation({ budget, activateRound: true });
        setDpRun(res);
        setMessage(`Standard 0/1 Knapsack DP executed and activated (₹${res.result.totalExpectedRevenue} optimal revenue).`);
      } else {
        const res = await api.runFairAllocation({
          budget,
          revenueRetentionThreshold: settings.revenueRetentionThreshold,
          activateRound: true,
        });
        setFairRun(res);
        setMessage(`FairSlot Fair Allocation Mode activated (₹${res.result.fairAllocationRevenue} revenue, fairness score ${res.result.fairnessScore}).`);
      }
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordImpressions(campaignId) {
    setError('');
    try {
      await api.recordExposure({
        campaignId,
        impressions: 250,
        allocationRoundId: latestRound?._id || null,
      });
      setMessage('Recorded +250 simulated impressions for campaign delivery.');
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleProductApproval(id, approvalStatus) {
    await api.updateProductApproval(id, approvalStatus);
    await loadAdminData();
  }

  async function handleListingApproval(id, approvalStatus) {
    await api.updateListingApproval(id, approvalStatus);
    await loadAdminData();
  }

  async function handleCampaignApproval(id, status) {
    await api.updateCampaignApproval(id, status);
    await loadAdminData();
  }

  async function handleSaveCampaignEdit(id) {
    setError('');
    try {
      await api.updateCampaignDetails(id, editValues);
      setEditingCampaignId(null);
      setMessage('Campaign parameters updated.');
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLinkListing(listingId) {
    if (!targetProductId) return;
    await api.linkListingToProduct(listingId, targetProductId);
    setLinkingListingId(null);
    setTargetProductId('');
    setMessage('Listing linked to selected catalog product.');
    await loadAdminData();
  }

  async function handleResetDemo() {
    setBusy(true);
    try {
      await api.resetDemo();
      setGreedyRun(null);
      setDpRun(null);
      setFairRun(null);
      setMessage('Demo dataset reset to clean initial state.');
      await loadAdminData();
    } finally {
      setBusy(false);
    }
  }

  const pendingApprovals =
    products.filter((p) => p.approvalStatus === 'PENDING').length +
    listings.filter((l) => l.approvalStatus === 'PENDING').length +
    campaigns.filter((c) => c.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Control Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Approve catalog submissions, configure the marketplace budget, and run Greedy, 0/1 Knapsack DP, or Fair Allocation.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleResetDemo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Demo Data
        </button>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Products / Listings</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {products.length} / {listings.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Campaigns</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{campaigns.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Pending Approvals</div>
          <div className="mt-1 text-xl font-bold text-amber-600">{pendingApprovals}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Sellers</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{sellers.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Marketplace Budget</div>
          <div className="mt-1 text-xl font-bold text-indigo-600">
            ₹{settings.marketplaceBudget}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Active Expected Rev</div>
          <div className="mt-1 text-xl font-bold text-emerald-600">
            ₹{latestRound?.totalExpectedRevenue ?? 0}
          </div>
          <div className="text-[11px] text-slate-500">
            {latestRound ? `${latestRound.allocationMode} (${latestRound.selectedCampaignIds?.length || 0} ads)` : 'None'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'allocation', label: 'Allocation Engine & Exposure' },
          { id: 'products', label: `Products & Listings (${products.length})` },
          { id: 'campaigns', label: `Campaigns (${campaigns.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Allocation Engine */}
      {activeTab === 'allocation' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <form onSubmit={handleSaveBudget} className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Marketplace Advertising Budget (₹ Capacity W)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    className="mt-1 w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Save Budget
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRunComparison}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Cpu className="h-4 w-4" />
                  Compare Greedy vs DP
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRunSingleMode('GREEDY')}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Run Greedy
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRunSingleMode('DP')}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Run 0/1 Knapsack DP
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRunSingleMode('FAIR')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100"
                >
                  <Scale className="h-4 w-4" />
                  Run Fair Mode
                </button>
              </div>
            </div>

            {/* Side-by-side Greedy vs DP comparison */}
            {(greedyRun || dpRun) && (
              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { title: 'Greedy Baseline (Revenue/Cost Ratio)', data: greedyRun?.result },
                  { title: 'Mandatory 0/1 Knapsack DP (Optimal)', data: dpRun?.result },
                ].map(
                  (panel, idx) =>
                    panel.data && (
                      <div
                        key={idx}
                        className={`rounded-xl border p-4 ${
                          idx === 1 ? 'border-indigo-300 bg-indigo-50/30' : 'border-slate-200'
                        }`}
                      >
                        <h3 className="text-sm font-bold text-slate-900">{panel.title}</h3>
                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                          <div>
                            Total Cost: <strong>₹{panel.data.totalCost}</strong>
                          </div>
                          <div>
                            Expected Revenue:{' '}
                            <strong className="text-emerald-700">
                              ₹{panel.data.totalExpectedRevenue}
                            </strong>
                          </div>
                          <div>
                            Remaining Budget: <strong>₹{panel.data.remainingBudget}</strong>
                          </div>
                          <div>
                            Utilization: <strong>{panel.data.budgetUtilizationPercent}%</strong>
                          </div>
                          <div>
                            Runtime: <strong>{panel.data.executionTimeMs} ms</strong>
                          </div>
                          <div>
                            Selected: <strong>{panel.data.selectedCount} campaigns</strong>
                          </div>
                        </div>
                        <ul className="mt-3 space-y-1 border-t border-slate-200 pt-2 text-xs">
                          {panel.data.selectedCampaigns.map((c) => (
                            <li key={c.id} className="flex justify-between">
                              <span className="truncate font-medium text-slate-800">
                                {c.name} ({c.sellerCategory})
                              </span>
                              <span className="text-slate-600">
                                Cost ₹{c.cost} → Rev ₹{c.expectedRevenue}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                )}
              </div>
            )}

            {/* Fair Mode Summary if run from Admin */}
            {fairRun && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm text-teal-900">
                    FairSlot Fair Allocation Mode Result
                  </strong>
                  <span className="font-semibold text-teal-800">
                    Retained {fairRun.result.revenueRetainedPercent}% of Standard DP Revenue (₹
                    {fairRun.result.fairAllocationRevenue} / ₹{fairRun.result.standardDpRevenue})
                  </span>
                </div>
                <p className="text-teal-800">
                  Fairness Score: <strong>{fairRun.result.fairnessScore}</strong> (vs Standard DP:{' '}
                  {fairRun.result.standardDpFairnessScore})
                  {fairRun.result.usedFallback && ` · Fallback: ${fairRun.result.fallbackReason}`}
                </p>
              </div>
            )}

            {/* Active Round Selected Campaigns + Record Impression Action */}
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Currently Active Sponsored Campaigns ({latestRound?.allocationMode || 'None'})
                </h3>
                <span className="text-xs text-slate-500">
                  Exposure updates only when simulated delivery is recorded below.
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {campaigns.filter((c) => c.isSelectedInActiveRound).length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No active sponsored campaigns selected yet.
                  </p>
                ) : (
                  campaigns
                    .filter((c) => c.isSelectedInActiveRound)
                    .map((c) => (
                      <div
                        key={c._id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{c.campaignName}</span>{' '}
                          <span className="text-slate-500">
                            · {c.seller?.businessName} ({c.seller?.sellerCategory}) · Spend ₹
                            {c.proposedSpend} · Est. Rev ₹{c.expectedRevenue}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRecordImpressions(c._id)}
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2.5 py-1 font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Record +250 Impressions
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>

          {/* Exposure Analytics Table */}
          {exposureSummary && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Seller Sponsored Exposure Analytics (Total Recorded: {exposureSummary.totalImpressions} impressions)
              </h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Seller</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">Selected Ads</th>
                      <th className="py-2 pr-3">Impressions</th>
                      <th className="py-2 pr-3">Exposure Score</th>
                      <th className="py-2">Visibility Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {exposureSummary.sellers.map((s) => (
                      <tr key={s.sellerId}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          {s.businessName}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge value={s.sellerCategory} />
                        </td>
                        <td className="py-2.5 pr-3">{s.selectedCampaignCount}</td>
                        <td className="py-2.5 pr-3 font-semibold">{s.totalImpressions}</td>
                        <td className="py-2.5 pr-3">{s.totalExposureScore}</td>
                        <td className="py-2.5 font-medium">{s.visibilitySharePercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Products & Listings */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Shared Catalog Products & Duplicate Flags
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">IDs</th>
                    <th className="py-2 pr-3">Duplicate Check</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p._id}>
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-slate-500">
                          {p.brand} · {p.category} · {p.listings?.length || 0} listing(s)
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono text-[11px]">
                        <div>{p.fairSlotProductId}</div>
                        {p.externalIdentifier && (
                          <div className="text-slate-500">Ext: {p.externalIdentifier}</div>
                        )}
                      </td>
                      <td className="py-3 pr-3 max-w-xs">
                        {p.duplicateFlag && p.duplicateFlag !== 'NONE' ? (
                          <div>
                            <StatusBadge value={p.duplicateFlag} />
                            <p className="mt-1 text-[11px] text-slate-600">{p.duplicateNotes}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Clean</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge value={p.approvalStatus} />
                      </td>
                      <td className="py-3">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleProductApproval(p._id, 'APPROVED')}
                            className="rounded bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                            title="Approve Product"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleProductApproval(p._id, 'REJECTED')}
                            className="rounded bg-rose-600 p-1.5 text-white hover:bg-rose-700"
                            title="Reject Product"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Seller Product Listings (Approve or Re-link to Shared Product)
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Seller</th>
                    <th className="py-2 pr-3">Linked Catalog Product</th>
                    <th className="py-2 pr-3">SKU & Price</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {listings.map((l) => (
                    <tr key={l._id}>
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900">
                          {l.seller?.businessName}
                        </div>
                        {l.seller && <StatusBadge value={l.seller.sellerCategory} />}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-900">{l.product?.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {l.product?.fairSlotProductId}
                        </div>
                        {linkingListingId === l._id && (
                          <div className="mt-2 flex items-center gap-2">
                            <select
                              value={targetProductId}
                              onChange={(e) => setTargetProductId(e.target.value)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            >
                              <option value="">Select shared product...</option>
                              {products.map((prod) => (
                                <option key={prod._id} value={prod._id}>
                                  {prod.brand} — {prod.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleLinkListing(l._id)}
                              className="rounded bg-indigo-600 px-2 py-1 text-white"
                            >
                              Save
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-semibold">₹{l.sellingPrice}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {l.sellerSku} (Stock: {l.stock})
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge value={l.approvalStatus} />
                      </td>
                      <td className="py-3">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleListingApproval(l._id, 'APPROVED')}
                            className="rounded bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                            title="Approve Listing"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleListingApproval(l._id, 'REJECTED')}
                            className="rounded bg-rose-600 p-1.5 text-white hover:bg-rose-700"
                            title="Reject Listing"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingListingId(linkingListingId === l._id ? null : l._id);
                              setTargetProductId(l.productId);
                            }}
                            className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-50"
                            title="Link to different shared product"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Campaigns */}
      {activeTab === 'campaigns' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Advertising Campaigns Review & Parameter Editor
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Only APPROVED campaigns with approved products & listings enter the Knapsack allocation pool.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Campaign & Seller</th>
                  <th className="py-2 pr-3">Proposed Spend</th>
                  <th className="py-2 pr-3">Expected Revenue</th>
                  <th className="py-2 pr-3">Ratio</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => (
                  <tr key={c._id}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900">{c.campaignName}</div>
                      <div className="text-slate-500">
                        {c.seller?.businessName} ({c.seller?.sellerCategory}) · {c.product?.name}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-semibold">
                      {editingCampaignId === c._id ? (
                        <input
                          type="number"
                          value={editValues.proposedSpend}
                          onChange={(e) =>
                            setEditValues({ ...editValues, proposedSpend: Number(e.target.value) })
                          }
                          className="w-24 rounded border border-slate-300 px-2 py-1"
                        />
                      ) : (
                        `₹${c.proposedSpend}`
                      )}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-emerald-700">
                      {editingCampaignId === c._id ? (
                        <input
                          type="number"
                          value={editValues.expectedRevenue}
                          onChange={(e) =>
                            setEditValues({
                              ...editValues,
                              expectedRevenue: Number(e.target.value),
                            })
                          }
                          className="w-24 rounded border border-slate-300 px-2 py-1"
                        />
                      ) : (
                        `₹${c.expectedRevenue}`
                      )}
                    </td>
                    <td className="py-3 pr-3 font-mono">
                      {(c.expectedRevenue / c.proposedSpend).toFixed(2)}x
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge value={c.status} />
                        {c.isSelectedInActiveRound && (
                          <StatusBadge value="SPONSORED" label="Active Slot" />
                        )}
                      </div>
                    </td>
                    <td className="py-3">
                      {editingCampaignId === c._id ? (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveCampaignEdit(c._id)}
                            className="rounded bg-indigo-600 px-2.5 py-1 font-medium text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCampaignId(null)}
                            className="rounded border border-slate-300 px-2.5 py-1"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCampaignApproval(c._id, 'APPROVED')}
                            className="rounded bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                            title="Approve Campaign"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCampaignApproval(c._id, 'REJECTED')}
                            className="rounded bg-rose-600 p-1.5 text-white hover:bg-rose-700"
                            title="Reject Campaign"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCampaignId(c._id);
                              setEditValues({
                                proposedSpend: c.proposedSpend,
                                expectedRevenue: c.expectedRevenue,
                                duration: c.duration,
                              });
                            }}
                            className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-50"
                            title="Edit Campaign Values"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
