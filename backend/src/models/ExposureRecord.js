const mongoose = require('mongoose');

const exposureRecordSchema = new mongoose.Schema(
  {
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', required: true },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
    allocationRoundId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AllocationRound',
      default: null,
    },
    impressions: { type: Number, required: true, min: 1 },
    exposureScore: { type: Number, required: true, min: 0 },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

module.exports =
  mongoose.models.ExposureRecord || mongoose.model('ExposureRecord', exposureRecordSchema);
