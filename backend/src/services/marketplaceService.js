const { AppError } = require('./catalogService');

function createMarketplaceService(store) {
  async function getActiveSelectedCampaignMap() {
    const settingsList = await store.find('settings');
    const settings = settingsList[0] || null;
    let activeRound = null;

    if (settings?.activeAllocationRoundId) {
      activeRound = await store.findById('allocationRounds', settings.activeAllocationRoundId);
    } else {
      const rounds = await store.find('allocationRounds');
      activeRound = rounds[0] || null;
    }

    const selectedSet = new Set(
      (activeRound?.selectedCampaignIds || []).map(String)
    );

    return { activeRound, selectedSet };
  }

  return {
    async listMarketplaceProducts(query = {}) {
      const [products, listings, sellers, campaigns, { activeRound, selectedSet }] =
        await Promise.all([
          store.find('products', { approvalStatus: 'APPROVED' }),
          store.find('listings', { approvalStatus: 'APPROVED' }),
          store.find('sellers'),
          store.find('campaigns', { status: 'APPROVED' }),
          getActiveSelectedCampaignMap(),
        ]);

      const sellerMap = new Map(sellers.map((s) => [s._id, s]));

      const searchText = String(query.search || '').trim().toLowerCase();
      const categoryFilter = String(query.category || '').trim().toLowerCase();

      const items = [];

      for (const product of products) {
        if (categoryFilter && categoryFilter !== 'all') {
          if (product.category.toLowerCase() !== categoryFilter) continue;
        }
        if (searchText) {
          const matchesSearch =
            product.name.toLowerCase().includes(searchText) ||
            product.brand.toLowerCase().includes(searchText) ||
            product.category.toLowerCase().includes(searchText) ||
            product.description.toLowerCase().includes(searchText);
          if (!matchesSearch) continue;
        }

        const productListings = listings
          .filter((l) => l.productId === product._id)
          .map((l) => {
            const seller = sellerMap.get(l.sellerId) || null;
            const sponsoredCampaign = campaigns.find(
              (c) => c.sellerProductListingId === l._id && selectedSet.has(c._id)
            );
            return {
              ...l,
              seller,
              isSponsored: Boolean(sponsoredCampaign),
              sponsoredCampaign: sponsoredCampaign
                ? {
                    _id: sponsoredCampaign._id,
                    campaignName: sponsoredCampaign.campaignName,
                  }
                : null,
            };
          });

        // Only show products that have at least one approved seller listing
        if (productListings.length === 0) continue;

        // Sort listings so sponsored offers surface first, then lowest price
        productListings.sort((a, b) => {
          if (a.isSponsored !== b.isSponsored) return a.isSponsored ? -1 : 1;
          return a.sellingPrice - b.sellingPrice;
        });

        const primaryListing = productListings[0];
        const isSponsored = productListings.some((l) => l.isSponsored);

        items.push({
          ...product,
          isSponsored,
          startingPrice: Math.min(...productListings.map((l) => l.sellingPrice)),
          primaryListing,
          listings: productListings,
        });
      }

      // Sponsored products appear first, while organic products remain discoverable right after
      items.sort((a, b) => {
        if (a.isSponsored !== b.isSponsored) return a.isSponsored ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      return {
        activeAllocationMode: activeRound?.allocationMode || null,
        activeRoundId: activeRound?._id || null,
        products: items,
      };
    },

    async getMarketplaceProductById(id) {
      const { products } = await this.listMarketplaceProducts();
      const found = products.find((p) => p._id === id);
      if (!found) throw new AppError('Approved marketplace product not found.', 404);
      return found;
    },

    async simulatedCheckout(payload) {
      const { items, customerName = 'Demo Customer', shippingAddress = 'Campus Hostel Block A' } =
        payload;

      if (!Array.isArray(items) || items.length === 0) {
        throw new AppError('Cart items cannot be empty.', 400);
      }

      let totalAmount = 0;
      const lineItems = [];

      for (const item of items) {
        const listing = await store.findById('listings', item.listingId);
        if (!listing || listing.approvalStatus !== 'APPROVED') {
          throw new AppError(`Listing ${item.listingId} is not available for purchase.`, 400);
        }
        const product = await store.findById('products', listing.productId);
        const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
        const lineTotal = listing.sellingPrice * qty;
        totalAmount += lineTotal;

        lineItems.push({
          productId: product?._id || listing.productId,
          productName: product?.name || 'Product',
          listingId: listing._id,
          sellerSku: listing.sellerSku,
          quantity: qty,
          unitPrice: listing.sellingPrice,
          lineTotal,
        });
      }

      return {
        orderId: `FS-ORD-${Date.now().toString().slice(-6)}`,
        status: 'CONFIRMED_SIMULATED',
        customerName,
        shippingAddress,
        lineItems,
        totalAmount,
        placedAt: new Date().toISOString(),
      };
    },
  };
}

module.exports = {
  createMarketplaceService,
};
