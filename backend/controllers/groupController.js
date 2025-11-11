// backend/controllers/groupController.js
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const User = require('../models/User');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { generateRandomTurnOrder } = require('../utils/helpers');
const { initializeTurnOrder, setCurrentRecipient } = require('../utils/payoutHelper');
const { ROLES, JOIN_STATUS, NOTIFICATION_TYPES } = require('../config/constants');

// @desc    Create new group
// @route   POST /api/groups
// @access  Private
exports.createGroup = async (req, res, next) => {
  try {
    const {
      groupName,
      currency,
      members,
      monthlyContribution,
      groupSize,
      startMonth,
      paymentWindowEndDay,
      penaltyRules,
      turnOrderPolicy
    } = req.body;

    const adminId = req.user._id;

    // Create group
    const group = await Group.create({
      groupName,
      adminId,
      currency,
      monthlyContribution,
      groupSize,
      duration: groupSize, // Duration equals group size
      startMonth: new Date(startMonth),
      paymentWindow: {
        startDay: 1,
        endDay: paymentWindowEndDay
      },
      penaltyRules,
      turnOrderPolicy
    });

    // Add admin as group member
    await GroupMember.create({
      groupId: group._id,
      userId: adminId,
      fullName: req.user.fullName,
      contact: req.user.phone,
      preferredPayoutAccount: req.user.preferredPayoutAccount || 'Not set',
      emergencyContact: req.user.emergencyContact || req.user.phone,
      joinStatus: JOIN_STATUS.ACCEPTED,
      joinDate: new Date(),
      role: ROLES.ADMIN,
      isLockedFromSelection: true // Admin cannot receive pot
    });

    // Send invitations to members
    for (const email of members) {
      const invitedUser = await User.findOne({ email });
      
      if (invitedUser) {
        // Create pending group membership
        await GroupMember.create({
          groupId: group._id,
          userId: invitedUser._id,
          fullName: invitedUser.fullName,
          contact: invitedUser.phone || '',
          preferredPayoutAccount: invitedUser.preferredPayoutAccount || 'Not set',
          emergencyContact: invitedUser.emergencyContact || invitedUser.phone || '',
          joinStatus: JOIN_STATUS.PENDING,
          role: ROLES.MEMBER
        });

        // Create notification
        await Notification.create({
          recipientId: invitedUser._id,
          groupId: group._id,
          type: NOTIFICATION_TYPES.GROUP_INVITE,
          title: 'Group Invitation',
          message: `${req.user.fullName} invites you to join the group "${groupName}"`,
          relatedId: group._id
        });
      }
    }

    // Create audit log
    await AuditLog.create({
      groupId: group._id,
      userId: adminId,
      action: `Created group "${groupName}"`,
      actionType: 'group_created',
      details: { groupSize, monthlyContribution, currency }
    });

    res.status(201).json({
      success: true,
      message: 'Group created successfully',
      data: group
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all groups for user
// @route   GET /api/groups
// @access  Private
exports.getGroups = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Get groups where user is admin
    const adminGroups = await Group.find({ adminId: userId })
      .select('groupName groupSize currency monthlyContribution groupStatus startMonth');

    // Get groups where user is member
    const memberGroupIds = await GroupMember.find({
      userId,
      role: ROLES.MEMBER,
      joinStatus: JOIN_STATUS.ACCEPTED
    }).select('groupId');

    const memberGroups = await Group.find({
      _id: { $in: memberGroupIds.map(m => m.groupId) }
    }).select('groupName groupSize currency monthlyContribution groupStatus startMonth');

    res.status(200).json({
      success: true,
      data: {
        adminGroups,
        memberGroups
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get group details
// @route   GET /api/groups/:groupId
// @access  Private
exports.getGroupDetails = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const group = await Group.findById(groupId)
      .populate('adminId', 'fullName email')
      .populate('turnOrder', 'fullName email')
      .populate('currentPayoutRecipientId', 'fullName email');

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Check if user is part of group
    const membership = await GroupMember.findOne({
      groupId,
      userId,
      joinStatus: JOIN_STATUS.ACCEPTED
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    // Get all members with contact info
    const members = await GroupMember.find({
      groupId,
      joinStatus: JOIN_STATUS.ACCEPTED
    }).populate('userId', 'fullName email');

    // Get current month's payments for progress display
    const Payment = require('../models/Payment');
    const currentMonthPayments = await Payment.find({
      groupId,
      cycleMonth: group.currentPayoutMonth
    }).select('memberId status amount');

    // Transform turnOrder to include contact info from members
    const turnOrderWithContact = group.turnOrder.map(user => {
      const member = members.find(m => m.userId._id.toString() === user._id.toString());
      return {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        contact: member ? member.contact : 'N/A'
      };
    });

    // Create group object with transformed turnOrder
    const groupData = group.toObject();
    groupData.turnOrder = turnOrderWithContact;

    res.status(200).json({
      success: true,
      data: {
        group: groupData,
        members,
        userRole: membership.role,
        currentMonthPayments: currentMonthPayments
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Accept group invitation
// @route   POST /api/groups/:groupId/accept
// @access  Private
exports.acceptInvitation = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { fullName, contact, preferredPayoutAccount, emergencyContact } = req.body;
    const userId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Check if already a member
    const existingMember = await GroupMember.findOne({ groupId, userId });
    if (existingMember && existingMember.joinStatus === JOIN_STATUS.ACCEPTED) {
      return res.status(400).json({
        success: false,
        message: 'You are already a member of this group'
      });
    }

    // Create or update membership
    let membership;
    if (existingMember) {
      membership = await GroupMember.findByIdAndUpdate(
        existingMember._id,
        {
          fullName,
          contact,
          preferredPayoutAccount,
          emergencyContact,
          joinStatus: JOIN_STATUS.ACCEPTED,
          joinDate: new Date()
        },
        { new: true }
      );
    } else {
      membership = await GroupMember.create({
        groupId,
        userId,
        fullName,
        contact,
        preferredPayoutAccount,
        emergencyContact,
        joinStatus: JOIN_STATUS.ACCEPTED,
        joinDate: new Date(),
        role: ROLES.MEMBER
      });
    }

    // Check if all members have joined
    const acceptedMembers = await GroupMember.find({
      groupId,
      joinStatus: JOIN_STATUS.ACCEPTED,
      role: ROLES.MEMBER
    });

    // If all members joined and turn order not set, generate it
    if (acceptedMembers.length === group.groupSize - 1 && group.turnOrder.length === 0) {
      let turnOrder;
      const memberIds = acceptedMembers.map(m => m.userId);

      if (group.turnOrderPolicy === 'randomized') {
        turnOrder = generateRandomTurnOrder(memberIds);
      } else if (group.turnOrderPolicy === 'fixed') {
        turnOrder = memberIds; // First come, first serve
      } else {
        turnOrder = []; // Will be set by admin approval
      }

      group.turnOrder = turnOrder;
      if (turnOrder.length > 0) {
        group.currentPayoutRecipientId = turnOrder[0];
      }
      await group.save();
    }

    // Create audit log
    await AuditLog.create({
      groupId,
      userId,
      action: `${fullName} joined the group`,
      actionType: 'member_joined'
    });

    res.status(200).json({
      success: true,
      message: 'Successfully joined the group',
      data: membership
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject group invitation
// @route   POST /api/groups/:groupId/reject
// @access  Private
exports.rejectInvitation = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    await GroupMember.findOneAndUpdate(
      { groupId, userId },
      { joinStatus: JOIN_STATUS.REJECTED },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Invitation rejected'
    });
  } catch (error) {
    next(error);
  }
};