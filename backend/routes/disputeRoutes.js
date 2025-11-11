// backend/routes/disputeRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const {
  fileDispute,
  getGroupDisputes,
  getMyDisputes,
  resolveDispute
} = require('../controllers/disputeController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validationMiddleware');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'dispute-' + uniqueSuffix + path.extname(file.originalname));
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

router.post('/', upload.single('attachment'), validate('fileDispute'), fileDispute);
// More specific routes must come before generic ones
router.get('/my-disputes/:groupId', getMyDisputes);
router.get('/:groupId', getGroupDisputes);
router.put('/:disputeId/resolve', resolveDispute);

module.exports = router;