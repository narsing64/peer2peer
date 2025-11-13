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
  },
  // Group settings and toggles
  settings: {
    // Grace period settings
    gracePeriod: {
      enabled: {
        type: Boolean,
        default: false
      },
      days: {
        type: Number,
        default: 0,
        min: 0
      }
    },
    // Auto-reminder settings
    autoReminders: {
      enabled: {
        type: Boolean,
        default: true
      },
      daysBeforePayment: {
        type: Number,
        default: 3,
        min: 0
      },
      daysBeforeWindowClose: {
        type: Number,
        default: 1,
        min: 0
      }
    },
    // Late fee formula: can be fixed amount or percentage-based
    lateFeeFormula: {
      type: {
        type: String,
        enum: ['fixed', 'percentage', 'daily'],
        default: 'fixed'
      },
      amount: {
        type: Number,
        default: 0,
        min: 0
      },
      percentage: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
      },
      dailyRate: {
        type: Number,
        default: 0,
        min: 0
      }
    },
    // Replacement member rules
    replacementMemberRules: {
      enabled: {
        type: Boolean,
        default: false
      },
      allowReplacement: {
        type: Boolean,
        default: true
      },
      requireAdminApproval: {
        type: Boolean,
        default: true
      },
      maxReplacements: {
        type: Number,
        default: 2,
        min: 0
      }
    },
    // Dispute flagging
    disputeFlagging: {
      enabled: {
        type: Boolean,
        default: true
      },
      autoFlagOnLatePayment: {
        type: Boolean,
        default: false
      },
      autoFlagOnMissedPayment: {
        type: Boolean,
        default: true
      },
      flagThreshold: {
        type: Number,
        default: 2,
        min: 0
      }
    }
  },
  // Admin approval requests for payout order (need-based)
  payoutApprovalRequests: [{
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: {
      type: String,
      required: true
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    requestedMonth: {
      type: Number,
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    reviewedAt: {
      type: Date
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  // Productivity tracking
  productivityMetrics: {
    enabled: {
      type: Boolean,
      default: true
    },
    trackPayments: {
      type: Boolean,
      default: true
    },
    trackPunctuality: {
      type: Boolean,
      default: true
    }
  },
  // Group closure
  closedAt: {
    type: Date
  },
  closedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  closureReason: {
    type: String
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