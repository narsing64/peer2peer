# Peer2Peer Application - How to Run

## 🚀 Quick Start

### 1. Start Backend Server
```bash
cd /home/radhakrishna/Desktop/narsing/peer2peer/backend
nod                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        e server.js > /tmp/backend.log 2>&1 &
```

### 2. Start Frontend Server
```bash
cd /home/radhakrishna/Desktop/narsing/peer2peer/frontend
python3 -m http.server 8080 &
```

### 3. Access Application
Open your browser and go to:
```
http://localhost:8080
```

---

## 🔍 Check Server Status

### Check if servers are running:
```bash
# Backend (should return: {"success":true,"message":"Server is running"})
curl http://localhost:5000/health

# Frontend (should return HTML)
curl http://localhost:8080/ | head -5

# Check processes
ps aux | grep -E "(node server|python.*8080)" | grep -v grep
```

---

## 🛑 Stop Servers

### Stop Backend:
```bash
pkill -f "node server.js"
```

### Stop Frontend:
```bash
pkill -f "python3.*8080"
```

### Stop Both:
```bash
pkill -f "node server.js"
pkill -f "python3.*8080"
```

---

## 📱 Application Features

### 1. **User Authentication**
- Sign Up: Create new account
- Sign In: Login with credentials
- Logout: End session

### 2. **Dashboard**
- View groups where you're admin
- View groups where you're a member
- **Accept/Reject pending invitations** ✅

### 3. **Create Group**
- Set group name, currency, contribution amount
- Add member emails (must be registered users)
- Set start date, payment window, penalties
- Choose turn order policy

### 4. **Group Management**
- View group details
- See all members
- Track payments, payouts, disputes
- Accept/reject member invitations

### 5. **Payments**
- Submit payment proof (image/PDF, max 5MB)
- Admin approves/rejects payments
- Track payment history

### 6. **Notifications**
- Group invitations
- Payment approval requests
- Admin actions

---

## 👥 Test Users

Available test users in the database:
- `nrk@gmail.com` - nrk
- `narsingmadaka7@gmail.com` - narsing
- `one@gmail.com` - one
- `integration1762880590@test.com` - Integration Test User

---

## 🔧 Troubleshooting

### Backend not responding:
1. Check if MongoDB is running: `systemctl status mongod`
2. Check backend logs: `tail -50 /tmp/backend.log`
3. Restart backend (see commands above)

### Frontend issues:
1. Hard refresh browser: `Ctrl+Shift+R`
2. Clear cache or use incognito mode
3. Check console for errors (F12 in browser)

### Database issues:
```bash
# Connect to MongoDB
mongosh

# Check databases
show dbs

# Use your database
use peer2peer

# Check collections
show collections
```

### Port already in use:
```bash
# Find and kill process using port 5000
lsof -ti:5000 | xargs kill -9

# Find and kill process using port 8080
lsof -ti:8080 | xargs kill -9
```

---

## 📝 Common Issues Fixed

### Issue: "Failed to load resource: net::ERR_CONNECTION_REFUSED"
**Solution:** Backend server is not running. Start it using the command above.

### Issue: "Module not found" errors
**Solution:** Run `npm install` in the backend directory.

### Issue: Can't see invitations
**Solution:** 
1. Invitations only appear for registered users
2. When creating a group, add emails of existing users
3. Log in as the invited user to see invitations

### Issue: Payment submission errors
**Solution:**
1. Make sure `uploads/` directory exists in backend
2. File must be JPG, PNG, or PDF (max 5MB)
3. Hard refresh browser to get updated JS files

---

## 🌐 URLs

- **Frontend:** http://localhost:8080
- **Backend API:** http://localhost:5000
- **Backend Health:** http://localhost:5000/health
- **API Base:** http://localhost:5000/api

---

## 📂 Important Files

### Backend
- `server.js` - Main server file
- `.env` - Environment variables (MongoDB URI, JWT secrets)
- `uploads/` - Payment proof files
- `/tmp/backend.log` - Server logs

### Frontend
- `index.html` - Landing page
- `src/pages/` - All pages (signin, dashboard, groups, etc.)
- `src/shared/api.js` - API utilities
- `src/shared/constants.js` - App constants

---

## 🔐 Environment Variables

Required in `backend/.env`:
```
MONGODB_URI=mongodb://localhost:27017/peer2peer
PORT=5000
JWT_SECRET=your_jwt_secret_key
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_SECRET=your_refresh_secret_key
JWT_REFRESH_EXPIRY=7d
FRONTEND_URL=http://localhost:8080
```

---

## ✅ Application is Running When:

1. Backend health check returns success: `curl http://localhost:5000/health`
2. Frontend serves HTML: `curl http://localhost:8080/ | head -5`
3. You can access http://localhost:8080 in your browser
4. No "ERR_CONNECTION_REFUSED" errors in browser console

---

## 🎯 Next Steps

1. Start both servers using commands above
2. Open http://localhost:8080 in your browser
3. Sign in or create a new account
4. Create a group or accept pending invitations
5. Explore features!

---

**Need Help?** Check the logs:
```bash
tail -f /tmp/backend.log
```


