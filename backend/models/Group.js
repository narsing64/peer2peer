// backend/models/Group.js
const mongoose = require('mongoose');
const { CURRENCIES, TURN_ORDER_POLICIES, GROUP_STATUS } = require('../config/constants');

const groupSchema = new mongoose.Schema({
  groupName: {
    type: String,
    required: [true, 'Group name is required'],
    trim: true
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Admin ID is required']
  },
  currency: {
    type: String,
    enum: CURRENCIES,
    required: [true, 'Currency is required']
  },
  monthlyContribution: {
    type: Number,
    required: [true, 'Monthly contribution is required'],
    min: [1, 'Monthly contribution must be greater than 0']
  },
  groupSize: {
    type: Number,
    required: [true, 'Group size is required'],
    min: [2, 'Group size must be at least 2']
  },
  duration: {
    type: Number,
    required: true
  },
  startMonth: {
    type: Date,
    required: [true, 'Start month is required']
  },
  paymentWindow: {
    startDay: {
      type: Number,
      default: 1
    },
    endDay: {
      type: Number,
      required: [true, 'Payment window end day is required'],
      min: 1,
      max: 31
    }
  },
  penaltyRules: {
    type: Number,
    required: [true, 'Penalty amount is required'],
    min: [0, 'Penalty cannot be negative']
  },
  turnOrderPolicy: {
    type: String,
    enum: TURN_ORDER_POLICIES,
    required: [true, 'Turn order policy is required']
  },
  turnOrder: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  currentPayoutMonth: {
    type: Number,
    default: 0
  },
  currentPayoutRecipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  groupStatus: {
    type: String,
    enum: Object.values(GROUP_STATUS),
    default: GROUP_STATUS.ACTIVE
  },
  startDate: {
    type: Date
  },
  endDate: {
    type: Date
  }
}, {
  timestamps: true
});

// Calculate start and end dates before saving
groupSchema.pre('save', function(next) {
  if (this.isNew) {
    this.startDate = new Date(this.startMonth);
    
    // Calculate end date
    const endDate = new Date(this.startMonth);
    endDate.setMonth(endDate.getMonth() + this.duration);
    this.endDate = endDate;
  }
  next();
});

module.exports = mongoose.model('Group', groupSchema);