# 🚀 Quick Start Guide - Peer2Loan

Get up and running in 5 minutes!

## ✅ Prerequisites Check

Run these commands to verify you have everything installed:

```bash
# Check Node.js (should be v14+)
node --version

# Check npm
npm --version

# Check MongoDB
mongod --version
```

If anything is missing, see the [Installation Guide](#installation-guide) below.

## 🎯 Quick Setup (3 Steps)

### Step 1: Install Backend Dependencies

```bash
cd /home/radhakrishna/Desktop/narsing/peer2peer/backend
npm install
```

### Step 2: Start Backend Server

```bash
# Option A: Use the startup script
cd /home/radhakrishna/Desktop/narsing/peer2peer
./start-backend.sh

# Option B: Manual start
cd backend
npm run dev
```

The backend will start on **http://localhost:5000**

You should see:
```
✅ MongoDB Connected: localhost
🚀 Server running on port 5000
📡 Environment: development
🔔 Notifications: Enabled
```

### Step 3: Start Frontend Server

Open a **NEW terminal** and run:

```bash
# Option A: Use the startup script
cd /home/radhakrishna/Desktop/narsing/peer2peer
./start-frontend.sh

# Option B: Manual start with Python
cd frontend
python3 -m http.server 8080
```

The frontend will be available at **http://localhost:8080**

## 🎉 You're Ready!

Open your browser and navigate to:

```
http://localhost:8080
```

### Create Your First Account

1. Click **"Get Started"** or navigate to the Sign Up page
2. Fill in your details:
   - Full Name
   - Email
   - Phone (10 digits)
   - Password (minimum 6 characters)
3. Click **"Sign Up"**
4. You'll be redirected to the sign-in page
5. Sign in with your credentials
6. You're now in the dashboard!

## 🧪 Test the Integration

### Test 1: Backend Health Check

```bash
curl http://localhost:5000/health
```

Expected response:
```json
{
  "success": true,
  "message": "Server is running"
}
```

### Test 2: Create a Test User via API

```bash
curl -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Test User",
    "email": "test@example.com",
    "phone": "1234567890",
    "password": "test123"
  }'
```

### Test 3: Sign In via API

```bash
curl -X POST http://localhost:5000/api/auth/signin \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "test123"
  }'
```

You should receive JWT tokens in the response.

## 📁 Important URLs

| Service | URL | Description |
|---------|-----|-------------|
| Landing Page | http://localhost:8080 | Main landing page |
| Sign Up | http://localhost:8080/src/pages/signup.html | User registration |
| Sign In | http://localhost:8080/src/pages/signin.html | User login |
| Dashboard | http://localhost:8080/src/pages/dashboard.html | User dashboard |
| Backend API | http://localhost:5000/api | API base URL |
| Health Check | http://localhost:5000/health | Backend status |

## 🔧 Configuration

The backend is already configured with these defaults:

- **Backend Port**: 5000
- **Frontend Port**: 8080
- **MongoDB URI**: mongodb://localhost:27017/peer2loan
- **JWT Access Token**: Expires in 15 minutes
- **JWT Refresh Token**: Expires in 7 days
- **CORS**: Enabled for http://localhost:8080

To modify these settings, edit `/backend/.env`

## 🐛 Common Issues

### Issue: Backend won't start

**Solution 1: Check if port 5000 is already in use**
```bash
# Kill process on port 5000
sudo lsof -t -i:5000 | xargs kill -9
```

**Solution 2: Check MongoDB connection**
```bash
# Check if MongoDB is running
pgrep mongod

# If not running, start it
mongod --dbpath ~/data/db
```

### Issue: Frontend won't load

**Solution 1: Check if you're using a web server**
- ❌ Don't open `index.html` directly (file:// protocol)
- ✅ Use `python3 -m http.server 8080`

**Solution 2: Check if port 8080 is available**
```bash
# Try a different port
python3 -m http.server 8081
```
Then update `FRONTEND_URL` in `/backend/.env` to `http://localhost:8081`

### Issue: CORS errors in browser console

**Solution: Verify backend CORS configuration**
1. Check `/backend/.env` - ensure `FRONTEND_URL=http://localhost:8080`
2. Restart backend server
3. Clear browser cache (Ctrl+Shift+Delete)

### Issue: "MongoDB Connection Error"

**Solution 1: Start MongoDB**
```bash
# Linux
sudo systemctl start mongod

# Mac
brew services start mongodb-community

# Manual start
mongod --dbpath ~/data/db
```

**Solution 2: Check MongoDB is listening**
```bash
# Should show mongod listening on port 27017
netstat -an | grep 27017
```

## 📝 Quick Reference

### Backend Commands

```bash
cd /home/radhakrishna/Desktop/narsing/peer2peer/backend

# Install dependencies
npm install

# Start development server (with auto-reload)
npm run dev

# Start production server
npm start

# Run tests (if available)
npm test
```

### Frontend Commands

```bash
cd /home/radhakrishna/Desktop/narsing/peer2peer/frontend

# Start with Python 3
python3 -m http.server 8080

# Start with Node.js http-server
npx http-server -p 8080

# Start with PHP (if available)
php -S localhost:8080
```

### MongoDB Commands

```bash
# Start MongoDB
sudo systemctl start mongod

# Stop MongoDB
sudo systemctl stop mongod

# Check status
sudo systemctl status mongod

# Connect to MongoDB shell
mongosh

# Or for older versions
mongo
```

## 🎓 Next Steps

1. **Create a Group**: Navigate to the dashboard and click "Create New Group"
2. **Invite Members**: Share the group invite link with your trusted contacts
3. **Make Payments**: Submit payment proofs during the payment window
4. **Track Progress**: Monitor group activity and upcoming payouts

## 📚 Additional Resources

- Full Documentation: See `README.md`
- API Documentation: Check `/backend/routes/` for endpoint details
- Frontend Components: Explore `/frontend/src/components/`

## 💡 Tips

1. **Use Chrome DevTools**: Press F12 to see network requests and console logs
2. **Check Backend Logs**: The terminal running the backend shows all API requests
3. **Session Storage**: User data is stored in sessionStorage (inspect in DevTools > Application)
4. **Test with Postman**: Import the API endpoints into Postman for easier testing

## 🆘 Need Help?

If you encounter issues:

1. Check the console logs (browser F12 and backend terminal)
2. Verify all services are running (MongoDB, Backend, Frontend)
3. Review the [Troubleshooting](#-common-issues) section above
4. Check `README.md` for detailed documentation

---

**Happy Coding! 💻**


