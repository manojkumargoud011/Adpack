const { AppError } = require('./catalogService');

function createExposureService(store) {
  return {
    async getExposureSummary() {
      const [sellers, records, campaigns, settingsList] = await Promise.all([
        store.find('sellers'),
        store.find('exposureRecords'),
        store.find('campaigns'),
        store.find('settings'),
      ]);

      const settings = settingsList[0] || null;
      let activeSelectedCampaignIds = new Set();
      if (settings?.activeAllocationRoundId) {
        const round = await store.findById('allocationRounds', settings.activeAllocationRoundId);
        if (round?.selectedCampaignIds) {
          activeSelectedCampaignIds = new Set(round.selectedCampaignIds.map(String));
        }
      }

      const campaignBySeller = new Map();
      for (const c of campaigns) {
        if (!campaignBySeller.has(c.sellerId)) {
          campaignBySeller.set(c.sellerId, []);
        }
        campaignBySeller.get(c.sellerId).push(c);
      }

      const recordsBySeller = new Map();
      for (const rec of records) {
        if (!recordsBySeller.has(rec.sellerId)) {
          recordsBySeller.set(rec.sellerId, []);
        }
        recordsBySeller.get(rec.sellerId).push(rec);
      }

      const sellerStats = sellers.map((seller) => {
        const sellerRecords = recordsBySeller.get(seller._id) || [];
        const totalImpressions = sellerRecords.reduce((sum, r) => sum + (r.impressions || 0), 0);
        const totalExposureScore = sellerRecords.reduce((sum, r) => sum + (r.exposureScore || 0), 0);
        const sellerCampaigns = campaignBySeller.get(seller._id) || [];
        const activeSelectedCount = sellerCampaigns.filter((c) =>
          activeSelectedCampaignIds.has(c._id)
        ).length;

        return {
          sellerId: seller._id,
          sellerName: seller.name,
          businessName: seller.businessName,
          sellerCategory: seller.sellerCategory,
          totalCampaigns: sellerCampaigns.length,
          selectedCampaignCount: activeSelectedCount,
          totalImpressions,
          totalExposureScore: Number(totalExposureScore.toFixed(2)),
          recordsCount: sellerRecords.length,
        };
      });

      const grandTotalImpressions = sellerStats.reduce((sum, s) => sum + s.totalImpressions, 0);

      const sellersWithShare = sellerStats.map((s) => ({
        ...s,
        visibilitySharePercent:
          grandTotalImpressions === 0
            ? 0
            : Number(((s.totalImpressions / grandTotalImpressions) * 100).toFixed(2)),
      }));

      // Category distribution summary
      const categoryDistribution = ['NEW', 'SMALL', 'ESTABLISHED'].map((cat) => {
        const group = sellersWithShare.filter((s) => s.sellerCategory === cat);
        const impressions = group.reduce((sum, s) => sum + s.totalImpressions, 0);
        const selectedCampaigns = group.reduce((sum, s) => sum + s.selectedCampaignCount, 0);
        return {
          category: cat,
          sellerCount: group.length,
          selectedCampaigns,
          impressions,
          sharePercent:
            grandTotalImpressions === 0
              ? 0
              : Number(((impressions / grandTotalImpressions) * 100).toFixed(2)),
        };
      });

      return {
        totalImpressions: grandTotalImpressions,
        sellers: sellersWithShare,
        categoryDistribution,
        recentRecords: records.slice(0, 20),
      };
    },

    /**
     * Records actual/simulated campaign impressions ONLY when explicitly triggered
     * (never on page load or refresh).
     */
    async recordExposure(payload) {
      const { campaignId, impressions = 100, allocationRoundId = null } = payload;

      if (!campaignId) {
        throw new AppError('campaignId is required to record exposure.', 400);
      }

      const campaign = await store.findById('campaigns', campaignId);
      if (!campaign) {
        throw new AppError('Campaign not found.', 404);
      }

      const impCount = Math.round(Number(impressions));
      if (!Number.isFinite(impCount) || impCount <= 0) {
        throw new AppError('impressions must be a positive integer.', 400);
      }

      // Exposure score scaled cleanly: 1 point per 100 impressions
      const exposureScore = Number((impCount / 100).toFixed(2));

      return store.create('exposureRecords', {
        sellerId: campaign.sellerId,
        campaignId: campaign._id,
        allocationRoundId,
        impressions: impCount,
        exposureScore,
        recordedAt: new Date().toISOString(),
      });
    },
  };
}

module.exports = {
  createExposureService,
};
