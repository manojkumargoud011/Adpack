const mongoose = require('mongoose');

const allocationRoundSchema = new mongoose.Schema(
  {
    marketplaceBudget: { type: Number, required: true, min: 0 },
    allocationMode: {
      type: String,
      enum: ['GREEDY', 'DP', 'FAIR'],
      required: true,
    },
    selectedCampaignIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Campaign' }],
    totalSpend: { type: Number, required: true, min: 0 },
    totalExpectedRevenue: { type: Number, required: true, min: 0 },
    remainingBudget: { type: Number, required: true, min: 0 },
    budgetUtilizationPercent: { type: Number, required: true, min: 0 },
    executionTimeMs: { type: Number, required: true, min: 0 },
    revenueRetentionThreshold: { type: Number, default: null },
    fairnessScore: { type: Number, default: null },
    standardDpRevenue: { type: Number, default: null },
    usedFallback: { type: Boolean, default: false },
    fallbackReason: { type: String, default: null },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } }
);

module.exports =
  mongoose.models.AllocationRound || mongoose.model('AllocationRound', allocationRoundSchema);
