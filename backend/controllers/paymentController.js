// backend/controllers/paymentController.js
const Payment = require('../models/Payment');
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { isPaymentWindowClosed } = require('../utils/helpers');
const { PAYMENT_STATUS, NOTIFICATION_TYPES, ROLES } = require('../config/constants');

// @desc    Submit payment proof
// @route   POST /api/payments
// @access  Private
exports.submitPayment = async (req, res, next) => {
  try {
    const { groupId, cycleMonth, amount } = req.body;
    const memberId = req.user._id;
    const paymentProof = req.file; // Assuming multer middleware is used

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Check if user is a member
    const membership = await GroupMember.findOne({
      groupId,
      userId: memberId,
      role: ROLES.MEMBER
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    // Check if payment already exists
    const existingPayment = await Payment.findOne({ groupId, cycleMonth, memberId });
    if (existingPayment && existingPayment.status !== PAYMENT_STATUS.PENDING) {
      return res.status(400).json({
        success: false,
        message: 'Payment already submitted for this cycle'
      });
    }

    // Check if amount matches monthly contribution
    if (amount !== group.monthlyContribution) {
      return res.status(400).json({
        success: false,
        message: `Payment amount must be ${group.currency}${group.monthlyContribution}`
      });
    }

    // Check if window is closed (apply penalty)
    const windowClosed = isPaymentWindowClosed(
      group.startMonth,
      cycleMonth,
      group.paymentWindow.endDay
    );

    const penalty = windowClosed ? group.penaltyRules : 0;

    // Create or update payment
    let payment;
    if (existingPayment) {
      payment = await Payment.findByIdAndUpdate(
        existingPayment._id,
        {
          amount: amount + penalty,
          status: PAYMENT_STATUS.PENDING_APPROVAL,
          paymentProofUrl: paymentProof ? `/uploads/${paymentProof.filename}` : null,
          submissionDate: new Date(),
          penalty
        },
        { new: true }
      );
    } else {
      payment = await Payment.create({
        groupId,
        cycleMonth,
        memberId,
        amount: amount + penalty,
        status: PAYMENT_STATUS.PENDING_APPROVAL,
        paymentProofUrl: paymentProof ? `/uploads/${paymentProof.filename}` : null,
        submissionDate: new Date(),
        penalty
      });
    }

    // Notify admin for approval
    await Notification.create({
      recipientId: group.adminId,
      groupId,
      type: NOTIFICATION_TYPES.ADMIN_APPROVAL_NEEDED,
      title: 'Payment Approval Needed',
      message: `${req.user.fullName} has submitted payment proof for cycle ${cycleMonth + 1}`,
      relatedId: payment._id
    });

    // Create audit log
    await AuditLog.create({
      groupId,
      userId: memberId,
      action: `Submitted payment for cycle ${cycleMonth + 1}`,
      actionType: 'payment_submitted',
      details: { amount, penalty }
    });

    res.status(201).json({
      success: true,
      message: windowClosed 
        ? `Payment submitted with penalty of ${group.currency}${penalty}` 
        : 'Payment submitted successfully',
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve payment
// @route   PUT /api/payments/:paymentId/approve
// @access  Private (Admin only)
exports.approvePayment = async (req, res, next) => {
  try {
    const { paymentId } = req.params;
    const adminId = req.user._id;

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    const group = await Group.findById(payment.groupId);
    if (group.adminId.toString() !== adminId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can approve payments'
      });
    }

    // Update payment status
    payment.status = PAYMENT_STATUS.APPROVED;
    payment.paymentDate = new Date();
    await payment.save();

    // Notify member
    await Notification.create({
      recipientId: payment.memberId,
      groupId: payment.groupId,
      type: NOTIFICATION_TYPES.PAYMENT_APPROVED,
      title: 'Payment Approved',
      message: `Your payment for cycle ${payment.cycleMonth + 1} has been approved`,
      relatedId: payment._id
    });

    // Create audit log
    await AuditLog.create({
      groupId: payment.groupId,
      userId: adminId,
      action: `Approved payment for cycle ${payment.cycleMonth + 1}`,
      actionType: 'payment_approved',
      details: { paymentId, amount: payment.amount }
    });

    res.status(200).json({
      success: true,
      message: 'Payment approved successfully',
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payments for a cycle
// @route   GET /api/payments/:groupId/:cycleMonth
// @access  Private
exports.getPaymentsByCycle = async (req, res, next) => {
  try {
    const { groupId, cycleMonth } = req.params;
    const userId = req.user._id;

    // Check if user is part of group
    const membership = await GroupMember.findOne({
      groupId,
      userId
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    const payments = await Payment.find({
      groupId,
      cycleMonth: parseInt(cycleMonth)
    }).populate('memberId', 'fullName email');

    res.status(200).json({
      success: true,
      data: payments
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payment status summary for cycle
// @route   GET /api/payments/:groupId/:cycleMonth/summary
// @access  Private
exports.getPaymentSummary = async (req, res, next) => {
  try {
    const { groupId, cycleMonth } = req.params;

    const group = await Group.findById(groupId);
    const members = await GroupMember.find({
      groupId,
      role: ROLES.MEMBER,
      joinStatus: 'accepted'
    });

    const payments = await Payment.find({
      groupId,
      cycleMonth: parseInt(cycleMonth)
    });

    const totalMembers = members.length;
    const paidCount = payments.filter(p => 
      p.status === PAYMENT_STATUS.APPROVED || p.status === PAYMENT_STATUS.PAID
    ).length;
    const pendingCount = totalMembers - paidCount;
    const totalPot = payments
      .filter(p => p.status === PAYMENT_STATUS.APPROVED || p.status === PAYMENT_STATUS.PAID)
      .reduce((sum, p) => sum + p.amount, 0);

    res.status(200).json({
      success: true,
      data: {
        totalMembers,
        paidCount,
        pendingCount,
        totalPot,
        paymentStatus: `${paidCount}/${totalMembers} paid`
      }
    });
  } catch (error) {
    next(error);
  }
};