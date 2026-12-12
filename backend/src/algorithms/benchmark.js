const { performance } = require('node:perf_hooks');
const { solveKnapsackDP } = require('./knapsackDP');
const { solveGreedyAllocation } = require('./greedyAllocator');

const DEFAULT_SEED = 42;
const DEFAULT_CAMPAIGN_COUNTS = [10, 20, 30];
const DEFAULT_REPETITIONS = 10;

/**
 * Creates a deterministic pseudo-random number generator (Mulberry32)
 * so benchmark datasets are 100% reproducible given the same seed.
 *
 * @param {number} seed - Integer seed
 * @returns {() => number} Function returning deterministic floats in [0, 1)
 */
function createSeededRng(seed = DEFAULT_SEED) {
  let state = seed >>> 0;
  return function nextRandom() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a reproducible dataset of advertising campaigns and a tight
 * marketplace budget (~50% of total proposed spend) so both algorithms face
 * real trade-offs.
 *
 * @param {number} count - Number of campaigns to generate
 * @param {number} seed - Random seed for reproducibility
 * @returns {{ campaigns: Array<Object>, budget: number, seed: number }}
 */
function generateBenchmarkDataset(count, seed = DEFAULT_SEED) {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError('count must be a positive integer.');
  }

  // Derive a distinct deterministic state per (seed, count) pair
  const rng = createSeededRng(seed + count * 1009);
  const categories = ['NEW', 'SMALL', 'ESTABLISHED'];
  const campaigns = [];
  let totalCost = 0;

  for (let i = 0; i < count; i++) {
    // Integer cost between 150 and 1200 INR (in steps of 10 for clean budgets)
    const cost = (Math.floor(rng() * 106) + 15) * 10;
    // Realistic return multiplier between 1.3x and 2.8x cost
    const multiplier = 1.3 + rng() * 1.5;
    const expectedRevenue = Math.round(cost * multiplier);

    totalCost += cost;
    campaigns.push({
      id: `bench-${count}-${i + 1}`,
      name: `Benchmark Campaign ${i + 1}`,
      cost,
      expectedRevenue,
      sellerCategory: categories[Math.floor(rng() * categories.length)],
    });
  }

  // Set marketplace budget to ~50% of total campaign cost so not all fit
  const budget = Math.max(100, Math.round((totalCost * 0.5) / 10) * 10);

  return { campaigns, budget, seed };
}

/**
 * Measures average execution time of an allocator function across multiple
 * repetitions using Node's high-resolution performance.now() timer.
 *
 * @param {Function} allocatorFn
 * @param {Array<Object>} campaigns
 * @param {number} budget
 * @param {number} repetitions
 * @returns {{ lastResult: Object, averageTimeMs: number, minTimeMs: number, maxTimeMs: number }}
 */
function measureAllocator(allocatorFn, campaigns, budget, repetitions) {
  // Single warmup call to avoid cold-start JIT skew on the first iteration
  let lastResult = allocatorFn(campaigns, budget);

  const timings = [];
  for (let r = 0; r < repetitions; r++) {
    const start = performance.now();
    lastResult = allocatorFn(campaigns, budget);
    const end = performance.now();
    timings.push(end - start);
  }

  const sum = timings.reduce((acc, t) => acc + t, 0);
  const averageTimeMs = sum / repetitions;
  const minTimeMs = Math.min(...timings);
  const maxTimeMs = Math.max(...timings);

  return {
    lastResult,
    averageTimeMs: Number(averageTimeMs.toFixed(4)),
    minTimeMs: Number(minTimeMs.toFixed(4)),
    maxTimeMs: Number(maxTimeMs.toFixed(4)),
  };
}

/**
 * Benchmarks Greedy vs 0/1 Knapsack DP across a single dataset.
 *
 * @param {Array<Object>} campaigns
 * @param {number} budget
 * @param {Object} options
 * @returns {Object} Comparison metrics for this dataset
 */
function benchmarkSingleCase(campaigns, budget, options = {}) {
  const repetitions = options.repetitions ?? DEFAULT_REPETITIONS;
  const label = options.label ?? `${campaigns.length} campaigns`;

  if (!Number.isInteger(repetitions) || repetitions <= 0) {
    throw new RangeError('repetitions must be a positive integer.');
  }

  const greedyStats = measureAllocator(solveGreedyAllocation, campaigns, budget, repetitions);
  const dpStats = measureAllocator(solveKnapsackDP, campaigns, budget, repetitions);

  const greedyRes = greedyStats.lastResult;
  const dpRes = dpStats.lastResult;

  const revenueDifference = dpRes.totalExpectedRevenue - greedyRes.totalExpectedRevenue;
  const revenueImprovementPercent = greedyRes.totalExpectedRevenue === 0
    ? 0
    : Number(((revenueDifference / greedyRes.totalExpectedRevenue) * 100).toFixed(2));

  return {
    label,
    campaignCount: campaigns.length,
    budget,
    repetitions,
    greedyRevenue: greedyRes.totalExpectedRevenue,
    dpRevenue: dpRes.totalExpectedRevenue,
    greedyCost: greedyRes.totalCost,
    dpCost: dpRes.totalCost,
    greedySelectedCount: greedyRes.selectedCount,
    dpSelectedCount: dpRes.selectedCount,
    greedyExecutionTimeMs: greedyStats.averageTimeMs,
    dpExecutionTimeMs: dpStats.averageTimeMs,
    greedyMinTimeMs: greedyStats.minTimeMs,
    dpMinTimeMs: dpStats.minTimeMs,
    revenueDifference,
    revenueImprovementPercent,
    greedyBudgetUtilizationPercent: greedyRes.budgetUtilizationPercent,
    dpBudgetUtilizationPercent: dpRes.budgetUtilizationPercent,
    dpGuaranteedOptimal: dpRes.totalExpectedRevenue >= greedyRes.totalExpectedRevenue,
  };
}

/**
 * Runs the full benchmark suite across increasing campaign counts using
 * reproducible seeded datasets, plus the mandatory correctness counterexample.
 *
 * @param {Object} config
 * @param {Array<number>} [config.campaignCounts=[10, 20, 30]]
 * @param {number} [config.seed=42]
 * @param {number} [config.repetitions=10]
 * @param {boolean} [config.includeMandatoryExample=true]
 * @returns {Object} Complete benchmark report
 */
function runBenchmarkSuite(config = {}) {
  const campaignCounts = config.campaignCounts ?? DEFAULT_CAMPAIGN_COUNTS;
  const seed = config.seed ?? DEFAULT_SEED;
  const repetitions = config.repetitions ?? DEFAULT_REPETITIONS;
  const includeMandatoryExample = config.includeMandatoryExample ?? true;

  if (!Array.isArray(campaignCounts) || campaignCounts.length === 0) {
    throw new TypeError('campaignCounts must be a non-empty array of positive integers.');
  }

  const results = [];

  if (includeMandatoryExample) {
    const mandatoryCampaigns = [
      { id: 'A', name: 'Campaign A', cost: 6, expectedRevenue: 10 },
      { id: 'B', name: 'Campaign B', cost: 5, expectedRevenue: 6 },
      { id: 'C', name: 'Campaign C', cost: 5, expectedRevenue: 6 },
    ];
    results.push(
      benchmarkSingleCase(mandatoryCampaigns, 10, {
        repetitions,
        label: 'Mandatory Counterexample (n=3, W=10)',
      })
    );
  }

  for (const count of campaignCounts) {
    const { campaigns, budget } = generateBenchmarkDataset(count, seed);
    results.push(
      benchmarkSingleCase(campaigns, budget, {
        repetitions,
        label: `Seeded Dataset (n=${count})`,
      })
    );
  }

  return {
    generatedAt: new Date().toISOString(),
    seed,
    repetitions,
    timingMethod: 'performance.now() average over repetitions (after 1 warmup run)',
    results,
  };
}

module.exports = {
  DEFAULT_SEED,
  DEFAULT_CAMPAIGN_COUNTS,
  DEFAULT_REPETITIONS,
  createSeededRng,
  generateBenchmarkDataset,
  benchmarkSingleCase,
  runBenchmarkSuite,
};
