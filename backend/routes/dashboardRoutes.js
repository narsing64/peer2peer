// backend/routes/dashboardRoutes.js
const express = require('express');
const router = express.Router();
const {
  getDashboard,
  getGroupPerformance,
  getCycleSummary
} = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

// All routes are protected
router.use(protect);

router.get('/', getDashboard);
router.get('/performance/:groupId', getGroupPerformance);
router.get('/cycle-summary/:groupId/:cycleMonth', getCycleSummary);

module.exports = router;