const { AppError } = require('./catalogService');

function createCampaignService(store) {
  return {
    async createCampaign(payload) {
      const {
        sellerId,
        sellerProductListingId,
        campaignName,
        maximumAdvertisingBudget,
        proposedSpend,
        expectedRevenue,
        estimatedRevenueNote = 'Seller estimate subject to admin review',
        duration = 7,
        objective = 'Sponsored Search Visibility',
      } = payload;

      if (!sellerId || !sellerProductListingId || !campaignName) {
        throw new AppError(
          'sellerId, sellerProductListingId, and campaignName are required.',
          400
        );
      }

      const seller = await store.findById('sellers', sellerId);
      if (!seller) throw new AppError('Seller not found.', 404);

      const listing = await store.findById('listings', sellerProductListingId);
      if (!listing) throw new AppError('Seller product listing not found.', 404);
      if (listing.sellerId !== seller._id) {
        throw new AppError('Listing does not belong to the specified seller.', 400);
      }

      const maxBudget = Math.round(Number(maximumAdvertisingBudget));
      const spend = Math.round(Number(proposedSpend));
      const revenue = Math.round(Number(expectedRevenue));
      const campaignDuration = Math.round(Number(duration));

      if (!Number.isFinite(maxBudget) || maxBudget <= 0) {
        throw new AppError('maximumAdvertisingBudget must be a positive integer.', 400);
      }
      if (!Number.isFinite(spend) || spend <= 0) {
        throw new AppError('proposedSpend must be a positive integer.', 400);
      }
      if (spend > maxBudget) {
        throw new AppError(
          `proposedSpend (${spend}) cannot exceed seller's maximumAdvertisingBudget (${maxBudget}).`,
          400
        );
      }
      if (!Number.isFinite(revenue) || revenue < 0) {
        throw new AppError('expectedRevenue must be a non-negative integer.', 400);
      }
      if (!Number.isFinite(campaignDuration) || campaignDuration <= 0) {
        throw new AppError('duration must be a positive number of days.', 400);
      }

      return store.create('campaigns', {
        sellerId: seller._id,
        sellerProductListingId: listing._id,
        campaignName: String(campaignName).trim(),
        maximumAdvertisingBudget: maxBudget,
        proposedSpend: spend,
        expectedRevenue: revenue,
        estimatedRevenueNote: String(estimatedRevenueNote || '').trim(),
        duration: campaignDuration,
        objective: String(objective || 'Sponsored Search Visibility').trim(),
        status: 'PENDING',
      });
    },

    async listCampaigns(filter = {}) {
      const [campaigns, sellers, listings, products, settingsList] = await Promise.all([
        store.find('campaigns', filter),
        store.find('sellers'),
        store.find('listings'),
        store.find('products'),
        store.find('settings'),
      ]);

      const settings = settingsList[0] || null;
      let activeSelectedSet = new Set();
      if (settings?.activeAllocationRoundId) {
        const activeRound = await store.findById('allocationRounds', settings.activeAllocationRoundId);
        if (activeRound?.selectedCampaignIds) {
          activeSelectedSet = new Set(activeRound.selectedCampaignIds.map(String));
        }
      }

      const sellerMap = new Map(sellers.map((s) => [s._id, s]));
      const listingMap = new Map(listings.map((l) => [l._id, l]));
      const productMap = new Map(products.map((p) => [p._id, p]));

      return campaigns.map((campaign) => {
        const listing = listingMap.get(campaign.sellerProductListingId) || null;
        const product = listing ? productMap.get(listing.productId) || null : null;
        return {
          ...campaign,
          seller: sellerMap.get(campaign.sellerId) || null,
          listing,
          product,
          isSelectedInActiveRound: activeSelectedSet.has(campaign._id),
        };
      });
    },

    async getCampaignById(id) {
      const all = await this.listCampaigns();
      const found = all.find((c) => c._id === id);
      if (!found) throw new AppError('Campaign not found.', 404);
      return found;
    },

    async updateCampaignApproval(id, status) {
      const normalized = String(status || '').toUpperCase();
      if (!['PENDING', 'APPROVED', 'REJECTED'].includes(normalized)) {
        throw new AppError('status must be PENDING, APPROVED, or REJECTED.', 400);
      }
      const updated = await store.updateById('campaigns', id, { status: normalized });
      if (!updated) throw new AppError('Campaign not found.', 404);
      return updated;
    },

    async updateCampaignDetails(id, updates) {
      const existing = await store.findById('campaigns', id);
      if (!existing) throw new AppError('Campaign not found.', 404);

      const nextMaxBudget =
        updates.maximumAdvertisingBudget !== undefined
          ? Math.round(Number(updates.maximumAdvertisingBudget))
          : existing.maximumAdvertisingBudget;
      const nextSpend =
        updates.proposedSpend !== undefined
          ? Math.round(Number(updates.proposedSpend))
          : existing.proposedSpend;
      const nextRevenue =
        updates.expectedRevenue !== undefined
          ? Math.round(Number(updates.expectedRevenue))
          : existing.expectedRevenue;
      const nextDuration =
        updates.duration !== undefined
          ? Math.round(Number(updates.duration))
          : existing.duration;

      if (!Number.isFinite(nextSpend) || nextSpend <= 0) {
        throw new AppError('proposedSpend must be a positive integer.', 400);
      }
      if (nextSpend > nextMaxBudget) {
        throw new AppError('proposedSpend cannot exceed maximumAdvertisingBudget.', 400);
      }
      if (!Number.isFinite(nextRevenue) || nextRevenue < 0) {
        throw new AppError('expectedRevenue must be non-negative.', 400);
      }

      return store.updateById('campaigns', id, {
        campaignName: updates.campaignName ?? existing.campaignName,
        maximumAdvertisingBudget: nextMaxBudget,
        proposedSpend: nextSpend,
        expectedRevenue: nextRevenue,
        estimatedRevenueNote: updates.estimatedRevenueNote ?? existing.estimatedRevenueNote,
        duration: nextDuration,
      });
    },
  };
}

module.exports = {
  createCampaignService,
};
