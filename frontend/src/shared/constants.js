/**
 * === File: src/shared/constants.js ===
 * Centralized constants for frontend
 */

const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

export const API_BASE_URL = isLocalhost
  ? 'http://localhost:5000/api'
  : 'https://api.peer2loan.com/api';

export const BACKEND_URL = isLocalhost
  ? 'http://localhost:5000'
  : 'https://api.peer2loan.com';

export const CURRENCIES = ['Rs.', '$', '€'];

export const TURN_ORDER_POLICIES = ['fixed', 'randomized', 'admin_approval'];

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  LATE_PAID: 'late_paid',
  PENDING_APPROVAL: 'pending_approval',
  APPROVED: 'approved'
};

export const PAYOUT_STATUS = {
  PENDING: 'pending',
  SCHEDULED: 'scheduled',
  COMPLETED: 'completed'
};

export const GROUP_STATUS = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  SUSPENDED: 'suspended'
};

export const DISPUTE_TYPES = {
  TURN_TRANSFER: 'turn_transfer',
  PAYMENT_DISCREPANCY: 'payment_discrepancy',
  PAYOUT_ISSUE: 'payout_issue',
  OTHER: 'other'
};

export const DISPUTE_STATUS = {
  FILED: 'filed',
  UNDER_REVIEW: 'under_review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  RESOLVED: 'resolved'
};

export const NOTIFICATION_TYPES = {
  PAYMENT_REMINDER_3DAYS: 'payment_reminder_3days',
  PAYMENT_WINDOW_CLOSING_1DAY: 'payment_window_closing_1day',
  PAYOUT_INCOMING_4DAYS: 'payout_incoming_4days',
  GROUP_INVITE: 'group_invite',
  PAYMENT_APPROVED: 'payment_approved',
  PAYOUT_COMPLETED: 'payout_completed',
  DISPUTE_RESOLVED: 'dispute_resolved',
  ADMIN_APPROVAL_NEEDED: 'admin_approval_needed'
};

export const ROLE = {
  ADMIN: 'admin',
  MEMBER: 'member'
};

export const MEMBER_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected'
};

export const DATE_FORMAT = 'MM-YYYY';
export const DATETIME_FORMAT = 'DD-MM-YYYY HH:mm';
