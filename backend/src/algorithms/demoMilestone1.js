const { solveKnapsackDP, solveGreedyAllocation } = require('./index');

function printResult(label, result) {
  console.log(`\n=== ${label} ===`);
  console.log(`Algorithm          : ${result.algorithm}`);
  console.log(`Budget             : ${result.budget}`);
  console.log(
    `Selected Campaigns : ${
      result.selectedCampaigns.length > 0
        ? result.selectedCampaigns
            .map((c) => `${c.name} (id=${c.id}, cost=${c.cost}, rev=${c.expectedRevenue})`)
            .join(', ')
        : 'None'
    }`
  );
  console.log(`Total Cost         : ${result.totalCost}`);
  console.log(`Expected Revenue   : ${result.totalExpectedRevenue}`);
  console.log(`Remaining Budget   : ${result.remainingBudget}`);
  console.log(`Budget Utilization : ${result.budgetUtilizationPercent}%`);
  console.log(`Execution Time     : ${result.executionTimeMs} ms`);
}

console.log('============================================================');
console.log('FairSlot Milestone 1 Demo: 0/1 Knapsack DP vs Greedy Baseline');
console.log('============================================================');

// 1. Mandatory benchmark correctness example from specification
const mandatoryBudget = 10;
const mandatoryCampaigns = [
  { id: 'c1', name: 'Campaign A', cost: 6, expectedRevenue: 10 },
  { id: 'c2', name: 'Campaign B', cost: 5, expectedRevenue: 6 },
  { id: 'c3', name: 'Campaign C', cost: 5, expectedRevenue: 6 },
];

console.log('\n[Case 1] Mandatory Example (Budget = 10)');
console.log('Input campaigns:', mandatoryCampaigns);

const greedyMandatory = solveGreedyAllocation(mandatoryCampaigns, mandatoryBudget);
const dpMandatory = solveKnapsackDP(mandatoryCampaigns, mandatoryBudget);

printResult('Greedy Output (Mandatory Example)', greedyMandatory);
printResult('0/1 Knapsack DP Output (Mandatory Example)', dpMandatory);

console.log(
  `\nComparison: DP achieved +${
    dpMandatory.totalExpectedRevenue - greedyMandatory.totalExpectedRevenue
  } more revenue than Greedy.`
);

// 2. Realistic Marketplace Example (Budget = 5000 INR)
const marketplaceBudget = 5000;
const marketplaceCampaigns = [
  { id: 'm1', name: 'Wireless Earbuds Flash', cost: 2800, expectedRevenue: 6200 },
  { id: 'm2', name: 'Handmade Terracotta Mug', cost: 1500, expectedRevenue: 3200 },
  { id: 'm3', name: 'Organic Honey Jar', cost: 1500, expectedRevenue: 3200 },
  { id: 'm4', name: 'Cotton Kurti Festive', cost: 2000, expectedRevenue: 4300 },
  { id: 'm5', name: 'Mechanical Keyboard Pro', cost: 3200, expectedRevenue: 6800 },
];

console.log('\n------------------------------------------------------------');
console.log('[Case 2] Realistic Marketplace Scenario (Budget = 5000 INR)');

const greedyMarket = solveGreedyAllocation(marketplaceCampaigns, marketplaceBudget);
const dpMarket = solveKnapsackDP(marketplaceCampaigns, marketplaceBudget);

printResult('Greedy Output (Marketplace)', greedyMarket);
printResult('0/1 Knapsack DP Output (Marketplace)', dpMarket);
