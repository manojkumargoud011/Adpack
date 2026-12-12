/**
 * Internal Product Catalog Duplicate Detection Service.
 *
 * Rules:
 * 1. Check whether externalIdentifier (GTIN/UPC/EAN/ISBN) already exists.
 *    - If brand & core details match -> Exact external identifier match (safe link candidate).
 *    - If brand or model conflicts -> EXTERNAL_ID_CONFLICT (flagged for admin review).
 * 2. Compare brand, product name, and model number.
 *    - Different brands selling similar products remain separate products!
 *    - Same brand + same model number -> High-confidence duplicate match.
 *    - Same brand + similar product name -> Possible match (flagged for review/linking).
 */

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeIdentifier(value) {
  return String(value || '')
    .trim()
    .toUpperCase();
}

function tokenSimilarity(strA, strB) {
  const tokensA = new Set(normalizeText(strA).split(' ').filter(Boolean));
  const tokensB = new Set(normalizeText(strB).split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Checks an incoming product submission against existing catalog products.
 *
 * @param {Object} candidate - { name, brand, modelNumber, externalIdentifier }
 * @param {Array<Object>} existingProducts
 * @returns {Object} Duplicate analysis report
 */
function checkProductDuplicates(candidate, existingProducts = []) {
  const normName = normalizeText(candidate.name);
  const normBrand = normalizeText(candidate.brand);
  const normModel = normalizeText(candidate.modelNumber);
  const normExtId = normalizeIdentifier(candidate.externalIdentifier);

  const matches = [];

  for (const existing of existingProducts) {
    const exName = normalizeText(existing.name);
    const exBrand = normalizeText(existing.brand);
    const exModel = normalizeText(existing.modelNumber);
    const exExtId = normalizeIdentifier(existing.externalIdentifier);

    const nameSim = tokenSimilarity(normName, exName);
    const sameBrand = Boolean(normBrand && exBrand && normBrand === exBrand);

    // Rule 1: External product identifier match
    if (normExtId && exExtId && normExtId === exExtId) {
      const brandConflict = Boolean(normBrand && exBrand && normBrand !== exBrand);
      const modelConflict = Boolean(normModel && exModel && normModel !== exModel);
      const hasConflict = brandConflict || modelConflict || nameSim < 0.4;

      matches.push({
        product: existing,
        matchType: hasConflict ? 'EXTERNAL_ID_CONFLICT' : 'EXACT_EXTERNAL_ID',
        confidence: hasConflict ? 'CONFLICT' : 'HIGH',
        conflict: hasConflict,
        reason: hasConflict
          ? `External identifier "${candidate.externalIdentifier}" already exists for "${existing.brand} ${existing.name}", which conflicts with submitted details.`
          : `External identifier "${candidate.externalIdentifier}" matches existing catalog product "${existing.name}".`,
      });
      continue;
    }

    // Rule 2: Different brands selling similar products must remain separate
    if (!sameBrand) {
      continue;
    }

    // Rule 3: Same brand + same model number
    if (normModel && exModel && normModel === exModel) {
      matches.push({
        product: existing,
        matchType: 'BRAND_AND_MODEL_MATCH',
        confidence: 'HIGH',
        conflict: false,
        reason: `Same brand "${existing.brand}" and model number "${existing.modelNumber}".`,
      });
      continue;
    }

    // Rule 4: Same brand + highly similar product name
    if (normName === exName || nameSim >= 0.65) {
      matches.push({
        product: existing,
        matchType: 'BRAND_AND_SIMILAR_NAME',
        confidence: normName === exName ? 'HIGH' : 'MEDIUM',
        conflict: false,
        reason: `Same brand "${existing.brand}" with ${Math.round(nameSim * 100)}% name similarity.`,
      });
    }
  }

  const hasConflict = matches.some((m) => m.conflict);
  const hasMatches = matches.length > 0;
  const requiresAdminReview = hasConflict || matches.some((m) => m.confidence === 'MEDIUM');

  let duplicateFlag = 'NONE';
  if (hasConflict) {
    duplicateFlag = 'EXTERNAL_ID_CONFLICT';
  } else if (hasMatches) {
    duplicateFlag = 'POSSIBLE_MATCH';
  }

  return {
    hasMatches,
    hasConflict,
    requiresAdminReview,
    duplicateFlag,
    matches,
  };
}

module.exports = {
  normalizeText,
  normalizeIdentifier,
  tokenSimilarity,
  checkProductDuplicates,
};
