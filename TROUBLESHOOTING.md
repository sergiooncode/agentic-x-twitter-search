# MCP Server Troubleshooting Guide

## Issue: Tools Not Showing in Claude Desktop

If the MCP server is running but tools aren't appearing in Claude Desktop:

### Step 1: Kill Existing Server Processes

```bash
pkill -f "tsx.*mcp|node.*mcp"
```

### Step 2: Fully Restart Claude Desktop

1. **Quit Claude Desktop completely** (Cmd+Q, not just close window)
2. Wait 5 seconds
3. Reopen Claude Desktop

### Step 3: Verify Server Starts

Check if Claude Desktop starts the server:

```bash
ps aux | grep -E "tsx.*mcp|node.*mcp" | grep -v grep
```

You should see processes started by Claude Desktop.

### Step 4: Test Server Manually

```bash
cd /Users/sergio/src/agentic-x-twitter-search
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}' | node node_modules/.bin/tsx apps/mcp/server.ts
```

Should return a JSON response with server info.

### Step 5: Check Config File

Verify `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "x-twitter": {
      "command": "node",
      "args": [
        "/Users/sergio/src/agentic-x-twitter-search/node_modules/.bin/tsx",
        "/Users/sergio/src/agentic-x-twitter-search/apps/mcp/server.ts"
      ],
      "env": {
        "X_API_USE_REAL": "false"
      }
    }
  }
}
```

### Step 6: Try Using Tools Directly

Even if the toggle doesn't work, try asking Claude:
- "What MCP tools do you have available?"
- "Get user info for elonmusk"
- "Use the get_user_timeline tool for elonmusk"

## Common Issues

### Server Crashes on Startup
- Check for syntax errors: `node node_modules/.bin/tsx apps/mcp/server.ts`
- Verify all dependencies are installed: `npm install`

### "Cannot find module" Errors
- Run `npm install` to ensure all dependencies are installed
- Verify paths in config are absolute (not relative)

### Tools Not Appearing
- The server must run on the **host** (not in Docker)
- Claude Desktop communicates via stdio, which doesn't work across containers
- Make sure the server process is started by Claude Desktop (check process parent)

### Toggle Doesn't Work
- This might be a UI bug in Claude Desktop
- Tools may still work even if toggle doesn't change
- Try using tools directly by asking Claude

