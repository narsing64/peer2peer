// backend/controllers/payoutController.js
const Payout = require('../models/Payout');
const Payment = require('../models/Payment');
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { PAYOUT_STATUS, PAYMENT_STATUS, NOTIFICATION_TYPES, ROLES } = require('../config/constants');

// @desc    Complete payout
// @route   POST /api/payouts/:payoutId/complete
// @access  Private (Admin only)
exports.completePayout = async (req, res, next) => {
  try {
    const { payoutId } = req.params;
    const { transactionReference } = req.body;
    const adminId = req.user._id;
    const payoutProof = req.file; // Assuming multer middleware

    const payout = await Payout.findById(payoutId);
    if (!payout) {
      return res.status(404).json({
        success: false,
        message: 'Payout not found'
      });
    }

    const group = await Group.findById(payout.groupId);
    if (group.adminId.toString() !== adminId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can complete payouts'
      });
    }

    // Update payout
    payout.payoutStatus = PAYOUT_STATUS.COMPLETED;
    payout.payoutDate = new Date();
    payout.payoutProofUrl = payoutProof ? `/uploads/${payoutProof.filename}` : null;
    payout.transactionReference = transactionReference;
    await payout.save();

    // Lock recipient from future selection
    await GroupMember.findOneAndUpdate(
      { groupId: payout.groupId, userId: payout.recipientId },
      { isLockedFromSelection: true }
    );

    // Update group's current payout month
    group.currentPayoutMonth += 1;
    
    // Set next recipient if available
    if (group.currentPayoutMonth < group.duration && group.turnOrder.length > 0) {
      const nextRecipientId = group.turnOrder[group.currentPayoutMonth];
      group.currentPayoutRecipientId = nextRecipientId;
      
      // Notify next recipient
      const recipient = await GroupMember.findOne({
        groupId: group._id,
        userId: nextRecipientId
      });
      
      if (recipient) {
        await Notification.create({
          recipientId: nextRecipientId,
          groupId: group._id,
          type: NOTIFICATION_TYPES.PAYOUT_INCOMING_4DAYS,
          title: 'Your Payout is Coming!',
          message: `You will receive the pot for next month in group "${group.groupName}"`,
          relatedId: payout._id
        });
      }
    } else {
      // Group completed
      group.groupStatus = 'completed';
    }
    
    await group.save();

    // Notify all members
    const members = await GroupMember.find({ groupId: group._id, role: ROLES.MEMBER });
    const recipient = await GroupMember.findOne({
      groupId: payout.groupId,
      userId: payout.recipientId
    }).populate('userId', 'fullName');

    for (const member of members) {
      await Notification.create({
        recipientId: member.userId,
        groupId: group._id,
        type: NOTIFICATION_TYPES.PAYOUT_COMPLETED,
        title: 'Payout Completed',
        message: `${recipient.userId.fullName} has received the pot of ${group.currency}${payout.totalPotAmount}`,
        relatedId: payout._id
      });
    }

    // Create audit log
    await AuditLog.create({
      groupId: group._id,
      userId: adminId,
      action: `Completed payout for cycle ${payout.cycleMonth + 1}`,
      actionType: 'payout_completed',
      details: { amount: payout.totalPotAmount, recipientId: payout.recipientId }
    });

    res.status(200).json({
      success: true,
      message: 'Payout completed successfully',
      data: payout
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payout for cycle
// @route   GET /api/payouts/:groupId/:cycleMonth
// @access  Private
exports.getPayoutByCycle = async (req, res, next) => {
  try {
    const { groupId, cycleMonth } = req.params;
    const userId = req.user._id;

    // Check if user is part of group
    const membership = await GroupMember.findOne({ groupId, userId });
    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    const payout = await Payout.findOne({
      groupId,
      cycleMonth: parseInt(cycleMonth)
    }).populate('recipientId', 'fullName email');

    if (!payout) {
      return res.status(404).json({
        success: false,
        message: 'Payout not found for this cycle'
      });
    }

    // Transform payout to match frontend expectations
    const transformedPayout = {
      payoutId: payout._id,
      recipientName: payout.recipientId.fullName,
      recipientEmail: payout.recipientId.email,
      cycleMonth: payout.cycleMonth,
      totalPotAmount: payout.totalPotAmount,
      payoutStatus: payout.payoutStatus, // Fixed: was payout.status
      payoutDate: payout.payoutDate,
      transactionReference: payout.transactionReference,
      payoutProofUrl: payout.payoutProofUrl
    };

    res.status(200).json({
      success: true,
      data: [transformedPayout] // Return as array for frontend compatibility
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create payout for cycle
// @route   POST /api/payouts
// @access  Private (Admin only)
exports.createPayout = async (req, res, next) => {
  try {
    const { groupId, cycleMonth, recipientId } = req.body;
    const adminId = req.user._id;

    const group = await Group.findById(groupId);
    if (group.adminId.toString() !== adminId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can create payouts'
      });
    }

    // Calculate total pot
    const payments = await Payment.find({
      groupId,
      cycleMonth,
      status: { $in: [PAYMENT_STATUS.APPROVED, PAYMENT_STATUS.PAID] }
    });

    const totalPotAmount = payments.reduce((sum, p) => sum + p.amount, 0);

    // Create payout
    const payout = await Payout.create({
      groupId,
      cycleMonth,
      recipientId,
      totalPotAmount,
      payoutStatus: PAYOUT_STATUS.SCHEDULED
    });

    res.status(201).json({
      success: true,
      message: 'Payout created successfully',
      data: payout
    });
  } catch (error) {
    next(error);
  }
};