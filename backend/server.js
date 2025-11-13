// backend/server.js
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/database');
const errorHandler = require('./middleware/errorHandler');

dotenv.config();

const app = express();

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (for uploaded images)
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/groups', require('./routes/groupRoutes'));
app.use('/api/members', require('./routes/memberRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/payouts', require('./routes/payoutRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/disputes', require('./routes/disputeRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/ledger', require('./routes/ledgerRoutes'));
app.use('/api/test', require('./routes/testRoutes'));

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Server is running' });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Initialize notification scheduler
if (process.env.ENABLE_NOTIFICATIONS !== 'false') {
  const { scheduleNotifications } = require('./utils/notificationScheduler');
  scheduleNotifications();
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔔 Notifications: ${process.env.ENABLE_NOTIFICATIONS !== 'false' ? 'Enabled' : 'Disabled'}`);
});

module.exports = app;