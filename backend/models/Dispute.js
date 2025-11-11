// backend/models/Dispute.js
const mongoose = require('mongoose');
const { DISPUTE_TYPES, DISPUTE_STATUS } = require('../config/constants');

const disputeSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: [true, 'Group ID is required']
  },
  filedByUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required']
  },
  cycleMonth: {
    type: Number,
    required: [true, 'Cycle month is required'],
    min: [0, 'Cycle month cannot be negative']
  },
  disputeType: {
    type: String,
    enum: DISPUTE_TYPES,
    required: [true, 'Dispute type is required']
  },
  description: {
    type: String,
    required: [true, 'Description is required']
  },
  attachmentUrl: {
    type: String,
    default: null
  },
  status: {
    type: String,
    enum: Object.values(DISPUTE_STATUS),
    default: DISPUTE_STATUS.FILED
  },
  adminResponse: {
    type: String,
    default: null
  },
  resolvedDate: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Index for efficient queries
disputeSchema.index({ groupId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Dispute', disputeSchema);