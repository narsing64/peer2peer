# Peer2Peer - Rotating Savings Group Application

A complete peer-to-peer rotating savings and credit association (ROSCA) platform with automated payout management.

## 🚀 Quick Start

### Prerequisites

Before running the project, ensure you have:

- **Node.js** (v14 or higher)
- **MongoDB** (running locally or connection string)
- **Python 3** (for serving the frontend)

### Installation

1. **Install Backend Dependencies**
```bash
cd peer2peer/backend
npm install
```

2. **Configure Environment Variables**

Create a `.env` file in the `backend` directory:
```bash
MONGODB_URI=mongodb://localhost:27017/peer2peer
PORT=5000
JWT_SECRET=your_jwt_secret_key_here
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_SECRET=your_refresh_secret_key_here
JWT_REFRESH_EXPIRY=7d
FRONTEND_URL=http://localhost:8080
```

3. **Ensure MongoDB is Running**
```bash
# Check MongoDB status
sudo systemctl status mongod

# Start MongoDB if not running
sudo systemctl start mongod
```

---

## 🏃 Running the Application

### Step 1: Start Backend Server
```bash
cd /home/radhakrishna/Desktop/narsing/peer2peer/backend
node server.js > /tmp/backend.log 2>&1 &
```

### Step 2: Start Frontend Server
```bash
cd /home/radhakrishna/Desktop/narsing/peer2peer/frontend
python3 -m http.server 8080 &
```

### Step 3: Open in Browser
Navigate to: **http://localhost:8080**

---

## ✅ Verify Servers are Running

```bash
# Check backend health
curl http://localhost:5000/health

# Check running processes
ps aux | grep -E "(node server|python.*8080)" | grep -v grep
```

**Expected output:**
- Backend: `{"success":true,"message":"Server is running"}`
- Both processes should be listed

---

## 🛑 Stopping the Servers

```bash
# Stop backend
pkill -f "node server.js"

# Stop frontend
pkill -f "python3.*8080"

# Stop both at once
pkill -f "node server.js" && pkill -f "python3.*8080"
```

---

## 📱 Application Features

### 1. User Authentication
- Sign up with email and password
- Sign in to access your account
- JWT-based authentication

### 2. Group Management
- **Create Group**: Set contribution amount, duration, and payment rules
- **Invite Members**: Add registered users by email
- **Accept/Reject Invitations**: Members can respond to invitations
- **Turn Order**: Automatic or admin-controlled payout sequence

### 3. Payment System
- **Submit Payment Proof**: Upload images/PDFs as payment evidence
- **Admin Approval**: Group admin reviews and approves payments
- **Auto-Payout Creation**: System automatically creates payouts when all members pay
- **Payment Tracking**: View payment history and status

### 4. Payout System
- **Automatic Creation**: Payouts auto-created when all payments received
- **Turn-Based Distribution**: Members receive payouts according to turn order
- **Complete Payouts**: Admin marks payouts as completed with proof
- **Progress Tracking**: Real-time tracking of group progress

### 5. Dispute Management
- **File Disputes**: Members can raise issues
- **Admin Resolution**: Group admin reviews and resolves disputes
- **Status Tracking**: Track dispute status and admin responses

### 6. Notifications
- Payment reminders
- Payout notifications
- Admin action alerts
- Group invitations

---

## 👥 Test Users

The following test users are available in the database:

| Email | Password | Role |
|-------|----------|------|
| nrk@gmail.com | nrk | User |
| narsingmadaka7@gmail.com | narsing | User |
| one@gmail.com | one | User |

---

## 🔧 Troubleshooting

### Backend Not Responding

```bash
# Check backend logs
tail -50 /tmp/backend.log

# Check if MongoDB is running
systemctl status mongod

# Restart backend
pkill -f "node server.js"
cd /home/radhakrishna/Desktop/narsing/peer2peer/backend
node server.js > /tmp/backend.log 2>&1 &
```

### Frontend Issues

```bash
# Hard refresh browser
Ctrl + Shift + R (or Cmd + Shift + R on Mac)

# Clear browser cache or use incognito mode

# Restart frontend
pkill -f "python3.*8080"
cd /home/radhakrishna/Desktop/narsing/peer2peer/frontend
python3 -m http.server 8080 &
```

### Port Already in Use

```bash
# Kill process using port 5000 (backend)
lsof -ti:5000 | xargs kill -9

# Kill process using port 8080 (frontend)
lsof -ti:8080 | xargs kill -9
```

### MongoDB Connection Issues

```bash
# Start MongoDB
sudo systemctl start mongod

# Enable MongoDB to start on boot
sudo systemctl enable mongod

# Check MongoDB logs
sudo journalctl -u mongod
```

---

## 📂 Project Structure

```
peer2peer/
├── backend/
│   ├── config/           # Configuration files
│   ├── controllers/      # Route controllers
│   ├── middleware/       # Express middleware
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── utils/           # Helper functions
│   ├── uploads/         # Uploaded files
│   ├── server.js        # Main server file
│   └── package.json     # Dependencies
│
├── frontend/
│   ├── src/
│   │   ├── components/  # Reusable components
│   │   ├── pages/       # Application pages
│   │   └── shared/      # Shared utilities
│   ├── index.html       # Landing page
│   └── style.css        # Global styles
│
└── README.md           # This file
```

---

## 🌐 API Endpoints

### Base URL
`http://localhost:5000/api`

### Authentication
- `POST /auth/signup` - Register new user
- `POST /auth/signin` - Login user
- `POST /auth/refresh-token` - Refresh access token

### Groups
- `GET /groups` - Get user's groups
- `GET /groups/:groupId` - Get group details
- `POST /groups` - Create new group
- `POST /groups/:groupId/accept` - Accept invitation
- `POST /groups/:groupId/reject` - Reject invitation

### Payments
- `POST /payments` - Submit payment proof
- `PUT /payments/:paymentId/approve` - Approve payment (admin)
- `GET /payments/:groupId/:cycleMonth` - Get payments for cycle

### Payouts
- `GET /payouts/:groupId/:cycleMonth` - Get payout for cycle
- `PUT /payouts/:payoutId/complete` - Mark payout as completed (admin)
- `POST /payouts` - Create payout (admin)

### Disputes
- `POST /disputes` - File dispute
- `GET /disputes/:groupId` - Get group disputes (admin)
- `GET /disputes/my-disputes/:groupId` - Get user's disputes
- `PUT /disputes/:disputeId/resolve` - Resolve dispute (admin)

### Dashboard
- `GET /dashboard` - Get dashboard data

---

## 🎯 Common Workflows

### Creating a Group

1. Sign in as a user
2. Navigate to "Create Group"
3. Fill in group details (name, amount, duration, etc.)
4. Add member emails (must be registered users)
5. Submit to create group
6. Members receive invitations

### Payment Flow

1. Member submits payment proof (image/PDF)
2. Admin reviews payment in Payments tab
3. Admin clicks "Approve" or "Reject"
4. When all members pay → **Payout auto-created!**
5. Admin sees "Mark as Completed" button
6. Admin completes payout
7. Group moves to next month

### Turn Order

- **Fixed**: First-come-first-serve (order of joining)
- **Randomized**: Random shuffle when all members join
- **Admin Approval**: Admin manually sets order

---

## 💡 Tips

1. **Always hard refresh** after updates: `Ctrl + Shift + R`
2. **Check logs** for debugging: `tail -f /tmp/backend.log`
3. **Use test users** for quick testing
4. **MongoDB must be running** before starting backend
5. **Clear browser cache** if seeing old data

---

## 📝 Notes

- Maximum file upload size: **5MB**
- Supported file types: **JPG, PNG, PDF**
- Payment window: Configurable per group
- Penalty applies for late payments
- All monetary amounts stored in group currency

---

## 🆘 Need Help?

If you encounter issues:

1. Check server logs: `tail -f /tmp/backend.log`
2. Verify MongoDB is running: `systemctl status mongod`
3. Ensure both servers are running: Check health endpoints
4. Clear browser cache and hard refresh
5. Check console for JavaScript errors (F12 in browser)

---

## ✨ Features Implemented

- ✅ User authentication (JWT)
- ✅ Group creation and management
- ✅ Member invitation system
- ✅ Payment submission with proof upload
- ✅ Payment approval workflow
- ✅ **Automatic payout creation**
- ✅ Payout completion tracking
- ✅ Turn order management
- ✅ Dispute filing and resolution
- ✅ Real-time notifications
- ✅ Dashboard with group overview
- ✅ Payment progress tracking
- ✅ Audit logging
- ✅ File upload system

---

**🎉 You're all set! Happy saving!**

For questions or issues, check the logs or review the troubleshooting section above.
