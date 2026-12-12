const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    fairSlotProductId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    modelNumber: { type: String, default: '', trim: true },
    externalIdentifier: { type: String, default: '', trim: true },
    image: { type: String, default: '' },
    description: { type: String, default: '', trim: true },
    approvalStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
    duplicateFlag: {
      type: String,
      enum: ['NONE', 'POSSIBLE_MATCH', 'EXTERNAL_ID_CONFLICT'],
      default: 'NONE',
    },
    duplicateNotes: { type: String, default: '' },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } }
);

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);
