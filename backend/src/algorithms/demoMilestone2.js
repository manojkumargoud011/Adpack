const { runBenchmarkSuite } = require('./benchmark');

console.log('====================================================================');
console.log('FairSlot Milestone 2: Greedy vs 0/1 Knapsack DP Benchmark Suite');
console.log('====================================================================');

const report = runBenchmarkSuite({
  campaignCounts: [10, 20, 30],
  seed: 42,
  repetitions: 10,
  includeMandatoryExample: true,
});

console.log(`Seed          : ${report.seed}`);
console.log(`Repetitions   : ${report.repetitions} per dataset`);
console.log(`Timing Method : ${report.timingMethod}\n`);

const tableRows = report.results.map((row) => ({
  Case: row.label,
  Campaigns: row.campaignCount,
  Budget: row.budget,
  'Greedy Rev': row.greedyRevenue,
  'DP Rev': row.dpRevenue,
  'Rev Diff': `+${row.revenueDifference}`,
  'DP Gain %': `${row.revenueImprovementPercent}%`,
  'Greedy Util %': `${row.greedyBudgetUtilizationPercent}%`,
  'DP Util %': `${row.dpBudgetUtilizationPercent}%`,
  'Greedy Avg (ms)': row.greedyExecutionTimeMs,
  'DP Avg (ms)': row.dpExecutionTimeMs,
}));

console.table(tableRows);
