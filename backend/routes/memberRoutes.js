// backend/routes/memberRoutes.js
const express = require('express');
const router = express.Router();
const GroupMember = require('../models/GroupMember');
const { protect } = require('../middleware/authMiddleware');

// Get all members of a group
router.get('/:groupId', protect, async (req, res, next) => {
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