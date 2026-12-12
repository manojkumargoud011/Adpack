const test = require('node:test');
const assert = require('node:assert/strict');
const { solveKnapsackDP, solveGreedyAllocation } = require('../src/algorithms');

test('Mandatory example: DP beats Greedy (Budget=10, A=(6,10), B=(5,6), C=(5,6))', () => {
  const campaigns = [
    { id: 'A', name: 'Campaign A', cost: 6, expectedRevenue: 10 },
    { id: 'B', name: 'Campaign B', cost: 5, expectedRevenue: 6 },
    { id: 'C', name: 'Campaign C', cost: 5, expectedRevenue: 6 },
  ];

  const greedy = solveGreedyAllocation(campaigns, 10);
  const dp = solveKnapsackDP(campaigns, 10);

  // Greedy picks A (ratio 1.667), leaving budget 4 unused -> revenue 10
  assert.deepEqual(
    greedy.selectedCampaigns.map((c) => c.id),
    ['A']
  );
  assert.equal(greedy.totalCost, 6);
  assert.equal(greedy.totalExpectedRevenue, 10);
  assert.equal(greedy.remainingBudget, 4);
  assert.equal(greedy.budgetUtilizationPercent, 60);

  // DP picks B and C, using all 10 budget -> revenue 12
  assert.deepEqual(
    dp.selectedCampaigns.map((c) => c.id),
    ['B', 'C']
  );
  assert.equal(dp.totalCost, 10);
  assert.equal(dp.totalExpectedRevenue, 12);
  assert.equal(dp.remainingBudget, 0);
  assert.equal(dp.budgetUtilizationPercent, 100);
});

test('Edge Case 1: Empty campaign list', () => {
  const dp = solveKnapsackDP([], 100);
  const greedy = solveGreedyAllocation([], 100);

  for (const res of [dp, greedy]) {
    assert.deepEqual(res.selectedCampaigns, []);
    assert.equal(res.totalCost, 0);
    assert.equal(res.totalExpectedRevenue, 0);
    assert.equal(res.remainingBudget, 100);
    assert.equal(res.budgetUtilizationPercent, 0);
  }
});

test('Edge Case 2: Zero budget', () => {
  const campaigns = [
    { id: 'c1', name: 'Ad 1', cost: 50, expectedRevenue: 120 },
  ];

  const dp = solveKnapsackDP(campaigns, 0);
  const greedy = solveGreedyAllocation(campaigns, 0);

  for (const res of [dp, greedy]) {
    assert.deepEqual(res.selectedCampaigns, []);
    assert.equal(res.totalCost, 0);
    assert.equal(res.totalExpectedRevenue, 0);
    assert.equal(res.remainingBudget, 0);
    assert.equal(res.budgetUtilizationPercent, 0);
  }
});

test('Edge Case 3: Single campaign (fits vs too expensive)', () => {
  const fits = [{ id: 'c1', name: 'Single Fit', cost: 40, expectedRevenue: 90 }];
  const dpFits = solveKnapsackDP(fits, 50);
  assert.deepEqual(dpFits.selectedCampaigns.map((c) => c.id), ['c1']);
  assert.equal(dpFits.totalExpectedRevenue, 90);
  assert.equal(dpFits.remainingBudget, 10);

  const tooExpensive = [{ id: 'c2', name: 'Too Big', cost: 60, expectedRevenue: 200 }];
  const dpImpossible = solveKnapsackDP(tooExpensive, 50);
  assert.deepEqual(dpImpossible.selectedCampaigns, []);
  assert.equal(dpImpossible.totalExpectedRevenue, 0);
});

test('Edge Case 4: All campaigns exceed budget', () => {
  const campaigns = [
    { id: 'c1', name: 'Heavy 1', cost: 101, expectedRevenue: 300 },
    { id: 'c2', name: 'Heavy 2', cost: 250, expectedRevenue: 800 },
  ];

  const dp = solveKnapsackDP(campaigns, 100);
  const greedy = solveGreedyAllocation(campaigns, 100);

  assert.deepEqual(dp.selectedCampaigns, []);
  assert.equal(dp.totalCost, 0);
  assert.deepEqual(greedy.selectedCampaigns, []);
  assert.equal(greedy.totalCost, 0);
});

test('Edge Case 5: Multiple campaigns with equal costs', () => {
  const campaigns = [
    { id: 'c1', name: 'Equal Cost Low Rev', cost: 50, expectedRevenue: 80 },
    { id: 'c2', name: 'Equal Cost High Rev', cost: 50, expectedRevenue: 150 },
    { id: 'c3', name: 'Equal Cost Mid Rev', cost: 50, expectedRevenue: 110 },
  ];

  const dp = solveKnapsackDP(campaigns, 100);
  assert.equal(dp.totalCost, 100);
  assert.equal(dp.totalExpectedRevenue, 260);
  assert.deepEqual(
    dp.selectedCampaigns.map((c) => c.id),
    ['c2', 'c3']
  );
});

test('Edge Case 6: Multiple campaigns with equal revenues', () => {
  const campaigns = [
    { id: 'c1', name: 'Expensive Same Rev', cost: 80, expectedRevenue: 100 },
    { id: 'c2', name: 'Cheap Same Rev 1', cost: 30, expectedRevenue: 100 },
    { id: 'c3', name: 'Cheap Same Rev 2', cost: 40, expectedRevenue: 100 },
  ];

  const dp = solveKnapsackDP(campaigns, 100);
  assert.ok(dp.totalCost <= 100);
  assert.equal(dp.totalExpectedRevenue, 200);
  assert.deepEqual(
    dp.selectedCampaigns.map((c) => c.id),
    ['c2', 'c3']
  );
});

test('Edge Case 7: Campaigns with zero or invalid cost are excluded safely', () => {
  const campaigns = [
    { id: 'bad0', name: 'Zero Cost', cost: 0, expectedRevenue: 500 },
    { id: 'badNeg', name: 'Negative Cost', cost: -10, expectedRevenue: 100 },
    { id: 'badDec', name: 'Decimal Cost', cost: 12.5, expectedRevenue: 50 },
    { id: 'badNaN', name: 'NaN Cost', cost: NaN, expectedRevenue: 50 },
    { id: 'good1', name: 'Valid Ad', cost: 20, expectedRevenue: 60 },
  ];

  const dp = solveKnapsackDP(campaigns, 25);
  const greedy = solveGreedyAllocation(campaigns, 25);

  for (const res of [dp, greedy]) {
    assert.deepEqual(res.selectedCampaigns.map((c) => c.id), ['good1']);
    assert.equal(res.excludedCampaigns.length, 4);
    assert.equal(res.totalCost, 20);
    assert.equal(res.totalExpectedRevenue, 60);
  }
});

test('Edge Case 8 & 9: Total cost exceeds budget & exact budget utilization', () => {
  const campaigns = [
    { id: 'c1', name: 'Ad 1', cost: 30, expectedRevenue: 70 },
    { id: 'c2', name: 'Ad 2', cost: 40, expectedRevenue: 90 },
    { id: 'c3', name: 'Ad 3', cost: 50, expectedRevenue: 100 },
    { id: 'c4', name: 'Ad 4', cost: 30, expectedRevenue: 60 },
  ];
  // Total cost of all = 150 > budget 100.
  // Best subset: c1 (30,70) + c2 (40,90) + c4 (30,60) = cost 100, rev 220 (100% utilization).
  const dp = solveKnapsackDP(campaigns, 100);
  assert.equal(dp.totalCost, 100);
  assert.equal(dp.totalExpectedRevenue, 220);
  assert.equal(dp.remainingBudget, 0);
  assert.equal(dp.budgetUtilizationPercent, 100);
  assert.deepEqual(
    dp.selectedCampaigns.map((c) => c.id),
    ['c1', 'c2', 'c4']
  );
});

test('Edge Case 10: Duplicate-looking campaign names with different IDs', () => {
  const campaigns = [
    { id: 'sellerA-ad1', name: 'Festive Mega Sale', cost: 40, expectedRevenue: 90 },
    { id: 'sellerB-ad2', name: 'Festive Mega Sale', cost: 40, expectedRevenue: 95 },
    { id: 'sellerC-ad3', name: 'Festive Mega Sale', cost: 50, expectedRevenue: 100 },
  ];

  const dp = solveKnapsackDP(campaigns, 80);
  assert.equal(dp.totalCost, 80);
  assert.equal(dp.totalExpectedRevenue, 185);
  assert.deepEqual(
    dp.selectedCampaigns.map((c) => c.id),
    ['sellerA-ad1', 'sellerB-ad2']
  );
});

test('Greedy ratio ordering works accurately and never exceeds budget', () => {
  const campaigns = [
    { id: 'low', name: 'Low Ratio', cost: 100, expectedRevenue: 150 },   // ratio 1.5
    { id: 'high', name: 'High Ratio', cost: 50, expectedRevenue: 150 },  // ratio 3.0
    { id: 'mid', name: 'Mid Ratio', cost: 40, expectedRevenue: 80 },     // ratio 2.0
  ];

  const greedy = solveGreedyAllocation(campaigns, 95);
  assert.deepEqual(
    greedy.selectedCampaigns.map((c) => c.id),
    ['high', 'mid']
  );
  assert.equal(greedy.totalCost, 90);
  assert.equal(greedy.totalExpectedRevenue, 230);
  assert.ok(greedy.totalCost <= 95);
});

test('Invalid budget throws RangeError', () => {
  assert.throws(() => solveKnapsackDP([], -10), RangeError);
  assert.throws(() => solveKnapsackDP([], 10.5), RangeError);
  assert.throws(() => solveGreedyAllocation([], -1), RangeError);
});
