// backend/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const { signup, signin, logout, getMe, refreshToken } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');

// Public routes
router.post('/signup', validate('signup'), signup);
router.post('/signin', validate('signin'), signin);
router.post('/refresh-token', refreshToken);

// Protected routes
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.get('/profile', protect, getMe); // Alias for /me

module.exports = router;