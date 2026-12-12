#!/bin/bash
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"

echo "🌐 Starting GenZ Innovations LLC Official Website Showcase..."
echo "📍 Port: 3200"

PORT=3200 node server.js > server.log 2>&1 &
SERVER_PID=$!

sleep 1
open "http://localhost:3200"

echo "🚀 Website running with PID: $SERVER_PID"
echo "To stop: kill $SERVER_PID"
