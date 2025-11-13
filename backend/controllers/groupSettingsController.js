// backend/controllers/groupSettingsController.js
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Payment = require('../models/Payment');
const { GROUP_STATUS, JOIN_STATUS, ROLES } = require('../config/constants');

// @desc    Update group settings (toggles)
// @route   PUT /api/groups/:groupId/settings
// @access  Private (Admin only)
exports.updateGroupSettings = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;
    const settings = req.body;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is admin
    if (group.adminId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can update settings'
      });
    }

    // Update settings
    if (settings.gracePeriod !== undefined) {
      group.settings.gracePeriod = { ...group.settings.gracePeriod, ...settings.gracePeriod };
    }
    if (settings.autoReminders !== undefined) {
      group.settings.autoReminders = { ...group.settings.autoReminders, ...settings.autoReminders };
    }
    if (settings.lateFeeFormula !== undefined) {
      group.settings.lateFeeFormula = { ...group.settings.lateFeeFormula, ...settings.lateFeeFormula };
    }
    if (settings.replacementMemberRules !== undefined) {
      group.settings.replacementMemberRules = { ...group.settings.replacementMemberRules, ...settings.replacementMemberRules };
    }
    if (settings.disputeFlagging !== undefined) {
      group.settings.disputeFlagging = { ...group.settings.disputeFlagging, ...settings.disputeFlagging };
    }
    if (settings.productivityMetrics !== undefined) {
      group.productivityMetrics = { ...group.productivityMetrics, ...settings.productivityMetrics };
    }

    await group.save();

    res.status(200).json({
      success: true,
      message: 'Group settings updated successfully',
      data: group.settings
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update turn order (drag and drop)
// @route   PUT /api/groups/:groupId/turn-order
// @access  Private (Admin only)
exports.updateTurnOrder = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { turnOrder } = req.body;
    const userId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is admin
    if (group.adminId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can update turn order'
      });
    }

    // Verify turn order policy is fixed or admin_approval
    if (group.turnOrderPolicy !== 'fixed' && group.turnOrderPolicy !== 'admin_approval') {
      return res.status(400).json({
        success: false,
        message: 'Turn order can only be manually updated for fixed or admin_approval policies'
      });
    }

    // Verify all members are valid (excluding admin)
    // groupSize represents members excluding admin
    const members = await GroupMember.find({
      groupId,
      joinStatus: JOIN_STATUS.ACCEPTED,
      role: ROLES.MEMBER  // Exclude admin from validation
    });

    const memberUserIds = members.map(m => m.userId.toString());
    const turnOrderUserIds = turnOrder ? turnOrder.map(id => id.toString()) : [];

    // Debug logging
    console.log('Turn order validation:', {
      groupId: groupId.toString(),
      groupName: group.groupName,
      groupSize: group.groupSize,
      turnOrderLength: turnOrderUserIds.length,
      expectedLength: group.groupSize,
      actualMemberCount: memberUserIds.length,
      turnOrderIds: turnOrderUserIds,
      memberIds: memberUserIds
    });

    // Validate turn order
    // groupSize represents members excluding admin
    if (!Array.isArray(turnOrder)) {
      return res.status(400).json({
        success: false,
        message: 'Turn order must be an array.'
      });
    }

    // Allow turn order to be saved even if not all members have joined yet
    // But it must match the current member count, not exceed it, and not exceed groupSize
    if (turnOrder.length > group.groupSize) {
      return res.status(400).json({
        success: false,
        message: `Invalid turn order length. Cannot exceed group size of ${group.groupSize} members (excluding admin), but got ${turnOrder.length}.`
      });
    }

    if (turnOrder.length !== memberUserIds.length) {
      return res.status(400).json({
        success: false,
        message: `Invalid turn order length. Expected ${memberUserIds.length} members (current accepted members excluding admin), but got ${turnOrder.length}. Group size allows up to ${group.groupSize} members.`
      });
    }

    // Check if all turn order IDs are valid members (excluding admin)
    const invalidIds = turnOrderUserIds.filter(id => !memberUserIds.includes(id));
    if (invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid member IDs in turn order: ${invalidIds.join(', ')}. Turn order must only contain members (excluding admin).`
      });
    }

    // Check if all members are included in turn order
    const missingMembers = memberUserIds.filter(id => !turnOrderUserIds.includes(id));
    if (missingMembers.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Turn order is incomplete. Missing ${missingMembers.length} member(s). All members (excluding admin) must be included.`
      });
    }

    // Update turn order
    group.turnOrder = turnOrder;
    
    // Update current recipient if needed
    if (group.currentPayoutMonth < turnOrder.length) {
      group.currentPayoutRecipientId = turnOrder[group.currentPayoutMonth];
    }

    await group.save();

    res.status(200).json({
      success: true,
      message: 'Turn order updated successfully',
      data: {
        turnOrder: group.turnOrder,
        currentPayoutRecipientId: group.currentPayoutRecipientId
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request payout approval (need-based)
// @route   POST /api/groups/:groupId/payout-approval
// @access  Private
exports.requestPayoutApproval = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { reason, priority, requestedMonth } = req.body;
    const userId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is a member
    const membership = await GroupMember.findOne({
      groupId,
      userId,
      joinStatus: 'accepted'
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    // Verify turn order policy is admin_approval
    if (group.turnOrderPolicy !== 'admin_approval') {
      return res.status(400).json({
        success: false,
        message: 'Payout approval requests are only available for admin_approval policy'
      });
    }

    // Create approval request
    const approvalRequest = {
      requestedBy: userId,
      reason: reason || 'Need-based payout request',
      priority: priority || 'medium',
      requestedMonth: requestedMonth || group.currentPayoutMonth,
      status: 'pending',
      createdAt: new Date()
    };

    group.payoutApprovalRequests.push(approvalRequest);
    await group.save();

    res.status(201).json({
      success: true,
      message: 'Payout approval request submitted successfully',
      data: approvalRequest
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Review payout approval request
// @route   PUT /api/groups/:groupId/payout-approval/:requestId
// @access  Private (Admin only)
exports.reviewPayoutApproval = async (req, res, next) => {
  try {
    const { groupId, requestId } = req.params;
    const { status, turnOrderIndex } = req.body;
    const userId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is admin
    if (group.adminId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can review approval requests'
      });
    }

    // Find the approval request
    const request = group.payoutApprovalRequests.id(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Approval request not found'
      });
    }

    // Update request status
    request.status = status;
    request.reviewedAt = new Date();
    request.reviewedBy = userId;

    // If approved and turnOrderIndex provided, update turn order
    if (status === 'approved' && turnOrderIndex !== undefined) {
      // Ensure turn order exists
      if (!group.turnOrder || group.turnOrder.length === 0) {
        group.turnOrder = [];
      }

      // Insert or update at specified index
      const memberIndex = group.turnOrder.findIndex(
        id => id.toString() === request.requestedBy.toString()
      );

      if (memberIndex === -1) {
        // Member not in turn order, insert at specified index
        group.turnOrder.splice(turnOrderIndex, 0, request.requestedBy);
      } else {
        // Member already in turn order, move to new position
        group.turnOrder.splice(memberIndex, 1);
        group.turnOrder.splice(turnOrderIndex, 0, request.requestedBy);
      }

      // Update current recipient if needed
      if (group.currentPayoutMonth < group.turnOrder.length) {
        group.currentPayoutRecipientId = group.turnOrder[group.currentPayoutMonth];
      }
    }

    await group.save();

    res.status(200).json({
      success: true,
      message: `Approval request ${status} successfully`,
      data: request
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get productivity metrics for group members
// @route   GET /api/groups/:groupId/productivity
// @access  Private
exports.getProductivityMetrics = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is a member
    const membership = await GroupMember.findOne({
      groupId,
      userId,
      joinStatus: 'accepted'
    });

    if (!membership && group.adminId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    // Get all members
    const members = await GroupMember.find({
      groupId,
      joinStatus: JOIN_STATUS.ACCEPTED
    }).populate('userId', 'fullName email');

    // Get all payments
    const payments = await Payment.find({ groupId });

    // Calculate metrics for each member
    const metrics = members.map(member => {
      const memberPayments = payments.filter(
        p => p.memberId.toString() === member.userId._id.toString()
      );

      const totalPayments = memberPayments.length;
      const onTimePayments = memberPayments.filter(p => {
        if (!p.submissionDate) return false;
        const paymentDate = new Date(p.submissionDate);
        const windowEnd = new Date(group.startMonth);
        windowEnd.setMonth(windowEnd.getMonth() + p.cycleMonth);
        windowEnd.setDate(group.paymentWindow.endDay);
        return paymentDate <= windowEnd;
      }).length;

      const latePayments = memberPayments.filter(p => p.status === 'late_paid').length;
      const pendingPayments = memberPayments.filter(
        p => p.status === 'pending' || p.status === 'pending_approval'
      ).length;

      const totalPenalty = memberPayments.reduce((sum, p) => sum + (p.penalty || 0), 0);
      const punctualityRate = totalPayments > 0 ? (onTimePayments / totalPayments) * 100 : 0;

      return {
        memberId: member.userId._id,
        memberName: member.userId.fullName,
        memberEmail: member.userId.email,
        totalPayments,
        onTimePayments,
        latePayments,
        pendingPayments,
        totalPenalty,
        punctualityRate: punctualityRate.toFixed(2),
        isLocked: member.isLockedFromSelection || false
      };
    });

    res.status(200).json({
      success: true,
      data: {
        groupId: group._id,
        groupName: group.groupName,
        metrics,
        productivityEnabled: group.productivityMetrics.enabled
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Close group
// @route   PUT /api/groups/:groupId/close
// @access  Private (Admin only)
exports.closeGroup = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { reason } = req.body;
    const userId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is admin - handle both populated and non-populated adminId
    const adminId = group.adminId?._id?.toString() || group.adminId?.toString();
    const userIdStr = userId.toString();
    
    if (adminId !== userIdStr) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can close the group'
      });
    }

    // Check if group is already closed
    if (group.groupStatus === GROUP_STATUS.COMPLETED || group.closedAt) {
      return res.status(400).json({
        success: false,
        message: 'Group is already closed'
      });
    }

    // Close the group
    group.groupStatus = GROUP_STATUS.COMPLETED;
    group.closedAt = new Date();
    group.closedBy = userId;
    group.closureReason = reason || 'Group closed by admin';

    await group.save();

    res.status(200).json({
      success: true,
      message: 'Group closed successfully',
      data: {
        groupId: group._id,
        groupStatus: group.groupStatus,
        closedAt: group.closedAt,
        closureReason: group.closureReason
      }
    });
  } catch (error) {
    console.error('Error closing group:', error);
    next(error);
  }
};


