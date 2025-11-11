// backend/controllers/disputeController.js
const Dispute = require('../models/Dispute');
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { DISPUTE_STATUS, NOTIFICATION_TYPES, ROLES } = require('../config/constants');

// @desc    File a dispute
// @route   POST /api/disputes
// @access  Private
exports.fileDispute = async (req, res, next) => {
  try {
    const { groupId, cycleMonth, disputeType, description } = req.body;
    const userId = req.user._id;
    const attachment = req.file; // Assuming multer middleware

    // Check if user is member of group
    const membership = await GroupMember.findOne({
      groupId,
      userId,
      role: ROLES.MEMBER
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    const group = await Group.findById(groupId);

    // Create dispute
    const dispute = await Dispute.create({
      groupId,
      filedByUserId: userId,
      cycleMonth,
      disputeType,
      description,
      attachmentUrl: attachment ? `/uploads/${attachment.filename}` : null,
      status: DISPUTE_STATUS.FILED
    });

    // Notify admin
    await Notification.create({
      recipientId: group.adminId,
      groupId,
      type: NOTIFICATION_TYPES.ADMIN_APPROVAL_NEEDED,
      title: 'New Dispute Filed',
      message: `${req.user.fullName} filed a dispute: ${disputeType}`,
      relatedId: dispute._id
    });

    // Create audit log
    await AuditLog.create({
      groupId,
      userId,
      action: `Filed dispute: ${disputeType}`,
      actionType: 'dispute_filed',
      details: { disputeType, cycleMonth }
    });

    res.status(201).json({
      success: true,
      message: 'Dispute filed successfully',
      data: dispute
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get disputes for a group
// @route   GET /api/disputes/:groupId
// @access  Private (Admin only)
exports.getGroupDisputes = async (req, res, next) => {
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

    // Check if user is admin
    if (group.adminId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can view disputes'
      });
    }

    const disputes = await Dispute.find({ groupId })
      .populate('filedByUserId', 'fullName email')
      .sort({ createdAt: -1 });

    // Transform disputes to match frontend expectations
    const transformedDisputes = disputes.map(d => ({
      disputeId: d._id,
      filedByUser: d.filedByUserId.fullName,
      filedByEmail: d.filedByUserId.email,
      disputeType: d.disputeType,
      description: d.description,
      status: d.status,
      attachmentUrl: d.attachmentUrl,
      adminResponse: d.adminResponse,
      createdAt: d.createdAt,
      resolvedDate: d.resolvedDate,
      cycleMonth: d.cycleMonth
    }));

    res.status(200).json({
      success: true,
      data: transformedDisputes
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's disputes
// @route   GET /api/disputes/my-disputes/:groupId
// @access  Private
exports.getMyDisputes = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const disputes = await Dispute.find({
      groupId,
      filedByUserId: userId
    }).populate('filedByUserId', 'fullName email')
      .sort({ createdAt: -1 });

    // Transform disputes to match frontend expectations
    const transformedDisputes = disputes.map(d => ({
      disputeId: d._id,
      filedByUser: d.filedByUserId.fullName,
      filedByEmail: d.filedByUserId.email,
      disputeType: d.disputeType,
      description: d.description,
      status: d.status,
      attachmentUrl: d.attachmentUrl,
      adminResponse: d.adminResponse,
      createdAt: d.createdAt,
      resolvedDate: d.resolvedDate,
      cycleMonth: d.cycleMonth
    }));

    res.status(200).json({
      success: true,
      data: transformedDisputes
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resolve dispute
// @route   PUT /api/disputes/:disputeId/resolve
// @access  Private (Admin only)
exports.resolveDispute = async (req, res, next) => {
  try {
    const { disputeId } = req.params;
    const { adminResponse, status, assignTurnToUser } = req.body;
    const adminId = req.user._id;

    const dispute = await Dispute.findById(disputeId);
    if (!dispute) {
      return res.status(404).json({
        success: false,
        message: 'Dispute not found'
      });
    }

    const group = await Group.findById(dispute.groupId);
    if (group.adminId.toString() !== adminId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can resolve disputes'
      });
    }

    // Update dispute
    dispute.status = status || DISPUTE_STATUS.RESOLVED;
    dispute.adminResponse = adminResponse;
    dispute.resolvedDate = new Date();
    await dispute.save();

    // If dispute is approved and involves turn transfer
    if (status === DISPUTE_STATUS.APPROVED && dispute.disputeType === 'turn_transfer' && assignTurnToUser) {
      // Update turn order
      const currentMonth = group.currentPayoutMonth;
      if (currentMonth < group.duration) {
        group.turnOrder[currentMonth] = dispute.filedByUserId;
        group.currentPayoutRecipientId = dispute.filedByUserId;
        await group.save();

        // Create audit log
        await AuditLog.create({
          groupId: group._id,
          userId: adminId,
          action: `Assigned turn to user due to approved dispute`,
          actionType: 'turn_assigned',
          details: { cycleMonth: currentMonth, recipientId: dispute.filedByUserId }
        });
      }
    }

    // Notify user
    await Notification.create({
      recipientId: dispute.filedByUserId,
      groupId: dispute.groupId,
      type: NOTIFICATION_TYPES.DISPUTE_RESOLVED,
      title: 'Dispute Resolved',
      message: `Your dispute has been ${status}. Admin response: ${adminResponse}`,
      relatedId: dispute._id
    });

    // Create audit log
    await AuditLog.create({
      groupId: dispute.groupId,
      userId: adminId,
      action: `Resolved dispute: ${dispute.disputeType}`,
      actionType: 'dispute_resolved',
      details: { disputeId, status }
    });

    res.status(200).json({
      success: true,
      message: 'Dispute resolved successfully',
      data: dispute
    });
  } catch (error) {
    next(error);
  }
};