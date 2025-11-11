#!/bin/bash

echo "🌐 Starting Peer2Loan Frontend..."
echo "================================"

# Navigate to frontend directory
cd "$(dirname "$0")/frontend"

# Check if python3 is available
if command -v python3 &> /dev/null; then
    echo "✅ Using Python 3 HTTP server"
    echo "Frontend will be available at: http://localhost:8080"
    echo "Press Ctrl+C to stop"
    echo ""
    python3 -m http.server 8080
elif command -v python &> /dev/null; then
    echo "✅ Using Python 2 HTTP server"
    echo "Frontend will be available at: http://localhost:8080"
    echo "Press Ctrl+C to stop"
    echo ""
    python -m SimpleHTTPServer 8080
elif command -v http-server &> /dev/null; then
    echo "✅ Using http-server"
    echo "Frontend will be available at: http://localhost:8080"
    echo "Press Ctrl+C to stop"
    echo ""
    http-server -p 8080
else
    echo "❌ No suitable HTTP server found!"
    echo ""
    echo "Please install one of the following:"
    echo "  - Python 3: sudo apt install python3"
    echo "  - Python 2: sudo apt install python"
    echo "  - http-server: npm install -g http-server"
    exit 1
fi


