// backend/utils/payoutHelper.js
const Payout = require('../models/Payout');
const Payment = require('../models/Payment');
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Notification = require('../models/Notification');
const { PAYOUT_STATUS, PAYMENT_STATUS, NOTIFICATION_TYPES, ROLES } = require('../config/constants');

/**
 * Check if all members have paid for a cycle and auto-create payout if ready
 * @param {String} groupId - Group ID
 * @param {Number} cycleMonth - Cycle month number
 */
exports.checkAndCreatePayout = async (groupId, cycleMonth) => {
  try {
    console.log(`🔍 Checking if payout should be created for group ${groupId}, cycle ${cycleMonth}`);
    
    const group = await Group.findById(groupId);
    if (!group) {
      console.log('❌ Group not found');
      throw new Error('Group not found');
    }

    // Check if payout already exists for this cycle
    const existingPayout = await Payout.findOne({ groupId, cycleMonth });
    if (existingPayout) {
      console.log(`✓ Payout already exists for cycle ${cycleMonth}`);
      return existingPayout; // Payout already exists
    }

    // Get all members (excluding admin who doesn't pay)
    const allMembers = await GroupMember.find({
      groupId,
      role: ROLES.MEMBER,
      joinStatus: 'accepted'
    });
    console.log(`📊 Total members in group: ${allMembers.length}`);

    // Get current payout recipient
    const recipientId = group.turnOrder[cycleMonth];
    if (!recipientId) {
      console.log(`⚠️ No recipient assigned for cycle ${cycleMonth}`);
      return null;
    }
    console.log(`👤 Recipient for this cycle: ${recipientId}`);

    // Members who need to pay (all except the recipient)
    const membersToPay = allMembers.filter(
      m => m.userId.toString() !== recipientId.toString()
    );
    console.log(`💰 Members who need to pay: ${membersToPay.length}`);

    // Get approved/paid payments for this cycle
    const payments = await Payment.find({
      groupId,
      cycleMonth,
      status: { $in: [PAYMENT_STATUS.APPROVED, PAYMENT_STATUS.PAID] }
    });
    console.log(`✅ Payments received: ${payments.length}`);

    // Check if all required members have paid
    if (payments.length < membersToPay.length) {
      console.log(`⏳ Not all members paid yet: ${payments.length}/${membersToPay.length} - Waiting for more payments`);
      return null; // Not ready yet
    }
    
    console.log(`🎉 All members have paid! Creating payout...`);


    // Calculate total pot amount
    const totalPotAmount = payments.reduce((sum, p) => sum + p.amount, 0);

    if (totalPotAmount === 0) {
      console.log('Total pot amount is zero, cannot create payout');
      return null;
    }

    // Create payout
    const payout = await Payout.create({
      groupId,
      cycleMonth,
      recipientId,
      totalPotAmount,
      payoutStatus: PAYOUT_STATUS.SCHEDULED
    });

    console.log(`✅ Auto-created payout for cycle ${cycleMonth}, amount: ${totalPotAmount}, ID: ${payout._id}`);

    // Notify recipient
    await Notification.create({
      recipientId,
      groupId,
      type: NOTIFICATION_TYPES.PAYOUT_INCOMING_4DAYS,
      title: 'Payout Ready!',
      message: `All members have paid! Your payout of ${group.currency}${totalPotAmount} is scheduled for cycle ${cycleMonth + 1}`,
      relatedId: payout._id
    });

    // Notify admin
    await Notification.create({
      recipientId: group.adminId,
      groupId,
      type: NOTIFICATION_TYPES.ADMIN_APPROVAL_NEEDED,
      title: 'Payout Ready for Disbursement',
      message: `All payments received for cycle ${cycleMonth + 1}. Ready to complete payout.`,
      relatedId: payout._id
    });

    return payout;
  } catch (error) {
    console.error('Error in checkAndCreatePayout:', error);
    throw error;
  }
};

/**
 * Initialize turn order for a group
 * @param {Object} group - Group object
 * @param {String} turnOrderPolicy - Turn order policy (fixed, randomized, admin_approval)
 */
exports.initializeTurnOrder = async (group, turnOrderPolicy) => {
  try {
    const members = await GroupMember.find({
      groupId: group._id,
      role: ROLES.MEMBER,
      joinStatus: 'accepted'
    });

    if (members.length === 0) {
      return [];
    }

    let turnOrder = [];

    switch (turnOrderPolicy) {
      case 'fixed':
        // First come, first serve (order of joining)
        turnOrder = members
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
          .map(m => m.userId);
        break;

      case 'randomized':
        // Random shuffle
        turnOrder = members
          .map(m => ({ userId: m.userId, sort: Math.random() }))
          .sort((a, b) => a.sort - b.sort)
          .map(m => m.userId);
        break;

      case 'admin_approval':
        // Admin will manually set the order, leave empty for now
        turnOrder = [];
        break;

      default:
        turnOrder = members.map(m => m.userId);
    }

    return turnOrder;
  } catch (error) {
    console.error('Error initializing turn order:', error);
    throw error;
  }
};

/**
 * Set the current payout recipient based on turn order
 * @param {String} groupId - Group ID
 */
exports.setCurrentRecipient = async (groupId) => {
  try {
    const group = await Group.findById(groupId);
    if (!group) {
      throw new Error('Group not found');
    }

    if (group.turnOrder.length === 0) {
      console.log('Turn order not initialized yet');
      return null;
    }

    const recipientId = group.turnOrder[group.currentPayoutMonth];
    if (recipientId) {
      group.currentPayoutRecipientId = recipientId;
      await group.save();
      return recipientId;
    }

    return null;
  } catch (error) {
    console.error('Error setting current recipient:', error);
    throw error;
  }
};

