const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema(
  {
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', required: true },
    sellerProductListingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerProductListing',
      required: true,
    },
    campaignName: { type: String, required: true, trim: true },
    maximumAdvertisingBudget: { type: Number, required: true, min: 1 },
    proposedSpend: { type: Number, required: true, min: 1 },
    expectedRevenue: { type: Number, required: true, min: 0 },
    estimatedRevenueNote: { type: String, default: '' },
    duration: { type: Number, required: true, min: 1, default: 7 },
    objective: { type: String, default: 'Visibility Boost', trim: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } }
);

module.exports = mongoose.models.Campaign || mongoose.model('Campaign', campaignSchema);
