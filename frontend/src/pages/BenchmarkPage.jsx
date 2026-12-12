import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Play, Info } from 'lucide-react';
import { api } from '../services/api';

export default function BenchmarkPage() {
  const [seed, setSeed] = useState(42);
  const [repetitions, setRepetitions] = useState(10);
  const [countsText, setCountsText] = useState('10, 20, 30');
  const [report, setReport] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  async function executeBenchmark(customConfig = null) {
    setRunning(true);
    setError('');
    try {
      const counts = (customConfig?.countsText || countsText)
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);

      const data = await api.runBenchmark({
        campaignCounts: counts.length > 0 ? counts : [10, 20, 30],
        seed: Number(customConfig?.seed ?? seed),
        repetitions: Number(customConfig?.repetitions ?? repetitions),
        includeMandatoryExample: true,
      });
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    async function init() {
      try {
        const existing = await api.getBenchmarkResults();
        if (existing && existing.length > 0) {
          setReport(existing[0]);
        } else {
          await executeBenchmark();
        }
      } catch (err) {
        setError(err.message);
      }
    }
    init();
  }, []);

  const mandatoryRow = report?.results?.[0] || null;
  const chartRows = (report?.results || []).map((row) => ({
    name: row.campaignCount === 3 ? 'Counterexample (n=3)' : `n=${row.campaignCount}`,
    GreedyRevenue: row.greedyRevenue,
    DpRevenue: row.dpRevenue,
    GreedyTimeMs: row.greedyExecutionTimeMs,
    DpTimeMs: row.dpExecutionTimeMs,
  }));

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Algorithm Benchmarking: Greedy vs 0/1 Knapsack DP
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Live backend execution measurements using Node.js <code>performance.now()</code> on reproducible seeded datasets.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeBenchmark();
          }}
          className="mt-5 flex flex-wrap items-end gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Campaign Counts (comma-separated)
            </label>
            <input
              type="text"
              value={countsText}
              onChange={(e) => setCountsText(e.target.value)}
              className="mt-1 w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Random Seed</label>
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Repetitions</label>
            <input
              type="number"
              min="1"
              max="50"
              value={repetitions}
              onChange={(e) => setRepetitions(e.target.value)}
              className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {running ? 'Running Benchmark...' : 'Run Live Benchmark'}
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Mandatory Counterexample Explanation Card */}
      {mandatoryRow && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-6">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
            <div className="space-y-2 text-sm">
              <h2 className="font-bold text-indigo-950">
                Why Greedy Fails on 0/1 Knapsack: Mandatory Correctness Proof (Budget = 10)
              </h2>
              <p className="text-indigo-900">
                Campaigns: <strong>A</strong> (Cost 6, Rev 10, Ratio 1.67) ·{' '}
                <strong>B</strong> (Cost 5, Rev 6, Ratio 1.20) ·{' '}
                <strong>C</strong> (Cost 5, Rev 6, Ratio 1.20).
              </p>
              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                <div className="rounded-xl bg-white p-3 border border-indigo-100">
                  <div className="text-xs text-slate-500">Greedy Result</div>
                  <div className="text-lg font-bold text-slate-900">
                    Rev {mandatoryRow.greedyRevenue} ({mandatoryRow.greedyBudgetUtilizationPercent}% budget)
                  </div>
                  <div className="text-xs text-slate-600">Picks A only; 4 units wasted.</div>
                </div>
                <div className="rounded-xl bg-white p-3 border border-indigo-200">
                  <div className="text-xs text-slate-500">0/1 Knapsack DP Result</div>
                  <div className="text-lg font-bold text-indigo-700">
                    Rev {mandatoryRow.dpRevenue} ({mandatoryRow.dpBudgetUtilizationPercent}% budget)
                  </div>
                  <div className="text-xs text-slate-600">Picks B + C for 100% capacity.</div>
                </div>
                <div className="rounded-xl bg-white p-3 border border-emerald-200">
                  <div className="text-xs text-slate-500">DP Improvement</div>
                  <div className="text-lg font-bold text-emerald-700">
                    +{mandatoryRow.revenueDifference} (+{mandatoryRow.revenueImprovementPercent}%)
                  </div>
                  <div className="text-xs text-slate-600">Guaranteed global optimum.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      {report && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Expected Revenue Comparison (₹)
              </h3>
              <p className="text-xs text-slate-500">
                DP matches or outperforms Greedy across every dataset.
              </p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="GreedyRevenue" name="Greedy Revenue" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="DpRevenue" name="0/1 Knapsack DP Revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Average Execution Time (ms)
              </h3>
              <p className="text-xs text-slate-500">
                Greedy stays O(n log n) while DP scales as O(n × W).
              </p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="GreedyTimeMs" name="Greedy (ms)" stroke="#64748b" strokeWidth={2} />
                    <Line type="monotone" dataKey="DpTimeMs" name="0/1 Knapsack DP (ms)" stroke="#4f46e5" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Results Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Measured Benchmark Results (Seed: {report.seed} · {report.repetitions} repetitions)
              </h3>
              <span className="text-xs text-slate-500">{report.timingMethod}</span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Dataset</th>
                    <th className="py-2 pr-3">Budget (W)</th>
                    <th className="py-2 pr-3">Greedy Rev</th>
                    <th className="py-2 pr-3">DP Rev</th>
                    <th className="py-2 pr-3">Rev Diff</th>
                    <th className="py-2 pr-3">Greedy Util</th>
                    <th className="py-2 pr-3">DP Util</th>
                    <th className="py-2 pr-3">Greedy Avg (ms)</th>
                    <th className="py-2">DP Avg (ms)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.results.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{row.label}</td>
                      <td className="py-2.5 pr-3">₹{row.budget}</td>
                      <td className="py-2.5 pr-3">₹{row.greedyRevenue}</td>
                      <td className="py-2.5 pr-3 font-semibold text-indigo-700">₹{row.dpRevenue}</td>
                      <td className="py-2.5 pr-3 text-emerald-700 font-medium">
                        +{row.revenueDifference} ({row.revenueImprovementPercent}%)
                      </td>
                      <td className="py-2.5 pr-3">{row.greedyBudgetUtilizationPercent}%</td>
                      <td className="py-2.5 pr-3">{row.dpBudgetUtilizationPercent}%</td>
                      <td className="py-2.5 pr-3 font-mono">{row.greedyExecutionTimeMs}</td>
                      <td className="py-2.5 font-mono font-semibold">{row.dpExecutionTimeMs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
