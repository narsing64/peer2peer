// backend/routes/memberRoutes.js
const express = require('express');
const router = express.Router();
const GroupMember = require('../models/GroupMember');
const Group = require('../models/Group');
const Payment = require('../models/Payment');
const { protect } = require('../middleware/authMiddleware');
const { inviteMembers } = require('../controllers/groupController');
const { PAYMENT_STATUS, ROLES } = require('../config/constants');

// All routes are protected
router.use(protect);

// IMPORTANT: Specific routes must come before parameterized routes
// Invite members to a group
router.post('/invite', inviteMembers);

// Lock/unlock member - MUST come before /:groupId routes to avoid route conflicts
router.put('/:memberId/lock', async (req, res, next) => {
  try {
    const { memberId } = req.params;
    const { groupId, lock } = req.body;
    const adminId = req.user._id;

    if (!groupId) {
      return res.status(400).json({
        success: false,
        message: 'Group ID is required'
      });
    }

    // Verify user is admin
    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    if (group.adminId.toString() !== adminId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can lock/unlock members'
      });
    }

    // Find member
    const member = await GroupMember.findById(memberId);
    if (!member || member.groupId.toString() !== groupId) {
      return res.status(404).json({
        success: false,
        message: 'Member not found in this group'
      });
    }

    // Update lock status
    member.isLockedFromSelection = lock === true || lock === 'true';
    await member.save();

    res.status(200).json({
      success: true,
      message: member.isLockedFromSelection 
        ? 'Member locked successfully' 
        : 'Member unlocked successfully',
      data: member
    });
  } catch (error) {
    next(error);
  }
});

// Auto-lock members who haven't paid for 2 consecutive months
// This must come before /:groupId GET route
router.post('/:groupId/auto-lock', async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const adminId = req.user._id;

    // Verify user is admin
    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    if (group.adminId.toString() !== adminId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only group admin can auto-lock members'
      });
    }

    // Get all members (excluding admin)
    const members = await GroupMember.find({
      groupId,
      role: ROLES.MEMBER,
      joinStatus: 'accepted'
    });

    const currentMonth = group.currentPayoutMonth;
    const lockedMembers = [];

    for (const member of members) {
      // Check last 2 months
      const lastMonth = currentMonth - 1;
      const secondLastMonth = currentMonth - 2;

      // Get payments for last 2 months
      const recentPayments = await Payment.find({
        groupId,
        memberId: member.userId,
        cycleMonth: { $in: [lastMonth, secondLastMonth] },
        status: { $in: [PAYMENT_STATUS.APPROVED, PAYMENT_STATUS.PAID] }
      });

      // If no approved payments in last 2 months, lock the member
      if (recentPayments.length === 0 && lastMonth >= 0 && secondLastMonth >= 0) {
        if (!member.isLockedFromSelection) {
          member.isLockedFromSelection = true;
          await member.save();
          lockedMembers.push({
            memberId: member._id,
            memberName: member.fullName,
            email: member.userId
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `Auto-locked ${lockedMembers.length} member(s)`,
      data: {
        lockedCount: lockedMembers.length,
        lockedMembers
      }
    });
  } catch (error) {
    next(error);
  }
});

// Get all members of a group
router.get('/:groupId', async (req, res, next) => {
  try {
    const { groupId } = req.params;
    
    const members = await GroupMember.find({
      groupId,
      joinStatus: 'accepted'
    }).populate('userId', 'fullName email phone');

    res.status(200).json({
      success: true,
      data: members
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;