// backend/utils/notificationScheduler.js
const cron = require('node-cron');
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const { sendEmail } = require('./emailService');
const { getPaymentWindowDates, daysUntil } = require('./helpers');
const { NOTIFICATION_TYPES, ROLES, PAYMENT_STATUS } = require('../config/constants');
const notificationConfig = require('../config/notificationConfig');

// Run every day at 9:00 AM
const scheduleNotifications = () => {
  cron.schedule('0 9 * * *', async () => {
    console.log('Running scheduled notifications...');
    
    try {
      const activeGroups = await Group.find({ groupStatus: 'active' });

      for (const group of activeGroups) {
        const currentMonth = group.currentPayoutMonth;
        const windowDates = getPaymentWindowDates(
          group.startMonth,
          currentMonth,
          group.paymentWindow.endDay
        );

        const daysToStart = daysUntil(windowDates.startDate);
        const daysToEnd = daysUntil(windowDates.endDate);

        // Get all members except admin
        const members = await GroupMember.find({
          groupId: group._id,
          role: ROLES.MEMBER,
          joinStatus: 'accepted'
        }).populate('userId', 'fullName email');

        // 3 days before payment window opens
        if (daysToStart === 3) {
          for (const member of members) {
            const notification = {
              recipientId: member.userId._id,
              groupId: group._id,
              type: NOTIFICATION_TYPES.PAYMENT_REMINDER_3DAYS,
              title: 'Payment Reminder - Due in 3 Days',
              message: `Payment of ${group.currency}${group.monthlyContribution} is due in 3 days for group "${group.groupName}"`
            };

            await Notification.create(notification);

            // Send email
            const template = notificationConfig.templates.payment_reminder_3days;
            await sendEmail(
              member.userId.email,
              template.subject,
              template.message({
                userName: member.userId.fullName,
                currency: group.currency,
                amount: group.monthlyContribution,
                dueDate: windowDates.startDate.toDateString(),
                groupName: group.groupName
              })
            );
          }
        }

        // 1 day before payment window closes
        if (daysToEnd === 1) {
          const payments = await Payment.find({
            groupId: group._id,
            cycleMonth: currentMonth
          });

          const paidMemberIds = payments
            .filter(p => p.status === PAYMENT_STATUS.APPROVED || p.status === PAYMENT_STATUS.PAID)
            .map(p => p.memberId.toString());

          // Notify members who haven't paid
          for (const member of members) {
            if (!paidMemberIds.includes(member.userId._id.toString())) {
              const notification = {
                recipientId: member.userId._id,
                groupId: group._id,
                type: NOTIFICATION_TYPES.PAYMENT_WINDOW_CLOSING_1DAY,
                title: 'Urgent: Payment Window Closing Tomorrow',
                message: `Payment window closes tomorrow! Pay ${group.currency}${group.monthlyContribution} immediately to avoid penalty of ${group.currency}${group.penaltyRules}`
              };

              await Notification.create(notification);

              // Send email
              const template = notificationConfig.templates.payment_window_closing_1day;
              await sendEmail(
                member.userId.email,
                template.subject,
                template.message({
                  userName: member.userId.fullName,
                  currency: group.currency,
                  amount: group.monthlyContribution,
                  groupName: group.groupName,
                  penalty: group.penaltyRules
                })
              );
            }
          }
        }

        // 4 days before next cycle starts (notify payout recipient)
        const nextCycleStart = new Date(windowDates.startDate);
        nextCycleStart.setMonth(nextCycleStart.getMonth() + 1);
        const daysToNextCycle = daysUntil(nextCycleStart);

        if (daysToNextCycle === 4 && group.currentPayoutRecipientId) {
          const recipient = await GroupMember.findOne({
            groupId: group._id,
            userId: group.currentPayoutRecipientId
          }).populate('userId', 'fullName email');

          if (recipient) {
            const totalPot = group.monthlyContribution * group.groupSize; // groupSize represents members excluding admin

            const notification = {
              recipientId: recipient.userId._id,
              groupId: group._id,
              type: NOTIFICATION_TYPES.PAYOUT_INCOMING_4DAYS,
              title: 'Your Payout is Coming!',
              message: `You will receive the pot of ${group.currency}${totalPot} in 4 days. Please check the website for details.`
            };

            await Notification.create(notification);

            // Send email
            const template = notificationConfig.templates.payout_incoming_4days;
            await sendEmail(
              recipient.userId.email,
              template.subject,
              template.message({
                userName: recipient.userId.fullName,
                currency: group.currency,
                potAmount: totalPot,
                groupName: group.groupName
              })
            );
          }
        }
      }

      console.log('Scheduled notifications completed');
    } catch (error) {
      console.error('Error in scheduled notifications:', error);
    }
  });

  console.log('Notification scheduler initialized');
};

module.exports = { scheduleNotifications };