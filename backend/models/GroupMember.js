// backend/models/GroupMember.js
const mongoose = require('mongoose');
const { JOIN_STATUS, ROLES } = require('../config/constants');

const groupMemberSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: [true, 'Group ID is required']
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required']
  },
  fullName: {
    type: String,
    required: [true, 'Full name is required'],
    trim: true
  },
  contact: {
    type: String,
    required: [true, 'Contact is required'],
    match: [/^\d{10}$/, 'Contact must be exactly 10 digits']
  },
  preferredPayoutAccount: {
    type: String,
    required: [true, 'Preferred payout account is required']
  },
  emergencyContact: {
    type: String,
    required: [true, 'Emergency contact is required'],
    match: [/^\d{10}$/, 'Emergency contact must be exactly 10 digits']
  },
  joinStatus: {
    type: String,
    enum: Object.values(JOIN_STATUS),
    default: JOIN_STATUS.PENDING
  },
  joinDate: {
    type: Date,
    default: null
  },
  role: {
    type: String,
    enum: Object.values(ROLES),
    required: [true, 'Role is required']
  },
  isLockedFromSelection: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Compound index to ensure a user can't be added to the same group twice
groupMemberSchema.index({ groupId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('GroupMember', groupMemberSchema);