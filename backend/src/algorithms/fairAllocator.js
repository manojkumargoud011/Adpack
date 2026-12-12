const { performance } = require('node:perf_hooks');
const { prepareAllocationInputs, buildAllocationResult } = require('./validation');
const { solveKnapsackDP } = require('./knapsackDP');

const DEFAULT_CATEGORY_BONUSES = {
  NEW: 3,
  SMALL: 2,
  ESTABLISHED: 0,
};

const DEFAULT_REVENUE_RETENTION_THRESHOLD = 0.9;
const DEFAULT_EXPOSURE_WEIGHT = 2;
const MAX_EXPLORED_STATES = 500000;

/**
 * Computes per-campaign fairness points from seller category and historical exposure.
 * IMPORTANT: Fairness points are NOT currency or revenue—they are strictly
 * a prioritization metric for underrepresented or low-exposure sellers.
 *
 * @param {Array<Object>} campaigns
 * @param {Object} categoryBonuses
 * @param {number} exposureWeight
 * @returns {Array<Object>} Campaigns enriched with fairness breakdown
 */
function attachFairnessScores(campaigns, categoryBonuses, exposureWeight) {
  const exposures = campaigns.map((c) =>
    typeof c.historicalExposure === 'number' && Number.isFinite(c.historicalExposure) && c.historicalExposure >= 0
      ? c.historicalExposure
      : 0
  );

  const minExposure = exposures.length > 0 ? Math.min(...exposures) : 0;
  const maxExposure = exposures.length > 0 ? Math.max(...exposures) : 0;
  const exposureRange = maxExposure - minExposure;

  return campaigns.map((campaign, idx) => {
    const category = (campaign.sellerCategory || 'ESTABLISHED').toUpperCase();
    const categoryBonus = categoryBonuses[category] ?? 0;
    const historicalExposure = exposures[idx];

    // Sellers with less historical exposure get up to +exposureWeight bonus points.
    // If all sellers have identical exposure, exposureBonus is 0 for everyone.
    const exposureBonus = exposureRange > 0
      ? Number((((maxExposure - historicalExposure) / exposureRange) * exposureWeight).toFixed(2))
      : 0;

    const fairnessPoints = Number((categoryBonus + exposureBonus).toFixed(2));

    return {
      ...campaign,
      sellerCategory: category,
      historicalExposure,
      categoryBonus,
      exposureBonus,
      fairnessPoints,
    };
  });
}

/**
 * FairSlot Fair Allocation Mode (Optional Extension).
 *
 * Step 1: Run mandatory standard 0/1 Knapsack DP to find Rmax.
 * Step 2: Compute minimum acceptable revenue = Rmax * revenueRetentionThreshold.
 * Step 3: Evaluate feasible combinations (totalCost <= budget AND totalRevenue >= minimumRevenue)
 *         using branch-and-bound search to maximize total fairness score, breaking ties by
 *         higher expected revenue and lower cost.
 * Step 4: If no combination improves fairness or search constraints cannot be met, fall back
 *         to the standard DP allocation with a clear explanation.
 *
 * Complexity & Limitations:
 * - Worst-case time complexity of subset search is O(2^n) after the O(n * W) standard DP pass.
 * - Suffix upper-bound pruning makes it fast for typical approved campaign pools (n <= 22).
 * - Guarded by MAX_EXPLORED_STATES to prevent server timeouts on very large campaign pools.
 *
 * @param {Array<Object>} campaigns
 * @param {number} budget
 * @param {Object} options
 * @returns {Object} Fair allocation result + comparison metrics against standard DP
 */
function solveFairAllocation(campaigns, budget, options = {}) {
  const startTime = performance.now();

  const threshold = options.revenueRetentionThreshold ?? DEFAULT_REVENUE_RETENTION_THRESHOLD;
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    throw new RangeError('revenueRetentionThreshold must be a number in (0, 1].');
  }

  const categoryBonuses = {
    ...DEFAULT_CATEGORY_BONUSES,
    ...(options.categoryBonuses || {}),
  };
  const exposureWeight = options.exposureWeight ?? DEFAULT_EXPOSURE_WEIGHT;

  // Step 1: Standard 0/1 Knapsack DP (untouched mandatory baseline)
  const standardDpResult = solveKnapsackDP(campaigns, budget);
  const { validCampaigns, excludedCampaigns } = prepareAllocationInputs(campaigns, budget);

  const maxPossibleRevenue = standardDpResult.totalExpectedRevenue;
  const minimumRequiredRevenue = Number((maxPossibleRevenue * threshold).toFixed(2));

  if (validCampaigns.length === 0 || budget === 0 || maxPossibleRevenue === 0) {
    const endTime = performance.now();
    return buildAllocationResult({
      algorithm: 'FairSlot Fair Allocation Mode',
      budget,
      selectedCampaigns: standardDpResult.selectedCampaigns,
      excludedCampaigns,
      executionTimeMs: endTime - startTime,
      extra: {
        standardDpRevenue: maxPossibleRevenue,
        fairAllocationRevenue: maxPossibleRevenue,
        revenueRetentionThreshold: threshold,
        minimumRequiredRevenue,
        revenueRetainedPercent: maxPossibleRevenue === 0 ? 100 : 0,
        fairnessScore: 0,
        standardDpFairnessScore: 0,
        usedFallback: true,
        fallbackReason: 'Empty campaign pool, zero budget, or zero achievable revenue; falling back to Standard DP.',
        categoryBonuses,
        exposureWeight,
      },
    });
  }

  const enriched = attachFairnessScores(validCampaigns, categoryBonuses, exposureWeight);
  const n = enriched.length;

  // Compute standard DP's fairness score for comparison
  const dpSelectedIds = new Set(standardDpResult.selectedCampaigns.map((c) => c.id));
  const standardDpEnrichedSelection = enriched.filter((c) => dpSelectedIds.has(c.id));
  const standardDpFairnessScore = Number(
    standardDpEnrichedSelection.reduce((sum, c) => sum + c.fairnessPoints, 0).toFixed(2)
  );

  // Suffix upper bounds for Branch-and-Bound pruning
  const suffixMaxRevenue = new Array(n + 1).fill(0);
  const suffixMaxFairness = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    suffixMaxRevenue[i] = suffixMaxRevenue[i + 1] + enriched[i].expectedRevenue;
    suffixMaxFairness[i] = Number((suffixMaxFairness[i + 1] + enriched[i].fairnessPoints).toFixed(4));
  }

  let bestSubsetIndices = null;
  let bestFairness = -1;
  let bestRevenue = -1;
  let bestCost = Infinity;
  let exploredStates = 0;
  let searchTruncated = false;

  const currentIndices = [];

  function search(index, currentCost, currentRevenue, currentFairness) {
    if (exploredStates >= MAX_EXPLORED_STATES) {
      searchTruncated = true;
      return;
    }
    exploredStates += 1;

    // Prune if budget exceeded
    if (currentCost > budget) {
      return;
    }

    // Prune if even taking all remaining campaigns cannot reach minimumRequiredRevenue
    if (currentRevenue + suffixMaxRevenue[index] < minimumRequiredRevenue) {
      return;
    }

    // Prune if even taking all remaining campaigns cannot beat bestFairness
    if (currentFairness + suffixMaxFairness[index] < bestFairness - 1e-9) {
      return;
    }

    if (index === n) {
      if (currentRevenue >= minimumRequiredRevenue) {
        const roundedFairness = Number(currentFairness.toFixed(2));
        const isBetterFairness = roundedFairness > bestFairness;
        const isTieFairnessBetterRev =
          Math.abs(roundedFairness - bestFairness) < 1e-9 && currentRevenue > bestRevenue;
        const isTieBothLowerCost =
          Math.abs(roundedFairness - bestFairness) < 1e-9 &&
          currentRevenue === bestRevenue &&
          currentCost < bestCost;

        if (isBetterFairness || isTieFairnessBetterRev || isTieBothLowerCost) {
          bestFairness = roundedFairness;
          bestRevenue = currentRevenue;
          bestCost = currentCost;
          bestSubsetIndices = [...currentIndices];
        }
      }
      return;
    }

    const item = enriched[index];

    // Branch 1: Include item (if it fits)
    if (currentCost + item.cost <= budget) {
      currentIndices.push(index);
      search(
        index + 1,
        currentCost + item.cost,
        currentRevenue + item.expectedRevenue,
        currentFairness + item.fairnessPoints
      );
      currentIndices.pop();
    }

    // Branch 2: Exclude item
    search(index + 1, currentCost, currentRevenue, currentFairness);
  }

  search(0, 0, 0, 0);

  // Fallback check: if no valid combination found (e.g., search truncated before finding one)
  // or if no combination beats/matches standard DP safely.
  let finalSelected = [];
  let usedFallback = false;
  let fallbackReason = null;

  if (!bestSubsetIndices) {
    finalSelected = standardDpEnrichedSelection;
    usedFallback = true;
    fallbackReason = searchTruncated
      ? 'Search limit reached before finding a feasible fairer combination; fell back to Standard DP.'
      : 'No eligible combination satisfied all fairness constraints; fell back to Standard DP.';
  } else if (bestFairness <= standardDpFairnessScore && bestRevenue <= maxPossibleRevenue) {
    // If fairness could not be improved beyond Standard DP within the threshold,
    // use Standard DP cleanly and note it.
    finalSelected = standardDpEnrichedSelection;
    usedFallback = true;
    fallbackReason =
      'No feasible combination within the revenue threshold improved fairness over Standard DP; Standard DP allocation retained.';
  } else {
    finalSelected = bestSubsetIndices.map((idx) => enriched[idx]);
  }

  const endTime = performance.now();
  const fairAllocationRevenue = finalSelected.reduce((sum, c) => sum + c.expectedRevenue, 0);
  const fairnessScore = Number(
    finalSelected.reduce((sum, c) => sum + c.fairnessPoints, 0).toFixed(2)
  );
  const revenueRetainedPercent = maxPossibleRevenue === 0
    ? 100
    : Number(((fairAllocationRevenue / maxPossibleRevenue) * 100).toFixed(2));

  return buildAllocationResult({
    algorithm: 'FairSlot Fair Allocation Mode',
    budget,
    selectedCampaigns: finalSelected,
    excludedCampaigns,
    executionTimeMs: endTime - startTime,
    extra: {
      standardDpRevenue: maxPossibleRevenue,
      fairAllocationRevenue,
      revenueRetentionThreshold: threshold,
      minimumRequiredRevenue,
      revenueRetainedPercent,
      fairnessScore,
      standardDpFairnessScore,
      fairnessGain: Number((fairnessScore - standardDpFairnessScore).toFixed(2)),
      usedFallback,
      fallbackReason,
      exploredStates,
      searchTruncated,
      categoryBonuses,
      exposureWeight,
      standardDpSelectedIds: standardDpResult.selectedCampaigns.map((c) => c.id),
    },
  });
}

module.exports = {
  DEFAULT_CATEGORY_BONUSES,
  DEFAULT_REVENUE_RETENTION_THRESHOLD,
  DEFAULT_EXPOSURE_WEIGHT,
  attachFairnessScores,
  solveFairAllocation,
};
