const mongoose = require('mongoose');

const sellerProductListingSchema = new mongoose.Schema(
  {
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sellerSku: { type: String, required: true, trim: true },
    sellingPrice: { type: Number, required: true, min: 1 },
    stock: { type: Number, required: true, min: 0, default: 10 },
    approvalStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } }
);

module.exports =
  mongoose.models.SellerProductListing ||
  mongoose.model('SellerProductListing', sellerProductListingSchema);
