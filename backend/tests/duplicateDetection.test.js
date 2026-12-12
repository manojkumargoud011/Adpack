const test = require('node:test');
const assert = require('node:assert/strict');
const { checkProductDuplicates } = require('../src/services/duplicateService');
const { DataStore } = require('../src/repositories/dataStore');
const { createCatalogService } = require('../src/services/catalogService');

const existingCatalog = [
  {
    _id: 'p1',
    fairSlotProductId: 'FS-PRD-1001-111',
    name: 'SoundPulse Pro ANC Earbuds',
    brand: 'SoundPulse',
    modelNumber: 'SP-ANC-200',
    externalIdentifier: '8901234500101',
    category: 'Electronics',
  },
];

test('Duplicate Detection 1: Same external identifier flags exact match (and conflict if details differ)', () => {
  const sameDetails = checkProductDuplicates(
    {
      name: 'SoundPulse Pro ANC Earbuds',
      brand: 'SoundPulse',
      modelNumber: 'SP-ANC-200',
      externalIdentifier: '8901234500101',
    },
    existingCatalog
  );

  assert.equal(sameDetails.hasMatches, true);
  assert.equal(sameDetails.hasConflict, false);
  assert.equal(sameDetails.matches[0].matchType, 'EXACT_EXTERNAL_ID');

  const conflictingDetails = checkProductDuplicates(
    {
      name: 'Completely Different Blender',
      brand: 'OtherBrand',
      modelNumber: 'OB-999',
      externalIdentifier: '8901234500101',
    },
    existingCatalog
  );

  assert.equal(conflictingDetails.hasConflict, true);
  assert.equal(conflictingDetails.requiresAdminReview, true);
  assert.equal(conflictingDetails.duplicateFlag, 'EXTERNAL_ID_CONFLICT');
});

test('Duplicate Detection 2: Same brand and model number matches without external ID', () => {
  const result = checkProductDuplicates(
    {
      name: 'SoundPulse Wireless Earbuds Edition',
      brand: 'SoundPulse',
      modelNumber: 'SP-ANC-200',
      externalIdentifier: '',
    },
    existingCatalog
  );

  assert.equal(result.hasMatches, true);
  assert.equal(result.matches[0].matchType, 'BRAND_AND_MODEL_MATCH');
  assert.equal(result.matches[0].confidence, 'HIGH');
});

test('Duplicate Detection 3: Similar product names with DIFFERENT brands stay separate', () => {
  const result = checkProductDuplicates(
    {
      name: 'Pro ANC Earbuds',
      brand: 'NovaAudio',
      modelNumber: 'NA-500',
      externalIdentifier: '',
    },
    existingCatalog
  );

  assert.equal(result.hasMatches, false);
  assert.equal(result.duplicateFlag, 'NONE');
});

test('Duplicate Detection 4: Two sellers can link listings to the same shared catalog product', async () => {
  const store = new DataStore({ mode: 'json', memoryOnly: true });
  const catalog = createCatalogService(store);

  const sellerA = await catalog.createSeller({
    name: 'Seller One',
    businessName: 'One Electronics',
    sellerCategory: 'ESTABLISHED',
  });
  const sellerB = await catalog.createSeller({
    name: 'Seller Two',
    businessName: 'Two Gadgets',
    sellerCategory: 'NEW',
  });

  const firstSubmit = await catalog.createProductWithOptionalListing({
    name: 'SoundPulse Pro ANC Earbuds',
    brand: 'SoundPulse',
    category: 'Electronics',
    modelNumber: 'SP-ANC-200',
    externalIdentifier: '8901234500101',
    sellerId: sellerA._id,
    sellingPrice: 2499,
    stock: 20,
  });

  const secondSubmit = await catalog.createProductWithOptionalListing({
    linkToProductId: firstSubmit.product._id,
    sellerId: sellerB._id,
    sellingPrice: 2399,
    stock: 15,
  });

  assert.equal(secondSubmit.linkedToExisting, true);
  assert.equal(secondSubmit.listing.productId, firstSubmit.product._id);

  const productWithListings = await catalog.getProductById(firstSubmit.product._id);
  assert.equal(productWithListings.listings.length, 2);
});
