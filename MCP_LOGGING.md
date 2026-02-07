# MCP Server Logging Guide

## View Logs

### Quick View (Last 50 lines)
```bash
./view-mcp-logs.sh
```

### Follow Logs in Real-Time
```bash
tail -f ~/Library/Logs/x-twitter-mcp.log
```

### View All Logs
```bash
cat ~/Library/Logs/x-twitter-mcp.log
```

### Search Logs
```bash
grep "get_user_info" ~/Library/Logs/x-twitter-mcp.log
grep "error" ~/Library/Logs/x-twitter-mcp.log -i
```

## Log File Location

Logs are written to: `~/Library/Logs/x-twitter-mcp.log`

## Switching Between Logging and Non-Logging Versions

### Use Logging Version (for debugging)
Update `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "x-twitter": {
      "command": "node",
      "args": [
        "/Users/sergio/src/agentic-x-twitter-search/node_modules/.bin/tsx",
        "/Users/sergio/src/agentic-x-twitter-search/apps/mcp/server-with-logs.ts"
      ]
    }
  }
}
```

### Use Non-Logging Version (production)
Update `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "x-twitter": {
      "command": "node",
      "args": [
        "/Users/sergio/src/agentic-x-twitter-search/node_modules/.bin/tsx",
        "/Users/sergio/src/agentic-x-twitter-search/apps/mcp/server.ts"
      ]
    }
  }
}
```

**Important:** After changing the config, fully quit and restart Claude Desktop (Cmd+Q, then reopen).

## What Gets Logged

The logging version logs:
- Server startup and initialization
- All tool list requests
- All tool calls (with parameters)
- Tool call results
- Errors and exceptions
- Server shutdown events

## Log Format

Each log entry includes:
- Timestamp (ISO format)
- Event type/message
- Relevant data (JSON formatted)

Example:
```
[2026-02-07T17:30:45.123Z] tools/call request
{
  "tool": "get_user_info",
  "args": {
    "username": "elonmusk"
  }
}
```

