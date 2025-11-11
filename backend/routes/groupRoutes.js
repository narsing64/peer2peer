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
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');

// All routes are protected
router.use(protect);

router.post('/', validate('createGroup'), createGroup);
router.get('/', getGroups);
router.get('/:groupId', getGroupDetails);
router.post('/:groupId/accept', validate('joinGroup'), acceptInvitation);
router.post('/:groupId/reject', rejectInvitation);

module.exports = router;