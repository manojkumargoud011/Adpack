const test = require('node:test');
const assert = require('node:assert/strict');
const { solveFairAllocation } = require('../src/algorithms/fairAllocator');

test('Fair allocation respects budget & revenue threshold and boosts NEW/SMALL sellers', () => {
  // Budget = 100
  // Standard DP picks Established Giant (cost 100, rev 1000, fairness 0) -> Rmax = 1000
  // With 90% threshold -> minRevenue = 900.
  // Two smaller sellers (cost 50+50=100, rev 460+460=920 >= 900) get fairness = 3+2 = 5 (+ exposure).
  const campaigns = [
    {
      id: 'est-1',
      name: 'Established Giant',
      cost: 100,
      expectedRevenue: 1000,
      sellerCategory: 'ESTABLISHED',
      historicalExposure: 500,
    },
    {
      id: 'new-1',
      name: 'New Artisan Shop',
      cost: 50,
      expectedRevenue: 460,
      sellerCategory: 'NEW',
      historicalExposure: 0,
    },
    {
      id: 'small-1',
      name: 'Small Local Store',
      cost: 50,
      expectedRevenue: 460,
      sellerCategory: 'SMALL',
      historicalExposure: 50,
    },
  ];

  const fair = solveFairAllocation(campaigns, 100, {
    revenueRetentionThreshold: 0.9,
  });

  assert.equal(fair.standardDpRevenue, 1000);
  assert.equal(fair.minimumRequiredRevenue, 900);
  assert.equal(fair.fairAllocationRevenue, 920);
  assert.ok(fair.totalCost <= 100);
  assert.ok(fair.fairAllocationRevenue >= fair.minimumRequiredRevenue);
  assert.equal(fair.usedFallback, false);
  assert.ok(fair.fairnessScore > fair.standardDpFairnessScore);
  assert.deepEqual(
    fair.selectedCampaigns.map((c) => c.id),
    ['new-1', 'small-1']
  );
});

test('Fair allocation falls back to Standard DP when no combination improves fairness within threshold', () => {
  // Standard DP picks Established (1000). New seller only gives 700 < 900 threshold.
  const campaigns = [
    {
      id: 'est-1',
      name: 'Established Only Viable',
      cost: 100,
      expectedRevenue: 1000,
      sellerCategory: 'ESTABLISHED',
      historicalExposure: 100,
    },
    {
      id: 'new-1',
      name: 'Low Revenue New Seller',
      cost: 100,
      expectedRevenue: 700,
      sellerCategory: 'NEW',
      historicalExposure: 0,
    },
  ];

  const fair = solveFairAllocation(campaigns, 100, {
    revenueRetentionThreshold: 0.9,
  });

  assert.equal(fair.usedFallback, true);
  assert.ok(fair.fallbackReason);
  assert.equal(fair.fairAllocationRevenue, 1000);
  assert.deepEqual(
    fair.selectedCampaigns.map((c) => c.id),
    ['est-1']
  );
});

test('Fair allocation validates threshold bounds', () => {
  assert.throws(() => solveFairAllocation([], 100, { revenueRetentionThreshold: 0 }), RangeError);
  assert.throws(() => solveFairAllocation([], 100, { revenueRetentionThreshold: 1.5 }), RangeError);
});

test('Fair allocation prioritizes lower historical exposure when seller categories match', () => {
  const campaigns = [
    {
      id: 'high-exp',
      name: 'High Exposure New',
      cost: 50,
      expectedRevenue: 500,
      sellerCategory: 'NEW',
      historicalExposure: 1000,
    },
    {
      id: 'low-exp',
      name: 'Zero Exposure New',
      cost: 50,
      expectedRevenue: 470,
      sellerCategory: 'NEW',
      historicalExposure: 0,
    },
  ];

  const fair = solveFairAllocation(campaigns, 50, {
    revenueRetentionThreshold: 0.9,
  });

  assert.deepEqual(
    fair.selectedCampaigns.map((c) => c.id),
    ['low-exp']
  );
  assert.equal(fair.usedFallback, false);
});
