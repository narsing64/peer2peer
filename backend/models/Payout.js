// backend/models/Payout.js
const mongoose = require('mongoose');
const { PAYOUT_STATUS } = require('../config/constants');

const payoutSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: [true, 'Group ID is required']
  },
  cycleMonth: {
    type: Number,
    required: [true, 'Cycle month is required'],
    min: [0, 'Cycle month cannot be negative']
  },
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Recipient ID is required']
  },
  totalPotAmount: {
    type: Number,
    required: [true, 'Total pot amount is required'],
    min: [1, 'Total pot amount must be greater than 0']
  },
  payoutStatus: {
    type: String,
    enum: Object.values(PAYOUT_STATUS),
    default: PAYOUT_STATUS.PENDING
  },
  payoutDate: {
    type: Date,
    default: null
  },
  payoutProofUrl: {
    type: String,
    default: null
  },
  transactionReference: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
payoutSchema.index({ groupId: 1, cycleMonth: 1 }, { unique: true });

module.exports = mongoose.model('Payout', payoutSchema);