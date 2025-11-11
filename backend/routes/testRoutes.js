// Test routes for debugging
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { checkAndCreatePayout } = require('../utils/payoutHelper');
const Group = require('../models/Group');

// Manual payout creation endpoint for testing
router.post('/create-payout/:groupId', protect, async (req, res) => {
  try {
    const { groupId } = req.params;
    const group = await Group.findById(groupId);
    
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found' });
    }

    const cycleMonth = group.currentPayoutMonth;
    console.log(`\n🧪 MANUAL TEST: Attempting to create payout for group ${groupId}, cycle ${cycleMonth}\n`);
    
    const payout = await checkAndCreatePayout(groupId, cycleMonth);
    
    if (payout) {
      res.json({ 
        success: true, 
        message: 'Payout created successfully!',
        data: payout 
      });
    } else {
      res.json({ 
        success: false, 
        message: 'Payout not created - check logs for reasons',
        data: null
      });
    }
  } catch (error) {
    console.error('Error in manual payout creation:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

module.exports = router;

