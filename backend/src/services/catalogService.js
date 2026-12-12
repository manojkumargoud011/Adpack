const { checkProductDuplicates } = require('./duplicateService');

class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function generateFairSlotProductId(existingCount) {
  const num = 1001 + existingCount;
  const suffix = Math.floor(100 + Math.random() * 900);
  return `FS-PRD-${num}-${suffix}`;
}

function createCatalogService(store) {
  return {
    async createSeller(payload) {
      const { name, businessName, sellerCategory = 'NEW', businessDescription = '' } = payload;
      if (!name || !businessName) {
        throw new AppError('Seller name and businessName are required.', 400);
      }
      const allowedCategories = ['NEW', 'SMALL', 'ESTABLISHED'];
      const normalizedCategory = String(sellerCategory).toUpperCase();
      if (!allowedCategories.includes(normalizedCategory)) {
        throw new AppError('sellerCategory must be NEW, SMALL, or ESTABLISHED.', 400);
      }

      return store.create('sellers', {
        name: String(name).trim(),
        businessName: String(businessName).trim(),
        sellerCategory: normalizedCategory,
        businessDescription: String(businessDescription || '').trim(),
      });
    },

    async listSellers() {
      return store.find('sellers');
    },

    async getSellerById(id) {
      const seller = await store.findById('sellers', id);
      if (!seller) throw new AppError('Seller not found.', 404);
      return seller;
    },

    async checkDuplicates(payload) {
      const existingProducts = await store.find('products');
      return checkProductDuplicates(payload, existingProducts);
    },

    async createProductWithOptionalListing(payload) {
      const {
        name,
        brand,
        category,
        modelNumber = '',
        externalIdentifier = '',
        image = '',
        description = '',
        sellerId,
        sellerName,
        sellerCategory = 'NEW',
        sellerBusinessName,
        sellingPrice,
        stock = 20,
        sellerSku,
        linkToProductId,
      } = payload;

      // Resolve or create seller if sellerId not provided
      let resolvedSeller = null;
      if (sellerId) {
        resolvedSeller = await store.findById('sellers', sellerId);
        if (!resolvedSeller) throw new AppError('Referenced seller not found.', 404);
      } else if (sellerName) {
        const allSellers = await store.find('sellers');
        resolvedSeller = allSellers.find(
          (s) => s.name.toLowerCase() === String(sellerName).trim().toLowerCase()
        );
        if (!resolvedSeller) {
          resolvedSeller = await this.createSeller({
            name: sellerName,
            businessName: sellerBusinessName || `${sellerName} Store`,
            sellerCategory,
          });
        }
      }

      // Case A: Seller chose to link their listing to an existing shared catalog product
      if (linkToProductId) {
        const existingProduct = await store.findById('products', linkToProductId);
        if (!existingProduct) throw new AppError('Target catalog product not found.', 404);
        if (!resolvedSeller) {
          throw new AppError('sellerId or sellerName is required to create a seller listing.', 400);
        }
        const price = Number(sellingPrice);
        if (!Number.isFinite(price) || price <= 0) {
          throw new AppError('sellingPrice must be a positive number.', 400);
        }

        const listing = await store.create('listings', {
          sellerId: resolvedSeller._id,
          productId: existingProduct._id,
          sellerSku: sellerSku || `SKU-${resolvedSeller.name.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`,
          sellingPrice: Math.round(price),
          stock: Math.max(0, Math.round(Number(stock) || 0)),
          approvalStatus: 'PENDING',
        });

        return {
          product: existingProduct,
          listing,
          linkedToExisting: true,
          duplicateCheck: { hasMatches: true, matches: [] },
        };
      }

      // Case B: New shared product submission
      if (!name || !brand || !category) {
        throw new AppError('Product name, brand, and category are required.', 400);
      }

      const existingProducts = await store.find('products');
      const duplicateCheck = checkProductDuplicates(
        { name, brand, modelNumber, externalIdentifier },
        existingProducts
      );

      let duplicateNotes = '';
      if (duplicateCheck.hasMatches) {
        duplicateNotes = duplicateCheck.matches.map((m) => m.reason).join(' | ');
      }

      const product = await store.create('products', {
        fairSlotProductId: generateFairSlotProductId(existingProducts.length),
        name: String(name).trim(),
        brand: String(brand).trim(),
        category: String(category).trim(),
        modelNumber: String(modelNumber || '').trim(),
        externalIdentifier: String(externalIdentifier || '').trim(),
        image: String(image || '').trim() || `https://placehold.co/600x450/f1f5f9/1e293b?text=${encodeURIComponent(name)}`,
        description: String(description || '').trim(),
        approvalStatus: 'PENDING',
        duplicateFlag: duplicateCheck.duplicateFlag,
        duplicateNotes,
      });

      let listing = null;
      if (resolvedSeller && sellingPrice !== undefined) {
        const price = Number(sellingPrice);
        if (!Number.isFinite(price) || price <= 0) {
          throw new AppError('sellingPrice must be a positive number.', 400);
        }
        listing = await store.create('listings', {
          sellerId: resolvedSeller._id,
          productId: product._id,
          sellerSku: sellerSku || `SKU-${resolvedSeller.name.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`,
          sellingPrice: Math.round(price),
          stock: Math.max(0, Math.round(Number(stock) || 0)),
          approvalStatus: 'PENDING',
        });
      }

      return {
        product,
        listing,
        linkedToExisting: false,
        duplicateCheck,
      };
    },

    async listProducts() {
      const [products, listings, sellers] = await Promise.all([
        store.find('products'),
        store.find('listings'),
        store.find('sellers'),
      ]);
      const sellerMap = new Map(sellers.map((s) => [s._id, s]));

      return products.map((product) => {
        const productListings = listings
          .filter((l) => l.productId === product._id)
          .map((l) => ({
            ...l,
            seller: sellerMap.get(l.sellerId) || null,
          }));
        return {
          ...product,
          listings: productListings,
        };
      });
    },

    async getProductById(id) {
      const product = await store.findById('products', id);
      if (!product) throw new AppError('Product not found.', 404);
      const [listings, sellers] = await Promise.all([
        store.find('listings', { productId: id }),
        store.find('sellers'),
      ]);
      const sellerMap = new Map(sellers.map((s) => [s._id, s]));
      return {
        ...product,
        listings: listings.map((l) => ({
          ...l,
          seller: sellerMap.get(l.sellerId) || null,
        })),
      };
    },

    async updateProductApproval(id, approvalStatus) {
      const status = String(approvalStatus || '').toUpperCase();
      if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
        throw new AppError('approvalStatus must be PENDING, APPROVED, or REJECTED.', 400);
      }
      const updated = await store.updateById('products', id, { approvalStatus: status });
      if (!updated) throw new AppError('Product not found.', 404);
      return updated;
    },

    async createListing(payload) {
      const { sellerId, productId, sellerSku, sellingPrice, stock = 20 } = payload;
      if (!sellerId || !productId || !sellingPrice) {
        throw new AppError('sellerId, productId, and sellingPrice are required.', 400);
      }
      const seller = await store.findById('sellers', sellerId);
      if (!seller) throw new AppError('Seller not found.', 404);
      const product = await store.findById('products', productId);
      if (!product) throw new AppError('Product not found.', 404);

      const price = Number(sellingPrice);
      if (!Number.isFinite(price) || price <= 0) {
        throw new AppError('sellingPrice must be a positive number.', 400);
      }

      return store.create('listings', {
        sellerId,
        productId,
        sellerSku: sellerSku || `SKU-${Date.now().toString().slice(-5)}`,
        sellingPrice: Math.round(price),
        stock: Math.max(0, Math.round(Number(stock) || 0)),
        approvalStatus: 'PENDING',
      });
    },

    async listListings(filter = {}) {
      const [listings, sellers, products] = await Promise.all([
        store.find('listings', filter),
        store.find('sellers'),
        store.find('products'),
      ]);
      const sellerMap = new Map(sellers.map((s) => [s._id, s]));
      const productMap = new Map(products.map((p) => [p._id, p]));

      return listings.map((listing) => ({
        ...listing,
        seller: sellerMap.get(listing.sellerId) || null,
        product: productMap.get(listing.productId) || null,
      }));
    },

    async updateListingApproval(id, approvalStatus) {
      const status = String(approvalStatus || '').toUpperCase();
      if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
        throw new AppError('approvalStatus must be PENDING, APPROVED, or REJECTED.', 400);
      }
      const updated = await store.updateById('listings', id, { approvalStatus: status });
      if (!updated) throw new AppError('Seller listing not found.', 404);
      return updated;
    },

    async linkListingToProduct(listingId, targetProductId) {
      const product = await store.findById('products', targetProductId);
      if (!product) throw new AppError('Target catalog product not found.', 404);
      const updated = await store.updateById('listings', listingId, { productId: targetProductId });
      if (!updated) throw new AppError('Seller listing not found.', 404);
      return updated;
    },
  };
}

module.exports = {
  AppError,
  createCatalogService,
};
