import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Scale, Eye, Info } from 'lucide-react';
import { api } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function FairnessAnalyticsPage() {
  const [settings, setSettings] = useState({
    marketplaceBudget: 5000,
    revenueRetentionThreshold: 0.9,
    categoryBonuses: { NEW: 3, SMALL: 2, ESTABLISHED: 0 },
  });
  const [dpResult, setDpResult] = useState(null);
  const [fairResult, setFairResult] = useState(null);
  const [exposure, setExposure] = useState(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadInitial() {
    try {
      const [cfg, exp] = await Promise.all([
        api.getSettings(),
        api.getExposureSummary(),
      ]);
      setSettings(cfg);
      setExposure(exp);
      await runFairComparison(cfg);
    } catch (err) {
      setError(err.message);
    }
  }

  async function runFairComparison(cfgOverride = null, activate = false) {
    setRunning(true);
    setError('');
    try {
      const cfg = cfgOverride || settings;
      const dpRes = await api.runDpAllocation({
        budget: Number(cfg.marketplaceBudget),
        activateRound: false,
      });
      const fairRes = await api.runFairAllocation({
        budget: Number(cfg.marketplaceBudget),
        revenueRetentionThreshold: Number(cfg.revenueRetentionThreshold),
        categoryBonuses: cfg.categoryBonuses,
        activateRound: activate,
      });
      setDpResult(dpRes.result);
      setFairResult(fairRes.result);
      if (activate) {
        setMessage('FairSlot Fair Allocation Mode activated on the Customer Marketplace.');
      }
      const exp = await api.getExposureSummary();
      setExposure(exp);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  async function handleSimulateDeliveryRound() {
    if (!fairResult?.selectedCampaigns?.length) return;
    setError('');
    try {
      for (const camp of fairResult.selectedCampaigns) {
        await api.recordExposure({ campaignId: camp.id, impressions: 300 });
      }
      setMessage(
        `Recorded +300 simulated impressions for each of the ${fairResult.selectedCampaigns.length} selected campaigns.`
      );
      const exp = await api.getExposureSummary();
      setExposure(exp);
    } catch (err) {
      setError(err.message);
    }
  }

  // Exposure distribution before vs projected after current Fair selection
  const categoryExposureChart = (exposure?.categoryDistribution || []).map((row) => {
    const projectedBoost = (fairResult?.selectedCampaigns || [])
      .filter((c) => c.sellerCategory === row.category)
      .length * 300;
    return {
      category: row.category,
      CurrentImpressions: row.impressions,
      AfterNextDeliveryRound: row.impressions + projectedBoost,
    };
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <Scale className="mt-1 h-6 w-6 text-teal-600 shrink-0" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              FairSlot Fair Allocation Mode & Exposure Analytics
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Optional constrained optimization extension: retains at least{' '}
              <strong>{Math.round(settings.revenueRetentionThreshold * 100)}%</strong> of Standard 0/1 Knapsack DP revenue while prioritizing NEW, SMALL, and low-exposure sellers.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="mt-5 grid gap-4 sm:grid-cols-5 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Budget Capacity (₹)
            </label>
            <input
              type="number"
              min="0"
              value={settings.marketplaceBudget}
              onChange={(e) =>
                setSettings({ ...settings, marketplaceBudget: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Revenue Retention ({Math.round(settings.revenueRetentionThreshold * 100)}%)
            </label>
            <input
              type="range"
              min="0.7"
              max="1"
              step="0.05"
              value={settings.revenueRetentionThreshold}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  revenueRetentionThreshold: Number(e.target.value),
                })
              }
              className="mt-2 w-full accent-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">NEW Seller Bonus</label>
            <input
              type="number"
              min="0"
              value={settings.categoryBonuses?.NEW ?? 3}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  categoryBonuses: { ...settings.categoryBonuses, NEW: Number(e.target.value) },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">SMALL Seller Bonus</label>
            <input
              type="number"
              min="0"
              value={settings.categoryBonuses?.SMALL ?? 2}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  categoryBonuses: { ...settings.categoryBonuses, SMALL: Number(e.target.value) },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={running}
            onClick={() => runFairComparison(settings, true)}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {running ? 'Computing...' : 'Run & Activate Fair Mode'}
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Comparison Cards */}
      {fairResult && dpResult && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Standard DP Revenue (Rmax)</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              ₹{fairResult.standardDpRevenue}
            </div>
            <div className="text-xs text-slate-500">
              Min threshold: ₹{fairResult.minimumRequiredRevenue}
            </div>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4">
            <div className="text-xs text-teal-800">Fair Allocation Revenue</div>
            <div className="mt-1 text-2xl font-bold text-teal-700">
              ₹{fairResult.fairAllocationRevenue}
            </div>
            <div className="text-xs text-teal-700">
              Retained: <strong>{fairResult.revenueRetainedPercent}%</strong> of Rmax
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Fairness Score (Points, NOT ₹)</div>
            <div className="mt-1 text-2xl font-bold text-indigo-600">
              {fairResult.fairnessScore}
            </div>
            <div className="text-xs text-slate-500">
              Standard DP score: {fairResult.standardDpFairnessScore}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Selected Campaigns</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {fairResult.selectedCount}
            </div>
            <div className="text-xs text-slate-500">
              Spend: ₹{fairResult.totalCost} / ₹{fairResult.budget}
            </div>
          </div>
        </div>
      )}

      {fairResult?.usedFallback && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Fallback Activated:</strong> {fairResult.fallbackReason}
          </span>
        </div>
      )}

      {/* Selected Campaigns Breakdown + Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        {fairResult && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Selected Sellers & Fairness Breakdown
              </h2>
              <button
                type="button"
                onClick={handleSimulateDeliveryRound}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                <Eye className="h-3.5 w-3.5" />
                Simulate Delivery (+300 imp each)
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {fairResult.selectedCampaigns.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <StatusBadge value={c.sellerCategory} />
                    </div>
                    <div className="mt-1 text-slate-500">
                      Seller: {c.businessName || c.sellerName} · Prev Exposure:{' '}
                      {c.historicalExposure} imp
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-slate-900">
                      Spend ₹{c.cost} · Rev ₹{c.expectedRevenue}
                    </div>
                    <div className="text-teal-700 font-medium">
                      Fairness: +{c.fairnessPoints} pts (Cat +{c.categoryBonus}, Exp +{c.exposureBonus})
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Visibility Distribution by Seller Category
          </h2>
          <p className="text-xs text-slate-500">
            Current recorded impressions vs projected after delivering the Fair allocation round.
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryExposureChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="CurrentImpressions" name="Before (Current)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="AfterNextDeliveryRound" name="After Fair Delivery" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
