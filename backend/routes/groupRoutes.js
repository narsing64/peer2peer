// backend/routes/groupRoutes.js
const express = require('express');
const router = express.Router();
const {
  createGroup,
  getGroups,
  getGroupDetails,
  acceptInvitation,
  rejectInvitation
} = require('../controllers/groupController');
const {
  updateGroupSettings,
  updateTurnOrder,
  requestPayoutApproval,
  reviewPayoutApproval,
  getProductivityMetrics,
  closeGroup
} = require('../controllers/groupSettingsController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');

// All routes are protected
router.use(protect);

router.post('/', validate('createGroup'), createGroup);
router.get('/', getGroups);

// More specific routes must come before parameterized routes
// Group settings routes
router.put('/:groupId/settings', updateGroupSettings);
router.put('/:groupId/turn-order', updateTurnOrder);
router.put('/:groupId/close', closeGroup);
router.get('/:groupId/productivity', getProductivityMetrics);

// Payout approval routes
router.post('/:groupId/payout-approval', requestPayoutApproval);
router.put('/:groupId/payout-approval/:requestId', reviewPayoutApproval);

// Group action routes
router.post('/:groupId/accept', validate('joinGroup'), acceptInvitation);
router.post('/:groupId/reject', rejectInvitation);

// Generic group routes (must come last)
router.get('/:groupId', getGroupDetails);

module.exports = router;