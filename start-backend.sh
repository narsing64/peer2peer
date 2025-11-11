#!/bin/bash

echo "🚀 Starting Peer2Loan Backend..."
echo "================================"

# Check if MongoDB is running
if ! pgrep -x "mongod" > /dev/null; then
    echo "⚠️  MongoDB is not running!"
    echo "Starting MongoDB..."
    sudo systemctl start mongod 2>/dev/null || echo "⚠️  Please start MongoDB manually"
fi

# Navigate to backend directory
cd "$(dirname "$0")/backend"

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found!"
    echo "Please create a .env file based on .env.example"
    exit 1
fi

echo ""
echo "✅ Starting backend server..."
echo "Backend will be available at: http://localhost:5000"
echo "Press Ctrl+C to stop"
echo ""

npm run dev


