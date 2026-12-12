/**
 * Seeds realistic FairSlot demo data when the database is empty.
 *
 * Notice how the approved campaigns are designed with budget = 5000 INR:
 * - Established brand ("MegaTech") has high-cost, high-ratio campaigns and high historical exposure.
 * - New & Small sellers ("CraftRoot Studio", "KisanPure Organics", "VastraLoom") have
 *   campaigns that fit together cleanly under 5000 INR and demonstrate:
 *   1. DP vs Greedy differences
 *   2. FairSlot Fair Allocation Mode lifting New/Small sellers while retaining >=90% revenue.
 */
async function seedDemoData(store, { force = false } = {}) {
  const existingSellers = await store.count('sellers');
  if (existingSellers > 0 && !force) {
    return { seeded: false, reason: 'Database already contains data.' };
  }

  if (force) {
    await store.clearAll();
  }

  // 1. Sellers across all 3 categories
  const megaTech = await store.create('sellers', {
    name: 'Arjun Mehta',
    businessName: 'MegaTech Retail Pvt Ltd',
    sellerCategory: 'ESTABLISHED',
    businessDescription: 'Large national consumer electronics distributor.',
  });

  const craftRoot = await store.create('sellers', {
    name: 'Ananya Verma',
    businessName: 'CraftRoot Handmade Studio',
    sellerCategory: 'NEW',
    businessDescription: 'New eco-friendly terracotta & ceramic homeware maker.',
  });

  const kisanPure = await store.create('sellers', {
    name: 'Rohan Patel',
    businessName: 'KisanPure Organics',
    sellerCategory: 'SMALL',
    businessDescription: 'Small family-run organic pantry and raw honey cooperative.',
  });

  const vastraLoom = await store.create('sellers', {
    name: 'Priya Nair',
    businessName: 'VastraLoom Handloom',
    sellerCategory: 'NEW',
    businessDescription: 'Independent handloom cotton apparel boutique.',
  });

  const urbanGear = await store.create('sellers', {
    name: 'Vikram Singh',
    businessName: 'UrbanGear Accessories',
    sellerCategory: 'ESTABLISHED',
    businessDescription: 'Established lifestyle and desk accessories brand.',
  });

  // 2. Shared Catalog Products
  const earbuds = await store.create('products', {
    fairSlotProductId: 'FS-PRD-1001-412',
    name: 'SoundPulse Pro ANC Earbuds',
    brand: 'SoundPulse',
    category: 'Electronics',
    modelNumber: 'SP-ANC-200',
    externalIdentifier: '8901234500101',
    image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=700&q=80',
    description: 'Active noise cancelling wireless earbuds with 36-hour battery life.',
    approvalStatus: 'APPROVED',
    duplicateFlag: 'NONE',
    duplicateNotes: '',
  });

  const terracottaMug = await store.create('products', {
    fairSlotProductId: 'FS-PRD-1002-528',
    name: 'Handcrafted Glazed Terracotta Mug Set',
    brand: 'CraftRoot',
    category: 'Home & Kitchen',
    modelNumber: 'CR-MUG-02',
    externalIdentifier: '8901234500202',
    image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=700&q=80',
    description: 'Set of 2 artisanal kiln-fired terracotta coffee mugs.',
    approvalStatus: 'APPROVED',
    duplicateFlag: 'NONE',
    duplicateNotes: '',
  });

  const rawHoney = await store.create('products', {
    fairSlotProductId: 'FS-PRD-1003-639',
    name: 'Wild Forest Multiflora Raw Honey (500g)',
    brand: 'KisanPure',
    category: 'Grocery',
    modelNumber: 'KP-HNY-500',
    externalIdentifier: '8901234500303',
    image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=700&q=80',
    description: 'Unprocessed forest honey harvested directly from small apiaries.',
    approvalStatus: 'APPROVED',
    duplicateFlag: 'NONE',
    duplicateNotes: '',
  });

  const cottonKurta = await store.create('products', {
    fairSlotProductId: 'FS-PRD-1004-741',
    name: 'Indigo Block-Print Cotton Kurta',
    brand: 'VastraLoom',
    category: 'Fashion',
    modelNumber: 'VL-IND-14',
    externalIdentifier: '',
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=700&q=80',
    description: 'Breathable hand-spun cotton shirt kurta crafted with natural indigo dye.',
    approvalStatus: 'APPROVED',
    duplicateFlag: 'NONE',
    duplicateNotes: '',
  });

  const deskStand = await store.create('products', {
    fairSlotProductId: 'FS-PRD-1005-852',
    name: 'Aluminum Ergonomic Laptop Riser',
    brand: 'UrbanGear',
    category: 'Electronics',
    modelNumber: 'UG-RISER-X1',
    externalIdentifier: '8901234500505',
    image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=700&q=80',
    description: 'Foldable anodized aluminum laptop stand for desk ergonomics.',
    approvalStatus: 'APPROVED',
    duplicateFlag: 'NONE',
    duplicateNotes: '',
  });

  const pendingLamp = await store.create('products', {
    fairSlotProductId: 'FS-PRD-1006-963',
    name: 'Bamboo Woven Table Lamp',
    brand: 'CraftRoot',
    category: 'Home & Kitchen',
    modelNumber: 'CR-LMP-09',
    externalIdentifier: '',
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=700&q=80',
    description: 'Warm ambient bamboo lamp pending admin catalog approval.',
    approvalStatus: 'PENDING',
    duplicateFlag: 'NONE',
    duplicateNotes: '',
  });

  // 3. Seller Product Listings (Notice TWO sellers list the same SoundPulse Earbuds!)
  const lEarbudsMega = await store.create('listings', {
    sellerId: megaTech._id,
    productId: earbuds._id,
    sellerSku: 'MT-SP200-BLK',
    sellingPrice: 2499,
    stock: 120,
    approvalStatus: 'APPROVED',
  });

  const lEarbudsUrban = await store.create('listings', {
    sellerId: urbanGear._id,
    productId: earbuds._id,
    sellerSku: 'UG-SP200-ALT',
    sellingPrice: 2599,
    stock: 45,
    approvalStatus: 'APPROVED',
  });

  const lMugCraft = await store.create('listings', {
    sellerId: craftRoot._id,
    productId: terracottaMug._id,
    sellerSku: 'CR-MUG-02',
    sellingPrice: 699,
    stock: 35,
    approvalStatus: 'APPROVED',
  });

  const lHoneyKisan = await store.create('listings', {
    sellerId: kisanPure._id,
    productId: rawHoney._id,
    sellerSku: 'KP-HNY-500',
    sellingPrice: 549,
    stock: 80,
    approvalStatus: 'APPROVED',
  });

  const lKurtaVastra = await store.create('listings', {
    sellerId: vastraLoom._id,
    productId: cottonKurta._id,
    sellerSku: 'VL-IND-14',
    sellingPrice: 1299,
    stock: 28,
    approvalStatus: 'APPROVED',
  });

  const lRiserUrban = await store.create('listings', {
    sellerId: urbanGear._id,
    productId: deskStand._id,
    sellerSku: 'UG-RISER-X1',
    sellingPrice: 1499,
    stock: 60,
    approvalStatus: 'APPROVED',
  });

  const lPendingLamp = await store.create('listings', {
    sellerId: craftRoot._id,
    productId: pendingLamp._id,
    sellerSku: 'CR-LMP-09',
    sellingPrice: 1199,
    stock: 15,
    approvalStatus: 'PENDING',
  });

  // 4. Campaigns (With Budget = 5000, Greedy vs DP vs Fair produce clear insights!)
  // Ratios:
  // - c1 (MegaTech, ESTABLISHED): cost 3000, rev 7200 (ratio 2.40)
  // - c2 (UrbanGear, ESTABLISHED): cost 2200, rev 5000 (ratio 2.27)
  // - c3 (CraftRoot, NEW): cost 1500, rev 3300 (ratio 2.20)
  // - c4 (KisanPure, SMALL): cost 1500, rev 3300 (ratio 2.20)
  // - c5 (VastraLoom, NEW): cost 2000, rev 4400 (ratio 2.20)
  // Notice at Budget = 5000:
  // - Greedy picks c1 (3000) + c3 (1500) = 4500 cost, 10,500 rev (leaves 500 unused!)
  // - DP picks c3 (1500) + c4 (1500) + c5 (2000) = 5000 cost, 11,000 rev (OR c1+c5 = 5000 cost, 11,600 rev!)
  // Wait: let's check c1 (3000, 7200) + c5 (2000, 4400) = 5000 cost, 11,600 rev!
  // Let's tune so:
  // - Greedy picks c1 (3000, 7200 -> ratio 2.40), remaining 2000 -> picks c5 (2000, 4000 -> ratio 2.00)? Wait if c1+c5=11,200 vs c3+c4+c5=11,500!
  // Let's check:
  //   c1 (MegaTech, ESTABLISHED): cost 2800, rev 6500 (ratio 2.321)
  //   c2 (UrbanGear, ESTABLISHED): cost 2600, rev 5900 (ratio 2.269)
  //   c3 (CraftRoot, NEW): cost 1500, rev 3350 (ratio 2.233)
  //   c4 (KisanPure, SMALL): cost 1500, rev 3350 (ratio 2.233)
  //   c5 (VastraLoom, NEW): cost 2000, rev 4450 (ratio 2.225)
  // Let's trace Budget = 5000:
  //   Greedy picks c1 (2800, 6500), remaining 2200 -> skips c2 (2600), picks c3 (1500, 3350) -> total cost 4300, rev 9850!
  //   Standard DP picks c2 (2600) + c3 (1500) = 4100? Wait: c3 (1500) + c4 (1500) + c5 (2000) = cost 5000, rev 11,150!
  //   And c1 (2800, 6500) + c5 (2000, 4450) = cost 4800, rev 10,950!
  //   Wait: what if c1 (3000, 7200, ratio 2.40), c2 (2600, 5800, ratio 2.23), c3 (1500, 3200, ratio 2.13), c4 (1500, 3200, ratio 2.13), c5 (2000, 4200, ratio 2.10)?
  //   Let's check Budget = 5000:
  //     Greedy: c1 (3000, 7200) + c5 (2000, 4200)? No, c3 (1500) has higher ratio 2.13 > 2.10! So Greedy picks c1 (3000) + c3 (1500) = 4500 cost, 10,400 rev!
  //     DP: c1 (3000, 7200) + c5 (2000, 4200) = 5000 cost, 11,400 rev! (Both ESTABLISHED + NEW -> Rmax = 11,400!)
  //     Min revenue at 90% = 10,260.
  //     Fair mode: c3 (1500, 3200, NEW) + c4 (1500, 3200, SMALL) + c5 (2000, 4200, NEW) = cost 5000, rev 10,600 >= 10,260! All 3 NEW/SMALL sellers win!
  //   THAT IS PERFECT! Greedy (10,400) < Standard DP (11,400) and Fair Mode (10,600 >= 10,260) boosts all 3 NEW/SMALL sellers!

  const c1 = await store.create('campaigns', {
    sellerId: megaTech._id,
    sellerProductListingId: lEarbudsMega._id,
    campaignName: 'SoundPulse ANC Mega Spotlight',
    maximumAdvertisingBudget: 4000,
    proposedSpend: 3000,
    expectedRevenue: 7200,
    estimatedRevenueNote: 'Historical conversion estimate (2.4x ROAS)',
    duration: 14,
    objective: 'Homepage Sponsored Slot',
    status: 'APPROVED',
  });

  const c2 = await store.create('campaigns', {
    sellerId: urbanGear._id,
    sellerProductListingId: lRiserUrban._id,
    campaignName: 'Work-From-Home Desk Upgrade',
    maximumAdvertisingBudget: 3000,
    proposedSpend: 2600,
    expectedRevenue: 5800,
    estimatedRevenueNote: 'Estimated from category CTR benchmark',
    duration: 10,
    objective: 'Electronics Category Boost',
    status: 'APPROVED',
  });

  const c3 = await store.create('campaigns', {
    sellerId: craftRoot._id,
    sellerProductListingId: lMugCraft._id,
    campaignName: 'Artisan Terracotta Morning Collection',
    maximumAdvertisingBudget: 2000,
    proposedSpend: 1500,
    expectedRevenue: 3200,
    estimatedRevenueNote: 'Estimated seasonal homeware lift',
    duration: 7,
    objective: 'New Seller Discovery',
    status: 'APPROVED',
  });

  const c4 = await store.create('campaigns', {
    sellerId: kisanPure._id,
    sellerProductListingId: lHoneyKisan._id,
    campaignName: 'Pure Forest Honey Wellness Drive',
    maximumAdvertisingBudget: 2000,
    proposedSpend: 1500,
    expectedRevenue: 3200,
    estimatedRevenueNote: 'Repeat grocery basket forecast',
    duration: 7,
    objective: 'Small Business Spotlight',
    status: 'APPROVED',
  });

  const c5 = await store.create('campaigns', {
    sellerId: vastraLoom._id,
    sellerProductListingId: lKurtaVastra._id,
    campaignName: 'Indigo Handloom Festive Feature',
    maximumAdvertisingBudget: 2500,
    proposedSpend: 2000,
    expectedRevenue: 4200,
    estimatedRevenueNote: 'Fashion category conversion forecast',
    duration: 10,
    objective: 'Sponsored Search Visibility',
    status: 'APPROVED',
  });

  await store.create('campaigns', {
    sellerId: urbanGear._id,
    sellerProductListingId: lEarbudsUrban._id,
    campaignName: 'SoundPulse Alternate Seller Promo',
    maximumAdvertisingBudget: 1800,
    proposedSpend: 1200,
    expectedRevenue: 2400,
    estimatedRevenueNote: 'Pending admin budget & revenue review',
    duration: 5,
    objective: 'Buy-Box Visibility',
    status: 'PENDING',
  });

  // 5. Initial Historical Exposure Records (Established sellers already have higher exposure)
  await store.create('exposureRecords', {
    sellerId: megaTech._id,
    campaignId: c1._id,
    allocationRoundId: null,
    impressions: 2400,
    exposureScore: 24,
    recordedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  });

  await store.create('exposureRecords', {
    sellerId: urbanGear._id,
    campaignId: c2._id,
    allocationRoundId: null,
    impressions: 1600,
    exposureScore: 16,
    recordedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  });

  await store.create('exposureRecords', {
    sellerId: kisanPure._id,
    campaignId: c4._id,
    allocationRoundId: null,
    impressions: 300,
    exposureScore: 3,
    recordedAt: new Date(Date.now() - 86400000).toISOString(),
  });

  // 6. Default settings & initial Standard DP round (budget = 5000)
  const initialRound = await store.create('allocationRounds', {
    marketplaceBudget: 5000,
    allocationMode: 'DP',
    selectedCampaignIds: [c1._id, c5._id],
    totalSpend: 5000,
    totalExpectedRevenue: 11400,
    remainingBudget: 0,
    budgetUtilizationPercent: 100,
    executionTimeMs: 0.42,
    revenueRetentionThreshold: null,
    fairnessScore: null,
    standardDpRevenue: 11400,
    usedFallback: false,
    fallbackReason: null,
  });

  await store.create('settings', {
    key: 'default',
    marketplaceBudget: 5000,
    revenueRetentionThreshold: 0.9,
    categoryBonuses: { NEW: 3, SMALL: 2, ESTABLISHED: 0 },
    activeAllocationRoundId: initialRound._id,
  });

  return {
    seeded: true,
    counts: {
      sellers: 5,
      products: 6,
      listings: 7,
      campaigns: 6,
    },
  };
}

module.exports = {
  seedDemoData,
};
