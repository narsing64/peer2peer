// backend/config/notificationConfig.js

module.exports = {
  email: {
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    },
    from: process.env.EMAIL_USER || 'noreply@peer2loan.com'
  },

  sms: {
    apiKey: process.env.SMS_API_KEY,
    senderId: process.env.SMS_SENDER_ID || 'Peer2Loan',
    enabled: process.env.SMS_ENABLED === 'true'
  },

  // Notification templates
  templates: {
    payment_reminder_3days: {
      subject: 'Payment Reminder - Due in 3 Days',
      message: (data) => `Hi ${data.userName}, you have to pay ${data.currency}${data.amount} on ${data.dueDate} for group "${data.groupName}". Please ensure timely payment to avoid penalties.`
    },
    payment_window_closing_1day: {
      subject: 'Urgent: Payment Window Closing Tomorrow',
      message: (data) => `Hi ${data.userName}, the payment window for group "${data.groupName}" closes tomorrow. Please pay ${data.currency}${data.amount} immediately to avoid penalty of ${data.currency}${data.penalty}.`
    },
    payout_incoming_4days: {
      subject: 'Your Payout is Coming!',
      message: (data) => `Hi ${data.userName}, great news! You will receive the pot of ${data.currency}${data.potAmount} for group "${data.groupName}" in 4 days. Please check the website for details.`
    },
    group_invite: {
      subject: 'Group Invitation',
      message: (data) => `${data.adminName} invites you to join the group "${data.groupName}". Please accept or reject the invitation.`
    },
    payment_approved: {
      subject: 'Payment Approved',
      message: (data) => `Your payment of ${data.currency}${data.amount} for group "${data.groupName}" has been approved by the admin.`
    },
    payout_completed: {
      subject: 'Payout Completed',
      message: (data) => `The payout of ${data.currency}${data.amount} has been completed for ${data.recipientName} in group "${data.groupName}". Check the payout proof on the platform.`
    },
    dispute_resolved: {
      subject: 'Dispute Resolved',
      message: (data) => `Your dispute for group "${data.groupName}" has been resolved by the admin. Response: ${data.adminResponse}`
    },
    admin_approval_needed: {
      subject: 'Action Required: Payment Approval',
      message: (data) => `${data.memberName} has submitted payment proof for group "${data.groupName}". Please review and approve.`
    }
  }
};