const mongoose = require('mongoose');

const sellerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    businessName: { type: String, required: true, trim: true },
    sellerCategory: {
      type: String,
      enum: ['NEW', 'SMALL', 'ESTABLISHED'],
      default: 'NEW',
      required: true,
    },
    businessDescription: { type: String, default: '', trim: true },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } }
);

module.exports = mongoose.models.Seller || mongoose.model('Seller', sellerSchema);
