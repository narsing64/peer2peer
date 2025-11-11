// backend/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const { signup, signin, logout, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');

// Public routes
router.post('/signup', validate('signup'), signup);
router.post('/signin', validate('signin'), signin);

// Protected routes
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

module.exports = router;