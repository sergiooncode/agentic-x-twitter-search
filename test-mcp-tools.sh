#!/bin/bash
# Test if MCP server tools are accessible

cd "$(dirname "$0")"

echo "Testing MCP server tools..."
echo ""

# Initialize the server
echo "1. Initializing server..."
INIT_RESPONSE=$(echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}' | node node_modules/.bin/tsx apps/mcp/server.ts 2>&1)
echo "$INIT_RESPONSE" | jq '.' 2>/dev/null || echo "$INIT_RESPONSE"
echo ""

# List tools
echo "2. Listing available tools..."
TOOLS_RESPONSE=$(echo -e '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}\n{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' | node node_modules/.bin/tsx apps/mcp/server.ts 2>&1 | tail -1)
echo "$TOOLS_RESPONSE" | jq '.' 2>/dev/null || echo "$TOOLS_RESPONSE"
echo ""

echo "✅ If you see tools listed above, the server is working correctly!"
echo ""
echo "The toggle in Claude Desktop might just be a UI issue."
echo "Try asking Claude: 'What tools do you have available?' or 'Get user info for elonmusk'"

