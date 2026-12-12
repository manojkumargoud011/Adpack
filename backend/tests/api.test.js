const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { DataStore } = require('../src/repositories/dataStore');
const { seedDemoData } = require('../src/seed/seedDemoData');
const { createApp } = require('../src/app');

async function startTestServer() {
  const store = new DataStore({ mode: 'json', memoryOnly: true });
  await seedDemoData(store);
  const app = createApp(store, { mode: 'json-test' });
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  return {
    baseUrl,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('API Integration: Product creation, duplicate check, campaign, approval, allocation, exposure, marketplace & benchmark', async () => {
  const { baseUrl, close } = await startTestServer();

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.success, true);
    assert.ok(healthJson.counts.sellers >= 5);

    // 2. Duplicate check against seeded product
    const dupRes = await fetch(`${baseUrl}/products/check-duplicate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'SoundPulse Pro ANC Earbuds',
        brand: 'SoundPulse',
        modelNumber: 'SP-ANC-200',
        externalIdentifier: '8901234500101',
      }),
    });
    assert.equal(dupRes.status, 200);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.data.hasMatches, true);

    // 3. Create new product + seller listing
    const createProdRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Organic Bamboo Toothbrush Pack',
        brand: 'EcoBrush',
        category: 'Home & Kitchen',
        modelNumber: 'EB-04',
        sellingPrice: 299,
        stock: 50,
        sellerName: 'Ananya Verma',
        sellerCategory: 'NEW',
      }),
    });
    assert.equal(createProdRes.status, 201);
    const createdProd = (await createProdRes.json()).data;
    assert.ok(createdProd.product.fairSlotProductId.startsWith('FS-PRD-'));
    assert.equal(createdProd.product.approvalStatus, 'PENDING');

    // 4. Approve product & listing
    const appProd = await fetch(`${baseUrl}/products/${createdProd.product._id}/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalStatus: 'APPROVED' }),
    });
    assert.equal(appProd.status, 200);

    const appList = await fetch(`${baseUrl}/listings/${createdProd.listing._id}/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalStatus: 'APPROVED' }),
    });
    assert.equal(appList.status, 200);

    // 5. Campaign submission validation (proposedSpend > maximumAdvertisingBudget rejected)
    const badCampaignRes = await fetch(`${baseUrl}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sellerId: createdProd.listing.sellerId,
        sellerProductListingId: createdProd.listing._id,
        campaignName: 'Invalid Overspend Ad',
        maximumAdvertisingBudget: 500,
        proposedSpend: 900,
        expectedRevenue: 1500,
        duration: 7,
      }),
    });
    assert.equal(badCampaignRes.status, 400);

    // Valid campaign submission + approval
    const goodCampaignRes = await fetch(`${baseUrl}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sellerId: createdProd.listing.sellerId,
        sellerProductListingId: createdProd.listing._id,
        campaignName: 'EcoBrush Launch Boost',
        maximumAdvertisingBudget: 1000,
        proposedSpend: 800,
        expectedRevenue: 1800,
        duration: 7,
      }),
    });
    assert.equal(goodCampaignRes.status, 201);
    const campaign = (await goodCampaignRes.json()).data;

    const approveCampRes = await fetch(`${baseUrl}/campaigns/${campaign._id}/approval`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'APPROVED' }),
    });
    assert.equal(approveCampRes.status, 200);

    // 6. Run Greedy, DP, and Fair Allocation
    const greedyRes = await fetch(`${baseUrl}/allocation/greedy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ budget: 5000 }),
    });
    const greedyData = (await greedyRes.json()).data;

    const dpRes = await fetch(`${baseUrl}/allocation/dp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ budget: 5000 }),
    });
    const dpData = (await dpRes.json()).data;
    assert.ok(dpData.result.totalExpectedRevenue >= greedyData.result.totalExpectedRevenue);
    assert.ok(dpData.result.totalCost <= 5000);

    const fairRes = await fetch(`${baseUrl}/allocation/fair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ budget: 5000, revenueRetentionThreshold: 0.9 }),
    });
    const fairData = (await fairRes.json()).data;
    assert.ok(fairData.result.totalCost <= 5000);
    assert.ok(
      fairData.result.fairAllocationRevenue >= fairData.result.standardDpRevenue * 0.9
    );

    // 7. Record exposure explicitly and verify exposure does NOT increase on GET
    const expBefore = (await (await fetch(`${baseUrl}/exposure`)).json()).data.totalImpressions;
    const expBefore2 = (await (await fetch(`${baseUrl}/exposure`)).json()).data.totalImpressions;
    assert.equal(expBefore, expBefore2);

    const recordExpRes = await fetch(`${baseUrl}/exposure/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaignId: campaign._id, impressions: 250 }),
    });
    assert.equal(recordExpRes.status, 201);
    const expAfter = (await (await fetch(`${baseUrl}/exposure`)).json()).data.totalImpressions;
    assert.equal(expAfter, expBefore + 250);

    // 8. Marketplace returns approved products with Sponsored tags
    const marketRes = await fetch(`${baseUrl}/marketplace/products`);
    assert.equal(marketRes.status, 200);
    const marketData = (await marketRes.json()).data;
    assert.ok(marketData.products.length >= 5);
    assert.ok(marketData.products.some((p) => p.isSponsored === true));
    assert.ok(marketData.products.some((p) => p.isSponsored === false));

    // 9. Benchmark endpoint runs real benchmark suite
    const benchRes = await fetch(`${baseUrl}/benchmark/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaignCounts: [10, 20], repetitions: 3, seed: 42 }),
    });
    assert.equal(benchRes.status, 200);
    const benchData = (await benchRes.json()).data;
    assert.equal(benchData.results.length, 3); // mandatory + 10 + 20
  } finally {
    await close();
  }
});
