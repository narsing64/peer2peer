// backend/config/constants.js

module.exports = {
  // Currency options
  CURRENCIES: ['Rs.', '$', '€'],

  // Turn order policies
  TURN_ORDER_POLICIES: ['fixed', 'randomized', 'admin_approval'],

  // Payment status
  PAYMENT_STATUS: {
    PENDING: 'pending',
    PAID: 'paid',
    LATE_PAID: 'late_paid',
    PENDING_APPROVAL: 'pending_approval',
    APPROVED: 'approved'
  },

  // Payout status
  PAYOUT_STATUS: {
    PENDING: 'pending',
    SCHEDULED: 'scheduled',
    COMPLETED: 'completed'
  },

  // Group status
  GROUP_STATUS: {
    ACTIVE: 'active',
    COMPLETED: 'completed',
    SUSPENDED: 'suspended'
  },

  // Member join status
  JOIN_STATUS: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    REJECTED: 'rejected'
  },

  // User roles
  ROLES: {
    ADMIN: 'admin',
    MEMBER: 'member'
  },

  // Dispute types
  DISPUTE_TYPES: ['turn_transfer', 'payment_discrepancy', 'payout_issue', 'other'],

  // Dispute status
  DISPUTE_STATUS: {
    FILED: 'filed',
    UNDER_REVIEW: 'under_review',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    RESOLVED: 'resolved'
  },

  // Notification types
  NOTIFICATION_TYPES: {
    PAYMENT_REMINDER_3DAYS: 'payment_reminder_3days',
    PAYMENT_WINDOW_CLOSING_1DAY: 'payment_window_closing_1day',
    PAYOUT_INCOMING_4DAYS: 'payout_incoming_4days',
    GROUP_INVITE: 'group_invite',
    PAYMENT_APPROVED: 'payment_approved',
    PAYOUT_COMPLETED: 'payout_completed',
    DISPUTE_RESOLVED: 'dispute_resolved',
    ADMIN_APPROVAL_NEEDED: 'admin_approval_needed'
  },

  // Payment window defaults
  PAYMENT_WINDOW: {
    START_DAY: 1,
    DEFAULT_END_DAY: 7
  },

  // Reminder days
  REMINDER_DAYS: {
    PAYMENT_BEFORE_START: 3,
    PAYMENT_BEFORE_CLOSE: 1,
    PAYOUT_BEFORE_RECEIVE: 4
  },

  // Late fee formula types
  LATE_FEE_TYPES: {
    FIXED: 'fixed',
    PERCENTAGE: 'percentage',
    DAILY: 'daily'
  },

  // Approval request priorities
  APPROVAL_PRIORITIES: ['low', 'medium', 'high', 'urgent'],

  // Approval request status
  APPROVAL_STATUS: {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected'
  }
};