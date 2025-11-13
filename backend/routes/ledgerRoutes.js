// backend/routes/ledgerRoutes.js
const express = require('express');
const router = express.Router();
const {
  generateGroupLedgerPDF,
  getGroupSummaryReport
} = require('../controllers/ledgerController');
const { protect } = require('../middleware/authMiddleware');

// All routes are protected
router.use(protect);

router.get('/:groupId/pdf', generateGroupLedgerPDF);
router.get('/:groupId/summary', getGroupSummaryReport);

module.exports = router;


