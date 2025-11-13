// backend/controllers/dashboardController.js
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Payment = require('../models/Payment');
const Payout = require('../models/Payout');
const { ROLES, JOIN_STATUS, PAYMENT_STATUS } = require('../config/constants');
const { getCurrentCycleMonth } = require('../utils/helpers');

// @desc    Get user dashboard data
// @route   GET /api/dashboard
// @access  Private
exports.getDashboard = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Get groups where user is admin
    const adminGroups = await Group.find({ adminId: userId })
      .select('groupName groupSize currency monthlyContribution groupStatus startMonth currentPayoutMonth duration closedAt');

    // Get groups where user is member
    const memberGroupIds = await GroupMember.find({
      userId,
      role: ROLES.MEMBER,
      joinStatus: JOIN_STATUS.ACCEPTED
    }).select('groupId');

    const memberGroups = await Group.find({
      _id: { $in: memberGroupIds.map(m => m.groupId) }
    }).select('groupName groupSize currency monthlyContribution groupStatus startMonth currentPayoutMonth duration closedAt');

    // Calculate actual member count (excluding admin) for each group
    // Get member counts for all groups (excluding admin) using find for better compatibility
    const allGroupIds = [...adminGroups.map(g => g._id), ...memberGroups.map(g => g._id)];
    
    const allMembers = await GroupMember.find({
      groupId: { $in: allGroupIds },
      joinStatus: JOIN_STATUS.ACCEPTED,
      role: ROLES.MEMBER  // Exclude admin from count
    }).select('groupId');

    // Debug logging
    console.log('Dashboard member count calculation:', {
      totalGroups: allGroupIds.length,
      totalMembersFound: allMembers.length,
      groupIds: allGroupIds.map(id => id.toString())
    });

    // Create a map of groupId to member count
    const memberCountMap = {};
    allMembers.forEach(member => {
      const groupIdStr = member.groupId ? member.groupId.toString() : null;
      if (groupIdStr) {
        memberCountMap[groupIdStr] = (memberCountMap[groupIdStr] || 0) + 1;
      }
    });
    
    console.log('Member count map:', memberCountMap);

    // Add memberCount to each group
    const adminGroupsWithCount = adminGroups.map(group => {
      const groupObj = group.toObject();
      const groupIdStr = group._id.toString();
      groupObj.memberCount = memberCountMap[groupIdStr] || 0;
      console.log(`Group ${group.groupName} (${groupIdStr}): memberCount = ${groupObj.memberCount}, groupSize = ${group.groupSize}`);
      return groupObj;
    });

    const memberGroupsWithCount = memberGroups.map(group => {
      const groupObj = group.toObject();
      const groupIdStr = group._id.toString();
      groupObj.memberCount = memberCountMap[groupIdStr] || 0;
      console.log(`Group ${group.groupName} (${groupIdStr}): memberCount = ${groupObj.memberCount}, groupSize = ${group.groupSize}`);
      return groupObj;
    });

    // Get pending invitations
    const pendingInvitations = await GroupMember.find({
      userId,
      joinStatus: JOIN_STATUS.PENDING
    }).populate('groupId', 'groupName adminId currency monthlyContribution');

    res.status(200).json({
      success: true,
      data: {
        adminGroups: adminGroupsWithCount,
        memberGroups: memberGroupsWithCount,
        pendingInvitations
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get group performance stats
// @route   GET /api/dashboard/performance/:groupId
// @access  Private
exports.getGroupPerformance = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    // Check if user is part of group
    const membership = await GroupMember.findOne({ groupId, userId });
    if (!membership) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    const group = await Group.findById(groupId);
    const members = await GroupMember.find({
      groupId,
      role: ROLES.MEMBER,
      joinStatus: JOIN_STATUS.ACCEPTED
    });

    // Calculate performance for each member
    const memberPerformance = [];

    for (const member of members) {
      const payments = await Payment.find({
        groupId,
        memberId: member.userId,
        status: { $in: [PAYMENT_STATUS.APPROVED, PAYMENT_STATUS.PAID] }
      });

      const totalCycles = group.currentPayoutMonth + 1;
      const onTimePayments = payments.filter(p => p.penalty === 0).length;
      const completionRate = totalCycles > 0 ? (payments.length / totalCycles) * 100 : 0;

      // Calculate streak (consecutive on-time payments)
      let currentStreak = 0;
      let longestStreak = 0;
      let tempStreak = 0;

      const sortedPayments = payments.sort((a, b) => a.cycleMonth - b.cycleMonth);

      for (let i = 0; i < totalCycles; i++) {
        const payment = sortedPayments.find(p => p.cycleMonth === i);
        if (payment && payment.penalty === 0) {
          tempStreak++;
          if (i === totalCycles - 1) {
            currentStreak = tempStreak;
          }
        } else {
          longestStreak = Math.max(longestStreak, tempStreak);
          tempStreak = 0;
        }
      }
      longestStreak = Math.max(longestStreak, tempStreak);

      memberPerformance.push({
        memberId: member.userId,
        memberName: member.fullName,
        onTimePayments,
        totalPayments: payments.length,
        completionRate: Math.round(completionRate),
        currentStreak,
        longestStreak
      });
    }

    // Sort by completion rate
    memberPerformance.sort((a, b) => b.completionRate - a.completionRate);

    // Calculate group averages
    const avgCompletion = memberPerformance.length > 0
      ? Math.round(memberPerformance.reduce((sum, m) => sum + m.completionRate, 0) / memberPerformance.length)
      : 0;

    const topPerformer = memberPerformance[0] || null;
    const longestStreak = Math.max(...memberPerformance.map(m => m.longestStreak), 0);

    res.status(200).json({
      success: true,
      data: {
        groupName: group.groupName,
        topPerformer,
        avgCompletion,
        longestStreak,
        memberPerformance
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get group cycle summary
// @route   GET /api/dashboard/cycle-summary/:groupId/:cycleMonth
// @access  Private
exports.getCycleSummary = async (req, res, next) => {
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

    const payout = await Payout.findOne({
      groupId,
      cycleMonth: parseInt(cycleMonth)
    }).populate('recipientId', 'fullName');

    const totalMembers = members.length;
    const paidCount = payments.filter(p =>
      p.status === PAYMENT_STATUS.APPROVED || p.status === PAYMENT_STATUS.PAID
    ).length;
    const pendingCount = totalMembers - paidCount;

    const totalPot = payments
      .filter(p => p.status === PAYMENT_STATUS.APPROVED || p.status === PAYMENT_STATUS.PAID)
      .reduce((sum, p) => sum + p.amount, 0);

    // Calculate user's net position
    const userPayments = await Payment.find({
      groupId,
      memberId: userId,
      status: { $in: [PAYMENT_STATUS.APPROVED, PAYMENT_STATUS.PAID] }
    });

    const userPayout = await Payout.findOne({
      groupId,
      recipientId: userId,
      payoutStatus: 'completed'
    });

    const totalContributed = userPayments.reduce((sum, p) => sum + p.amount, 0);
    const totalReceived = userPayout ? userPayout.totalPotAmount : 0;
    const netPosition = totalReceived - totalContributed;

    res.status(200).json({
      success: true,
      data: {
        cycleMonth: parseInt(cycleMonth),
        totalMembers,
        paidCount,
        pendingCount,
        paymentStatus: `${paidCount}/${totalMembers} paid`,
        totalPot,
        payoutAmount: payout ? payout.totalPotAmount : 0,
        payoutRecipient: payout ? payout.recipientId : null,
        payoutStatus: payout ? payout.payoutStatus : 'not_created',
        userNetPosition: netPosition
      }
    });
  } catch (error) {
    next(error);
  }
};