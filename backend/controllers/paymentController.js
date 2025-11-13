// backend/controllers/paymentController.js
const Payment = require('../models/Payment');
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { isPaymentWindowClosed } = require('../utils/helpers');
const { checkAndCreatePayout } = require('../utils/payoutHelper');
const { PAYMENT_STATUS, NOTIFICATION_TYPES, ROLES, JOIN_STATUS } = require('../config/constants');

// @desc    Submit payment proof
// @route   POST /api/payments
// @access  Private
exports.submitPayment = async (req, res, next) => {
  try {
    const { groupId, cycleMonth, amount, notes } = req.body;
    const memberId = req.user._id;
    const paymentProof = req.file; // Multer middleware processes the file
    
    // Basic validation
    if (!groupId || cycleMonth === undefined || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: groupId, cycleMonth, and amount are required'
      });
    }
    
    // Parse numeric values (FormData sends as strings)
    const parsedAmount = parseFloat(amount);
    const parsedCycleMonth = parseInt(cycleMonth);

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Handle both populated and non-populated adminId
    let adminIdStr;
    if (group.adminId) {
      if (group.adminId._id) {
        // Populated adminId
        adminIdStr = group.adminId._id.toString();
      } else {
        // Non-populated adminId (ObjectId)
        adminIdStr = group.adminId.toString();
      }
    } else {
      adminIdStr = null;
    }
    
    const userIdStr = memberId.toString();
    
    // Check if user is the admin of the group
    const isGroupAdmin = adminIdStr && adminIdStr === userIdStr;
    
    // Check if user is a member (admin should also have a GroupMember record, but check both)
    const membership = await GroupMember.findOne({
      groupId,
      userId: memberId
    });

    // Allow if user is group admin OR has a membership record
    if (!isGroupAdmin && !membership) {
      console.error('Payment submission denied:', {
        userId: userIdStr,
        adminId: adminIdStr,
        isGroupAdmin,
        hasMembership: !!membership,
        groupId: groupId.toString()
      });
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    // Determine if user is admin (check both membership role and group adminId)
    const isAdmin = isGroupAdmin || (membership && membership.role === ROLES.ADMIN);
    
    // Calculate expected payment amount
    // Admin pays full pot amount: groupSize * monthlyContribution (groupSize = members excluding admin)
    // Members pay: monthlyContribution
    const expectedAmount = isAdmin 
      ? group.groupSize * group.monthlyContribution
      : group.monthlyContribution;

    // Check if payment already exists
    const existingPayment = await Payment.findOne({ groupId, cycleMonth: parsedCycleMonth, memberId });
    if (existingPayment && existingPayment.status !== PAYMENT_STATUS.PENDING && existingPayment.status !== PAYMENT_STATUS.PENDING_APPROVAL) {
      return res.status(400).json({
        success: false,
        message: 'Payment already submitted for this cycle'
      });
    }

    // Check if amount matches expected contribution
    if (Math.abs(parsedAmount - expectedAmount) > 0.01) { // Allow small floating point differences
      return res.status(400).json({
        success: false,
        message: isAdmin 
          ? `Admin payment amount must be ${group.currency}${expectedAmount} (full pot: ${group.groupSize} members × ${group.currency}${group.monthlyContribution})`
          : `Payment amount must be ${group.currency}${group.monthlyContribution}`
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
          amount: parsedAmount + penalty,
          status: PAYMENT_STATUS.PENDING_APPROVAL,
          paymentProofUrl: paymentProof ? `/uploads/${paymentProof.filename}` : null,
          submissionDate: new Date(),
          penalty,
          notes: notes || ''
        },
        { new: true }
      );
    } else {
      payment = await Payment.create({
        groupId,
        cycleMonth: parsedCycleMonth,
        memberId,
        amount: parsedAmount + penalty,
        status: PAYMENT_STATUS.PENDING_APPROVAL,
        paymentProofUrl: paymentProof ? `/uploads/${paymentProof.filename}` : null,
        submissionDate: new Date(),
        penalty,
        notes: notes || ''
      });
    }

    // Notify admin for approval (unless admin is submitting their own payment)
    if (!isAdmin) {
      await Notification.create({
        recipientId: group.adminId,
        groupId,
        type: NOTIFICATION_TYPES.ADMIN_APPROVAL_NEEDED,
        title: 'Payment Approval Needed',
        message: `${req.user.fullName} has submitted payment proof for cycle ${cycleMonth + 1}`,
        relatedId: payment._id
      });
    } else {
      // For admin payments, auto-approve since admin is submitting their own payment
      payment.status = PAYMENT_STATUS.APPROVED;
      payment.paymentDate = new Date();
      await payment.save();
      
      // Notify members that admin has paid
      const members = await GroupMember.find({
        groupId,
        role: ROLES.MEMBER,
        joinStatus: JOIN_STATUS.ACCEPTED
      });
      
      for (const member of members) {
        await Notification.create({
          recipientId: member.userId,
          groupId,
          type: NOTIFICATION_TYPES.PAYMENT_APPROVED,
          title: 'Admin Payment Received',
          message: `Admin has submitted payment for cycle ${cycleMonth + 1}`,
          relatedId: payment._id
        });
      }
      
      // Check if all payments are in and auto-create payout
      try {
        await checkAndCreatePayout(groupId, parsedCycleMonth);
      } catch (payoutError) {
        console.error('Error auto-creating payout after admin payment:', payoutError);
        // Don't fail the payment submission if payout creation fails
      }
    }

    // Create audit log
    await AuditLog.create({
      groupId,
      userId: memberId,
      action: isAdmin 
        ? `Admin submitted full pot payment for cycle ${cycleMonth + 1}`
        : `Submitted payment for cycle ${cycleMonth + 1}`,
      actionType: 'payment_submitted',
      details: { amount, penalty, isAdmin }
    });

    res.status(201).json({
      success: true,
      message: isAdmin
        ? (windowClosed 
          ? `Admin payment (full pot) submitted with penalty of ${group.currency}${penalty}` 
          : 'Admin payment (full pot) submitted and approved successfully')
        : (windowClosed 
          ? `Payment submitted with penalty of ${group.currency}${penalty}` 
          : 'Payment submitted successfully'),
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

    // Check if all payments are in and auto-create payout
    try {
      await checkAndCreatePayout(payment.groupId, payment.cycleMonth);
    } catch (payoutError) {
      console.error('Error auto-creating payout:', payoutError);
      // Don't fail the payment approval if payout creation fails
    }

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

    // Transform payments to match frontend expectations
    const transformedPayments = payments.map(p => ({
      paymentId: p._id,
      memberName: p.memberId.fullName,
      memberEmail: p.memberId.email,
      amount: p.amount,
      penalty: p.penalty || 0,
      status: p.status,
      submissionDate: p.submissionDate,
      paymentDate: p.paymentDate,
      paymentProofUrl: p.paymentProofUrl,
      notes: p.notes
    }));

    res.status(200).json({
      success: true,
      data: transformedPayments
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
      joinStatus: JOIN_STATUS.ACCEPTED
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

// @desc    Get group ledger (all transactions across all months)
// @route   GET /api/payments/ledger/group/:groupId
// @access  Private
exports.getGroupLedger = async (req, res, next) => {
  try {
    const { groupId } = req.params;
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

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Get all payments for the group
    const payments = await Payment.find({ groupId })
      .populate('memberId', 'fullName email')
      .sort({ cycleMonth: 1, createdAt: 1 });

    // Get all members
    const members = await GroupMember.find({
      groupId,
      joinStatus: JOIN_STATUS.ACCEPTED
    }).populate('userId', 'fullName email');

    // Organize by month
    const ledgerByMonth = {};
    const memberMap = {};

    members.forEach(member => {
      memberMap[member.userId._id.toString()] = {
        fullName: member.userId.fullName,
        email: member.userId.email,
        memberId: member._id
      };
    });

    payments.forEach(payment => {
      const month = payment.cycleMonth;
      if (!ledgerByMonth[month]) {
        ledgerByMonth[month] = [];
      }

      const member = memberMap[payment.memberId._id.toString()] || {
        fullName: payment.memberId.fullName,
        email: payment.memberId.email
      };

      ledgerByMonth[month].push({
        transactionId: payment._id,
        memberId: payment.memberId._id,
        memberName: member.fullName,
        memberEmail: member.email,
        amount: payment.amount,
        baseAmount: payment.amount - (payment.penalty || 0),
        penalty: payment.penalty || 0,
        status: payment.status,
        submissionDate: payment.submissionDate,
        paymentDate: payment.paymentDate,
        paymentProofUrl: payment.paymentProofUrl,
        notes: payment.notes,
        cycleMonth: payment.cycleMonth
      });
    });

    // Add missing months with empty arrays
    for (let month = 0; month < group.duration; month++) {
      if (!ledgerByMonth[month]) {
        ledgerByMonth[month] = [];
      }
    }

    // Calculate totals
    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalPenalty = payments.reduce((sum, p) => sum + (p.penalty || 0), 0);
    const totalBase = totalAmount - totalPenalty;

    res.status(200).json({
      success: true,
      data: {
        groupId: group._id,
        groupName: group.groupName,
        currency: group.currency,
        duration: group.duration,
        ledgerByMonth,
        totals: {
          totalAmount,
          totalBase,
          totalPenalty,
          transactionCount: payments.length
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get member ledger (single member transactions)
// @route   GET /api/payments/ledger/member/:groupId/:memberId
// @access  Private
exports.getMemberLedger = async (req, res, next) => {
  try {
    const { groupId, memberId } = req.params;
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

    // Check if requesting own ledger or is admin
    const group = await Group.findById(groupId);
    const isAdmin = group.adminId.toString() === userId.toString();
    const isOwnLedger = memberId === userId.toString();

    if (!isAdmin && !isOwnLedger) {
      return res.status(403).json({
        success: false,
        message: 'You can only view your own ledger'
      });
    }

    // Get member info
    const member = await GroupMember.findOne({
      groupId,
      userId: memberId
    }).populate('userId', 'fullName email');

    if (!member) {
      return res.status(404).json({
        success: false,
        message: 'Member not found'
      });
    }

    // Get the actual userId (handle both populated and non-populated cases)
    const actualUserId = member.userId._id || member.userId;

    // Get all payments for this member using the actual userId
    const payments = await Payment.find({
      groupId,
      memberId: actualUserId
    }).sort({ cycleMonth: 1, createdAt: 1 });

    // Transform payments
    const transactions = payments.map(payment => ({
      transactionId: payment._id,
      cycleMonth: payment.cycleMonth,
      amount: payment.amount,
      baseAmount: payment.amount - (payment.penalty || 0),
      penalty: payment.penalty || 0,
      status: payment.status,
      submissionDate: payment.submissionDate,
      paymentDate: payment.paymentDate,
      paymentProofUrl: payment.paymentProofUrl,
      notes: payment.notes
    }));

    // Calculate totals
    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalPenalty = payments.reduce((sum, p) => sum + (p.penalty || 0), 0);
    const totalBase = totalAmount - totalPenalty;
    const paidCount = payments.filter(p => 
      p.status === PAYMENT_STATUS.APPROVED || p.status === PAYMENT_STATUS.PAID
    ).length;
    const pendingCount = payments.filter(p => 
      p.status === PAYMENT_STATUS.PENDING || p.status === PAYMENT_STATUS.PENDING_APPROVAL
    ).length;

    res.status(200).json({
      success: true,
      data: {
        memberId: member.userId._id,
        memberName: member.userId.fullName,
        memberEmail: member.userId.email,
        groupId: group._id,
        groupName: group.groupName,
        currency: group.currency,
        transactions,
        totals: {
          totalAmount,
          totalBase,
          totalPenalty,
          paidCount,
          pendingCount,
          transactionCount: payments.length
        }
      }
    });
  } catch (error) {
    next(error);
  }
};