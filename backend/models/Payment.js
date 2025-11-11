// backend/models/Payment.js
const mongoose = require('mongoose');
const { PAYMENT_STATUS } = require('../config/constants');

const paymentSchema = new mongoose.Schema({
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
  memberId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Member ID is required']
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [1, 'Amount must be greater than 0']
  },
  status: {
    type: String,
    enum: Object.values(PAYMENT_STATUS),
    default: PAYMENT_STATUS.PENDING
  },
  paymentProofUrl: {
    type: String,
    default: null
  },
  paymentDate: {
    type: Date,
    default: null
  },
  submissionDate: {
    type: Date,
    default: null
  },
  penalty: {
    type: Number,
    default: 0,
    min: [0, 'Penalty cannot be negative']
  },
  notes: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
paymentSchema.index({ groupId: 1, cycleMonth: 1, memberId: 1 }, { unique: true });

module.exports = mongoose.model('Payment', paymentSchema);