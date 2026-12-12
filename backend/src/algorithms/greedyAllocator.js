const { performance } = require('node:perf_hooks');
const { prepareAllocationInputs, buildAllocationResult } = require('./validation');

/**
 * Solves the marketplace visibility allocation problem using a Greedy baseline.
 *
 * Strategy:
 *   1. Compute revenueRatio = expectedRevenue / cost for each valid campaign.
 *   2. Sort campaigns in descending order of revenueRatio.
 *      (Tie-breakers: higher expectedRevenue, then lower cost, then original index.)
 *   3. Greedily select each campaign if it fits within remainingBudget.
 *
 * Complexity:
 *   - Sorting:   O(n log n)
 *   - Selection: O(n)
 *   - Overall:   O(n log n) time, O(n) auxiliary space
 *
 * Note: Greedy is fast but NOT guaranteed to find the optimal integer 0/1 Knapsack
 * solution because it cannot look ahead to pack smaller items that fill budget gaps better.
 *
 * @param {Array<Object>} campaigns - List of campaign objects ({ id, name, cost, expectedRevenue })
 * @param {number} budget - Total marketplace advertising budget (non-negative integer)
 * @returns {Object} Greedy allocation result with selected campaigns and metrics
 */
function solveGreedyAllocation(campaigns, budget) {
  const startTime = performance.now();

  const { validCampaigns, excludedCampaigns } = prepareAllocationInputs(campaigns, budget);

  if (validCampaigns.length === 0 || budget === 0) {
    const endTime = performance.now();
    return buildAllocationResult({
      algorithm: 'Greedy (Revenue/Cost Ratio)',
      budget,
      selectedCampaigns: [],
      excludedCampaigns,
      executionTimeMs: endTime - startTime,
    });
  }

  // Step 1: Attach revenue-to-cost ratio to a shallow copy so input is never mutated
  const rankedCampaigns = validCampaigns.map((campaign) => ({
    ...campaign,
    revenueRatio: Number((campaign.expectedRevenue / campaign.cost).toFixed(4)),
  }));

  // Step 2: Sort in descending order of revenueRatio
  rankedCampaigns.sort((a, b) => {
    const ratioA = a.expectedRevenue / a.cost;
    const ratioB = b.expectedRevenue / b.cost;
    if (ratioB !== ratioA) {
      return ratioB - ratioA;
    }
    if (b.expectedRevenue !== a.expectedRevenue) {
      return b.expectedRevenue - a.expectedRevenue;
    }
    if (a.cost !== b.cost) {
      return a.cost - b.cost;
    }
    return a.originalIndex - b.originalIndex;
  });

  // Step 3: Greedily pick campaigns while budget permits
  const selectedCampaigns = [];
  let remainingBudget = budget;

  for (const campaign of rankedCampaigns) {
    if (campaign.cost <= remainingBudget) {
      selectedCampaigns.push(campaign);
      remainingBudget -= campaign.cost;
    }
  }

  const endTime = performance.now();

  return buildAllocationResult({
    algorithm: 'Greedy (Revenue/Cost Ratio)',
    budget,
    selectedCampaigns,
    excludedCampaigns,
    executionTimeMs: endTime - startTime,
  });
}

module.exports = {
  solveGreedyAllocation,
};
