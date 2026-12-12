const mongoose = require('mongoose');

const marketplaceSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    marketplaceBudget: { type: Number, required: true, default: 5000, min: 0 },
    revenueRetentionThreshold: { type: Number, required: true, default: 0.9 },
    categoryBonuses: {
      NEW: { type: Number, default: 3 },
      SMALL: { type: Number, default: 2 },
      ESTABLISHED: { type: Number, default: 0 },
    },
    activeAllocationRoundId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AllocationRound',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.MarketplaceSetting ||
  mongoose.model('MarketplaceSetting', marketplaceSettingSchema);
