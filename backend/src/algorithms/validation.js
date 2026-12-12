/**
 * Shared validation and summary helpers for FairSlot allocation algorithms.
 *
 * All currency values (budget, campaign cost, expected revenue) are treated
 * as integer currency units (e.g., INR rupees or paise if scaled by 100).
 * Keeping amounts as integers is required because 0/1 Knapsack DP indexes
 * the DP table by budget capacity w = 0..W.
 */

/**
 * Validates the marketplace budget and separates valid campaigns from
 * invalid ones (e.g., zero/negative/non-integer cost or negative revenue).
 *
 * @param {Array<Object>} campaigns
 * @param {number} budget
 * @returns {{ validCampaigns: Array<Object>, excludedCampaigns: Array<Object> }}
 */
function prepareAllocationInputs(campaigns, budget) {
  if (!Array.isArray(campaigns)) {
    throw new TypeError('campaigns must be an array.');
  }

  if (typeof budget !== 'number' || !Number.isFinite(budget) || !Number.isInteger(budget) || budget < 0) {
    throw new RangeError('budget must be a non-negative integer.');
  }

  const validCampaigns = [];
  const excludedCampaigns = [];

  for (let i = 0; i < campaigns.length; i++) {
    const campaign = campaigns[i];

    if (!campaign || typeof campaign !== 'object') {
      excludedCampaigns.push({
        originalIndex: i,
        campaign,
        reason: 'Campaign entry is not a valid object.',
      });
      continue;
    }

    const cost = campaign.cost;
    const revenue = campaign.expectedRevenue;

    if (typeof cost !== 'number' || !Number.isFinite(cost) || !Number.isInteger(cost) || cost <= 0) {
      excludedCampaigns.push({
        ...campaign,
        originalIndex: i,
        reason: 'Invalid cost: campaign cost must be a positive integer.',
      });
      continue;
    }

    if (typeof revenue !== 'number' || !Number.isFinite(revenue) || revenue < 0) {
      excludedCampaigns.push({
        ...campaign,
        originalIndex: i,
        reason: 'Invalid expectedRevenue: must be a non-negative finite number.',
      });
      continue;
    }

    validCampaigns.push({
      ...campaign,
      id: campaign.id ?? campaign._id ?? `campaign-${i}`,
      name: campaign.name ?? campaign.campaignName ?? `Campaign ${i + 1}`,
      cost,
      expectedRevenue: revenue,
      originalIndex: i,
    });
  }

  return { validCampaigns, excludedCampaigns };
}

/**
 * Formats the standard output object returned by every allocation algorithm.
 *
 * @param {Object} params
 * @returns {Object}
 */
function buildAllocationResult({
  algorithm,
  budget,
  selectedCampaigns,
  excludedCampaigns,
  executionTimeMs,
  extra = {},
}) {
  const totalCost = selectedCampaigns.reduce((sum, c) => sum + c.cost, 0);
  const totalExpectedRevenue = selectedCampaigns.reduce((sum, c) => sum + c.expectedRevenue, 0);
  const remainingBudget = budget - totalCost;
  const budgetUtilizationPercent = budget === 0
    ? 0
    : Number(((totalCost / budget) * 100).toFixed(2));

  return {
    algorithm,
    budget,
    selectedCampaigns,
    selectedCount: selectedCampaigns.length,
    excludedCampaigns,
    totalCost,
    totalExpectedRevenue,
    remainingBudget,
    budgetUtilizationPercent,
    executionTimeMs: Number(executionTimeMs.toFixed(4)),
    ...extra,
  };
}

module.exports = {
  prepareAllocationInputs,
  buildAllocationResult,
};
