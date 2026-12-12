const { solveKnapsackDP } = require('../algorithms/knapsackDP');
const { solveGreedyAllocation } = require('../algorithms/greedyAllocator');
const { solveFairAllocation } = require('../algorithms/fairAllocator');
const { AppError } = require('./catalogService');

function createAllocationService(store) {
  async function getOrCreateSettings() {
    const list = await store.find('settings');
    if (list.length > 0) return list[0];
    return store.create('settings', {
      key: 'default',
      marketplaceBudget: 5000,
      revenueRetentionThreshold: 0.9,
      categoryBonuses: { NEW: 3, SMALL: 2, ESTABLISHED: 0 },
      activeAllocationRoundId: null,
    });
  }

  /**
   * Gathers only APPROVED campaigns whose listing and catalog product are also APPROVED,
   * enriching each with sellerCategory and historicalExposure from ExposureRecord.
   */
  async function getEligibleCampaignInputs() {
    const [campaigns, listings, products, sellers, exposureRecords] = await Promise.all([
      store.find('campaigns', { status: 'APPROVED' }),
      store.find('listings'),
      store.find('products'),
      store.find('sellers'),
      store.find('exposureRecords'),
    ]);

    const listingMap = new Map(listings.map((l) => [l._id, l]));
    const productMap = new Map(products.map((p) => [p._id, p]));
    const sellerMap = new Map(sellers.map((s) => [s._id, s]));

    const exposureBySeller = new Map();
    for (const rec of exposureRecords) {
      const prev = exposureBySeller.get(rec.sellerId) || 0;
      exposureBySeller.set(rec.sellerId, prev + (rec.impressions || 0));
    }

    const eligible = [];
    for (const c of campaigns) {
      const listing = listingMap.get(c.sellerProductListingId);
      if (!listing || listing.approvalStatus !== 'APPROVED') continue;
      const product = productMap.get(listing.productId);
      if (!product || product.approvalStatus !== 'APPROVED') continue;
      const seller = sellerMap.get(c.sellerId);

      eligible.push({
        id: c._id,
        name: c.campaignName,
        cost: Math.round(c.proposedSpend),
        expectedRevenue: Math.round(c.expectedRevenue),
        sellerId: c.sellerId,
        sellerName: seller ? seller.name : 'Unknown Seller',
        businessName: seller ? seller.businessName : '',
        sellerCategory: seller ? seller.sellerCategory : 'ESTABLISHED',
        historicalExposure: exposureBySeller.get(c.sellerId) || 0,
        productName: product.name,
        productId: product._id,
        listingId: listing._id,
      });
    }

    return eligible;
  }

  async function saveRound(mode, result, options = {}) {
    const settings = await getOrCreateSettings();
    const round = await store.create('allocationRounds', {
      marketplaceBudget: result.budget,
      allocationMode: mode,
      selectedCampaignIds: result.selectedCampaigns.map((c) => c.id),
      totalSpend: result.totalCost,
      totalExpectedRevenue: result.totalExpectedRevenue,
      remainingBudget: result.remainingBudget,
      budgetUtilizationPercent: result.budgetUtilizationPercent,
      executionTimeMs: result.executionTimeMs,
      revenueRetentionThreshold: options.revenueRetentionThreshold ?? null,
      fairnessScore: result.fairnessScore ?? null,
      standardDpRevenue: result.standardDpRevenue ?? null,
      usedFallback: Boolean(result.usedFallback),
      fallbackReason: result.fallbackReason ?? null,
    });

    if (options.activateRound !== false) {
      await store.updateById('settings', settings._id, {
        activeAllocationRoundId: round._id,
        marketplaceBudget: result.budget,
      });
    }

    return round;
  }

  return {
    getOrCreateSettings,

    async updateSettings(updates) {
      const settings = await getOrCreateSettings();
      const next = {};

      if (updates.marketplaceBudget !== undefined) {
        const budget = Math.round(Number(updates.marketplaceBudget));
        if (!Number.isFinite(budget) || budget < 0) {
          throw new AppError('marketplaceBudget must be a non-negative integer.', 400);
        }
        next.marketplaceBudget = budget;
      }

      if (updates.revenueRetentionThreshold !== undefined) {
        const threshold = Number(updates.revenueRetentionThreshold);
        if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
          throw new AppError('revenueRetentionThreshold must be between 0.01 and 1.0.', 400);
        }
        next.revenueRetentionThreshold = threshold;
      }

      if (updates.categoryBonuses && typeof updates.categoryBonuses === 'object') {
        next.categoryBonuses = {
          ...settings.categoryBonuses,
          NEW: Number(updates.categoryBonuses.NEW ?? settings.categoryBonuses.NEW),
          SMALL: Number(updates.categoryBonuses.SMALL ?? settings.categoryBonuses.SMALL),
          ESTABLISHED: Number(
            updates.categoryBonuses.ESTABLISHED ?? settings.categoryBonuses.ESTABLISHED
          ),
        };
      }

      return store.updateById('settings', settings._id, next);
    },

    async runGreedy(payload = {}) {
      const settings = await getOrCreateSettings();
      const budget =
        payload.budget !== undefined
          ? Math.round(Number(payload.budget))
          : settings.marketplaceBudget;

      if (!Number.isFinite(budget) || budget < 0) {
        throw new AppError('budget must be a non-negative integer.', 400);
      }

      const eligible = await getEligibleCampaignInputs();
      const result = solveGreedyAllocation(eligible, budget);
      const round = await saveRound('GREEDY', result, {
        activateRound: payload.activateRound,
      });

      return {
        round,
        result,
        eligibleCampaignCount: eligible.length,
      };
    },

    async runDP(payload = {}) {
      const settings = await getOrCreateSettings();
      const budget =
        payload.budget !== undefined
          ? Math.round(Number(payload.budget))
          : settings.marketplaceBudget;

      if (!Number.isFinite(budget) || budget < 0) {
        throw new AppError('budget must be a non-negative integer.', 400);
      }

      const eligible = await getEligibleCampaignInputs();
      const result = solveKnapsackDP(eligible, budget);
      const round = await saveRound('DP', result, {
        activateRound: payload.activateRound,
      });

      return {
        round,
        result,
        eligibleCampaignCount: eligible.length,
      };
    },

    async runFair(payload = {}) {
      const settings = await getOrCreateSettings();
      const budget =
        payload.budget !== undefined
          ? Math.round(Number(payload.budget))
          : settings.marketplaceBudget;

      if (!Number.isFinite(budget) || budget < 0) {
        throw new AppError('budget must be a non-negative integer.', 400);
      }

      const threshold =
        payload.revenueRetentionThreshold !== undefined
          ? Number(payload.revenueRetentionThreshold)
          : settings.revenueRetentionThreshold;

      const categoryBonuses = payload.categoryBonuses || settings.categoryBonuses;
      const eligible = await getEligibleCampaignInputs();

      const result = solveFairAllocation(eligible, budget, {
        revenueRetentionThreshold: threshold,
        categoryBonuses,
        exposureWeight: payload.exposureWeight ?? 2,
      });

      const round = await saveRound('FAIR', result, {
        revenueRetentionThreshold: threshold,
        activateRound: payload.activateRound,
      });

      return {
        round,
        result,
        eligibleCampaignCount: eligible.length,
      };
    },

    async getHistory() {
      return store.find('allocationRounds');
    },

    async getLatestRound() {
      const settings = await getOrCreateSettings();
      if (settings.activeAllocationRoundId) {
        const active = await store.findById('allocationRounds', settings.activeAllocationRoundId);
        if (active) return active;
      }
      const history = await store.find('allocationRounds');
      return history[0] || null;
    },
  };
}

module.exports = {
  createAllocationService,
};
