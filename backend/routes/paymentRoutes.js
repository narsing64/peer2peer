// backend/routes/paymentRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const {
  submitPayment,
  approvePayment,
  getPaymentsByCycle,
  getPaymentSummary,
  getGroupLedger,
  getMemberLedger
} = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'payment-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images and PDFs are allowed'));
    }
  }
});

// All routes are protected
router.use(protect);

// IMPORTANT: Specific routes must come before parameterized routes
// Note: validation happens in the controller after multer processes the file
router.post('/', upload.single('paymentProof'), submitPayment);
router.put('/:paymentId/approve', approvePayment);

// Ledger routes (specific paths - must come before parameterized routes)
router.get('/ledger/group/:groupId', getGroupLedger);
router.get('/ledger/member/:groupId/:memberId', getMemberLedger);

// Parameterized routes (must come after specific routes)
router.get('/:groupId/:cycleMonth', getPaymentsByCycle);
router.get('/:groupId/:cycleMonth/summary', getPaymentSummary);

module.exports = router;