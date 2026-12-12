const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { createCatalogService } = require('../services/catalogService');
const { createCampaignService } = require('../services/campaignService');
const { createAllocationService } = require('../services/allocationService');
const { createExposureService } = require('../services/exposureService');
const { createBenchmarkService } = require('../services/benchmarkService');
const { createMarketplaceService } = require('../services/marketplaceService');
const { seedDemoData } = require('../seed/seedDemoData');

function createApiRouter(store, dbInfo = { mode: 'json' }) {
  const router = express.Router();

  const catalogService = createCatalogService(store);
  const campaignService = createCampaignService(store);
  const allocationService = createAllocationService(store);
  const exposureService = createExposureService(store);
  const benchmarkService = createBenchmarkService(store);
  const marketplaceService = createMarketplaceService(store);

  // Health & Demo Reset
  router.get(
    '/health',
    asyncHandler(async (req, res) => {
      const [sellers, products, listings, campaigns] = await Promise.all([
        store.count('sellers'),
        store.count('products'),
        store.count('listings'),
        store.count('campaigns'),
      ]);
      res.json({
        success: true,
        status: 'ok',
        databaseMode: dbInfo.mode,
        counts: { sellers, products, listings, campaigns },
      });
    })
  );

  router.post(
    '/demo/reset',
    asyncHandler(async (req, res) => {
      const result = await seedDemoData(store, { force: true });
      res.json({ success: true, ...result });
    })
  );

  // Settings
  router.get(
    '/settings',
    asyncHandler(async (req, res) => {
      const settings = await allocationService.getOrCreateSettings();
      res.json({ success: true, data: settings });
    })
  );

  router.patch(
    '/settings',
    asyncHandler(async (req, res) => {
      const updated = await allocationService.updateSettings(req.body);
      res.json({ success: true, data: updated });
    })
  );

  // Sellers
  router.post(
    '/sellers',
    asyncHandler(async (req, res) => {
      const seller = await catalogService.createSeller(req.body);
      res.status(201).json({ success: true, data: seller });
    })
  );

  router.get(
    '/sellers',
    asyncHandler(async (req, res) => {
      const sellers = await catalogService.listSellers();
      res.json({ success: true, data: sellers });
    })
  );

  router.get(
    '/sellers/:id',
    asyncHandler(async (req, res) => {
      const seller = await catalogService.getSellerById(req.params.id);
      res.json({ success: true, data: seller });
    })
  );

  // Products & Duplicate Check
  router.post(
    '/products/check-duplicate',
    asyncHandler(async (req, res) => {
      const analysis = await catalogService.checkDuplicates(req.body);
      res.json({ success: true, data: analysis });
    })
  );

  router.post(
    '/products',
    asyncHandler(async (req, res) => {
      const result = await catalogService.createProductWithOptionalListing(req.body);
      res.status(201).json({ success: true, data: result });
    })
  );

  router.get(
    '/products',
    asyncHandler(async (req, res) => {
      const products = await catalogService.listProducts();
      res.json({ success: true, data: products });
    })
  );

  router.get(
    '/products/:id',
    asyncHandler(async (req, res) => {
      const product = await catalogService.getProductById(req.params.id);
      res.json({ success: true, data: product });
    })
  );

  router.patch(
    '/products/:id/approval',
    asyncHandler(async (req, res) => {
      const updated = await catalogService.updateProductApproval(
        req.params.id,
        req.body.approvalStatus
      );
      res.json({ success: true, data: updated });
    })
  );

  // Seller Product Listings
  router.post(
    '/listings',
    asyncHandler(async (req, res) => {
      const listing = await catalogService.createListing(req.body);
      res.status(201).json({ success: true, data: listing });
    })
  );

  router.get(
    '/listings',
    asyncHandler(async (req, res) => {
      const filter = req.query.sellerId ? { sellerId: req.query.sellerId } : {};
      const listings = await catalogService.listListings(filter);
      res.json({ success: true, data: listings });
    })
  );

  router.patch(
    '/listings/:id/approval',
    asyncHandler(async (req, res) => {
      const updated = await catalogService.updateListingApproval(
        req.params.id,
        req.body.approvalStatus
      );
      res.json({ success: true, data: updated });
    })
  );

  router.patch(
    '/listings/:id/link-product',
    asyncHandler(async (req, res) => {
      const updated = await catalogService.linkListingToProduct(
        req.params.id,
        req.body.productId
      );
      res.json({ success: true, data: updated });
    })
  );

  // Campaigns
  router.post(
    '/campaigns',
    asyncHandler(async (req, res) => {
      const campaign = await campaignService.createCampaign(req.body);
      res.status(201).json({ success: true, data: campaign });
    })
  );

  router.get(
    '/campaigns',
    asyncHandler(async (req, res) => {
      const filter = {};
      if (req.query.sellerId) filter.sellerId = req.query.sellerId;
      if (req.query.status) filter.status = String(req.query.status).toUpperCase();
      const campaigns = await campaignService.listCampaigns(filter);
      res.json({ success: true, data: campaigns });
    })
  );

  router.get(
    '/campaigns/:id',
    asyncHandler(async (req, res) => {
      const campaign = await campaignService.getCampaignById(req.params.id);
      res.json({ success: true, data: campaign });
    })
  );

  router.patch(
    '/campaigns/:id/approval',
    asyncHandler(async (req, res) => {
      const updated = await campaignService.updateCampaignApproval(
        req.params.id,
        req.body.status
      );
      res.json({ success: true, data: updated });
    })
  );

  router.patch(
    '/campaigns/:id',
    asyncHandler(async (req, res) => {
      const updated = await campaignService.updateCampaignDetails(req.params.id, req.body);
      res.json({ success: true, data: updated });
    })
  );

  // Allocation Engine
  router.post(
    '/allocation/greedy',
    asyncHandler(async (req, res) => {
      const output = await allocationService.runGreedy(req.body);
      res.json({ success: true, data: output });
    })
  );

  router.post(
    '/allocation/dp',
    asyncHandler(async (req, res) => {
      const output = await allocationService.runDP(req.body);
      res.json({ success: true, data: output });
    })
  );

  router.post(
    '/allocation/fair',
    asyncHandler(async (req, res) => {
      const output = await allocationService.runFair(req.body);
      res.json({ success: true, data: output });
    })
  );

  router.get(
    '/allocation/history',
    asyncHandler(async (req, res) => {
      const history = await allocationService.getHistory();
      res.json({ success: true, data: history });
    })
  );

  router.get(
    '/allocation/latest',
    asyncHandler(async (req, res) => {
      const latest = await allocationService.getLatestRound();
      res.json({ success: true, data: latest });
    })
  );

  // Benchmarking
  router.post(
    '/benchmark/run',
    asyncHandler(async (req, res) => {
      const report = await benchmarkService.run(req.body);
      res.json({ success: true, data: report });
    })
  );

  router.get(
    '/benchmark/results',
    asyncHandler(async (req, res) => {
      const results = await benchmarkService.listResults();
      res.json({ success: true, data: results });
    })
  );

  // Exposure Analytics
  router.get(
    '/exposure',
    asyncHandler(async (req, res) => {
      const summary = await exposureService.getExposureSummary();
      res.json({ success: true, data: summary });
    })
  );

  router.post(
    '/exposure/record',
    asyncHandler(async (req, res) => {
      const record = await exposureService.recordExposure(req.body);
      res.status(201).json({ success: true, data: record });
    })
  );

  // Customer Marketplace
  router.get(
    '/marketplace/products',
    asyncHandler(async (req, res) => {
      const result = await marketplaceService.listMarketplaceProducts(req.query);
      res.json({ success: true, data: result });
    })
  );

  router.get(
    '/marketplace/products/:id',
    asyncHandler(async (req, res) => {
      const product = await marketplaceService.getMarketplaceProductById(req.params.id);
      res.json({ success: true, data: product });
    })
  );

  router.post(
    '/marketplace/checkout',
    asyncHandler(async (req, res) => {
      const order = await marketplaceService.simulatedCheckout(req.body);
      res.status(201).json({ success: true, data: order });
    })
  );

  return router;
}

module.exports = {
  createApiRouter,
};
