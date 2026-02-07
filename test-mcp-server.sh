#!/bin/bash
# Test script to verify MCP server can start
# This simulates what Claude Desktop does

cd "$(dirname "$0")"

echo "Testing MCP server startup..."
echo ""

# Test 1: Check if tsx exists
if [ ! -f "node_modules/.bin/tsx" ]; then
  echo "❌ ERROR: tsx not found. Run 'npm install' first."
  exit 1
fi
echo "✓ tsx found"

# Test 2: Check if server file exists
if [ ! -f "apps/mcp/server.ts" ]; then
  echo "❌ ERROR: Server file not found"
  exit 1
fi
echo "✓ Server file found"

# Test 3: Try to start server (should not output anything to stdout)
echo ""
echo "Starting server (should be silent)..."
echo "If you see any output below, that's a problem:"
echo "---"
node node_modules/.bin/tsx apps/mcp/server.ts < /dev/null 2>&1 &
SERVER_PID=$!
sleep 1
if ps -p $SERVER_PID > /dev/null; then
  echo "✓ Server started successfully (PID: $SERVER_PID)"
  kill $SERVER_PID 2>/dev/null
  wait $SERVER_PID 2>/dev/null
  echo "✓ Server stopped cleanly"
else
  echo "❌ Server failed to start or crashed immediately"
  exit 1
fi

echo ""
echo "✅ All tests passed! The MCP server should work with Claude Desktop."

