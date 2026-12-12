const { performance } = require('node:perf_hooks');
const { prepareAllocationInputs, buildAllocationResult } = require('./validation');

/**
 * Solves the FairSlot marketplace visibility allocation problem using
 * 0/1 Knapsack Dynamic Programming (full 2D table for clarity & reconstruction).
 *
 * Mathematical formulation:
 *   n = number of valid campaigns
 *   W = total marketplace advertising budget (integer units)
 *   dp[i][w] = maximum expected revenue using the first i campaigns
 *              with a budget capacity of w
 *
 * Recurrence:
 *   - If cost[i - 1] > w:
 *       dp[i][w] = dp[i - 1][w]
 *   - Else:
 *       dp[i][w] = max(
 *         dp[i - 1][w],
 *         revenue[i - 1] + dp[i - 1][w - cost[i - 1]]
 *       )
 *
 * Complexity:
 *   - Time:  O(n * W)
 *   - Space: O(n * W) for the full 2D table (enables backtracking reconstruction).
 *   (Note: Space can be optimized to O(W) with a 1D array iterated backwards,
 *    but a 2D table is intentionally used here so campaign reconstruction is
 *    transparent and easy to inspect.)
 *
 * @param {Array<Object>} campaigns - List of campaign objects ({ id, name, cost, expectedRevenue })
 * @param {number} budget - Total marketplace advertising budget (non-negative integer)
 * @returns {Object} Optimal allocation result with selected campaigns and metrics
 */
function solveKnapsackDP(campaigns, budget) {
  const startTime = performance.now();

  const { validCampaigns, excludedCampaigns } = prepareAllocationInputs(campaigns, budget);
  const n = validCampaigns.length;
  const W = budget;

  // Handle empty input or zero budget immediately
  if (n === 0 || W === 0) {
    const endTime = performance.now();
    return buildAllocationResult({
      algorithm: '0/1 Knapsack DP',
      budget: W,
      selectedCampaigns: [],
      excludedCampaigns,
      executionTimeMs: endTime - startTime,
      extra: {
        dpTableDimensions: { rows: n + 1, cols: W + 1 },
      },
    });
  }

  // Build (n + 1) x (W + 1) DP table initialized with 0
  // Row 0 represents 0 campaigns; Column 0 represents 0 budget.
  const dp = Array.from({ length: n + 1 }, () => new Array(W + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const campaign = validCampaigns[i - 1];
    const cost = campaign.cost;
    const revenue = campaign.expectedRevenue;

    for (let w = 0; w <= W; w++) {
      if (cost > w) {
        // Cannot afford this campaign under capacity w
        dp[i][w] = dp[i - 1][w];
      } else {
        // Choose the better option: exclude vs include this campaign
        const excludeRevenue = dp[i - 1][w];
        const includeRevenue = revenue + dp[i - 1][w - cost];
        dp[i][w] = Math.max(excludeRevenue, includeRevenue);
      }
    }
  }

  // Reconstruct the selected campaigns by walking backwards through the DP table
  const selectedCampaigns = [];
  let remainingCapacity = W;

  for (let i = n; i >= 1; i--) {
    // If dp[i][remainingCapacity] differs from dp[i - 1][remainingCapacity],
    // campaign (i - 1) was included in the optimal solution.
    if (dp[i][remainingCapacity] !== dp[i - 1][remainingCapacity]) {
      const chosen = validCampaigns[i - 1];
      selectedCampaigns.push(chosen);
      remainingCapacity -= chosen.cost;
    }
  }

  // Reverse so selected campaigns follow their original submission order
  selectedCampaigns.reverse();

  const endTime = performance.now();

  return buildAllocationResult({
    algorithm: '0/1 Knapsack DP',
    budget: W,
    selectedCampaigns,
    excludedCampaigns,
    executionTimeMs: endTime - startTime,
    extra: {
      dpTableDimensions: { rows: n + 1, cols: W + 1 },
      maxAchievableRevenue: dp[n][W],
    },
  });
}

module.exports = {
  solveKnapsackDP,
};
