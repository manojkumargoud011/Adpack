const test = require('node:test');
const assert = require('node:assert/strict');
const {
  generateBenchmarkDataset,
  benchmarkSingleCase,
  runBenchmarkSuite,
} = require('../src/algorithms');

test('Seeded dataset generation is 100% reproducible for the same seed and count', () => {
  const first = generateBenchmarkDataset(15, 42);
  const second = generateBenchmarkDataset(15, 42);
  const differentSeed = generateBenchmarkDataset(15, 99);

  assert.deepEqual(first, second);
  assert.notDeepEqual(first.campaigns, differentSeed.campaigns);
  assert.equal(first.campaigns.length, 15);
  assert.ok(first.budget > 0);
});

test('Benchmark records all required metrics and verifies mandatory example', () => {
  const report = runBenchmarkSuite({
    campaignCounts: [10, 20, 30],
    seed: 42,
    repetitions: 5,
    includeMandatoryExample: true,
  });

  assert.equal(report.results.length, 4);

  const mandatory = report.results[0];
  assert.equal(mandatory.campaignCount, 3);
  assert.equal(mandatory.budget, 10);
  assert.equal(mandatory.greedyRevenue, 10);
  assert.equal(mandatory.dpRevenue, 12);
  assert.equal(mandatory.revenueDifference, 2);
  assert.equal(mandatory.revenueImprovementPercent, 20);
  assert.equal(mandatory.greedyBudgetUtilizationPercent, 60);
  assert.equal(mandatory.dpBudgetUtilizationPercent, 100);

  for (const row of report.results) {
    assert.ok(row.dpRevenue >= row.greedyRevenue, 'DP must never achieve less revenue than Greedy');
    assert.ok(row.greedyCost <= row.budget, 'Greedy must not exceed budget');
    assert.ok(row.dpCost <= row.budget, 'DP must not exceed budget');
    assert.ok(row.greedyExecutionTimeMs >= 0);
    assert.ok(row.dpExecutionTimeMs >= 0);
  }
});

test('benchmarkSingleCase validates repetitions', () => {
  assert.throws(() => benchmarkSingleCase([], 10, { repetitions: 0 }), RangeError);
  assert.throws(() => benchmarkSingleCase([], 10, { repetitions: -3 }), RangeError);
});
