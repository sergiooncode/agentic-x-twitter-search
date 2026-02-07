# Claude Desktop MCP Server Setup

This guide shows how to connect Claude Desktop to the X Twitter MCP server.

## Option 1: Run MCP Server Locally (Recommended)

This is the simplest approach - run the MCP server directly on your machine (not in Docker).

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Configure Claude Desktop

1. **Find Claude Desktop config file location:**
   - **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
   - **Linux**: `~/.config/Claude/claude_desktop_config.json`

2. **Edit the config file** (create it if it doesn't exist):

```json
{
  "mcpServers": {
    "x-twitter": {
      "command": "node",
      "args": [
        "/path/to/agentic-x-twitter-search/node_modules/.bin/tsx",
        "/path/to/agentic-x-twitter-search/apps/mcp/server.ts"
      ],
      "env": {
        "X_API_BEARER_TOKEN": "your_bearer_token_here",
        "X_API_USE_REAL": "false"
      }
    }
  }
}
```

**Important:** Replace `/path/to/agentic-x-twitter-search` with your actual project path.

### Step 3: Restart Claude Desktop

Close and reopen Claude Desktop for the changes to take effect.

### Step 4: Verify Connection

1. Click the **"+"** button at the bottom of the chat
2. Select **"Connectors"**
3. You should see **"x-twitter"** listed with tools:
   - `get_user_info`
   - `get_user_timeline`

## Option 2: Run MCP Server via Docker

If you prefer to run the MCP server in Docker, you'll need to configure Claude Desktop to execute a command that runs inside the container.

### Step 1: Create a Wrapper Script

Create a script that runs the MCP server in Docker:

**macOS/Linux** (`run-mcp.sh`):
```bash
#!/bin/bash
cd /path/to/agentic-x-twitter-search
docker compose exec -T mcp npm run mcp
```

**Windows** (`run-mcp.bat`):
```batch
@echo off
cd /d C:\path\to\agentic-x-twitter-search
docker compose exec -T mcp npm run mcp
```

Make the script executable (macOS/Linux):
```bash
chmod +x run-mcp.sh
```

### Step 2: Configure Claude Desktop

```json
{
  "mcpServers": {
    "x-twitter": {
      "command": "/path/to/agentic-x-twitter-search/run-mcp.sh",
      "env": {
        "X_API_BEARER_TOKEN": "your_bearer_token_here",
        "X_API_USE_REAL": "false"
      }
    }
  }
}
```

**Note:** Docker approach is more complex because you need to ensure:
- Docker is running
- The `mcp` container is running (`make up` or `make start-mcp`)
- The script has proper paths

## Option 3: Use tsx Directly (Simplest)

If you have `tsx` installed globally or want to use npx:

```json
{
  "mcpServers": {
    "x-twitter": {
      "command": "npx",
      "args": [
        "-y",
        "tsx",
        "/path/to/agentic-x-twitter-search/apps/mcp/server.ts"
      ],
      "env": {
        "X_API_BEARER_TOKEN": "your_bearer_token_here",
        "X_API_USE_REAL": "false"
      }
    }
  }
}
```

## Environment Variables

- **`X_API_BEARER_TOKEN`** (optional): Your X API bearer token. Only needed if you want to use real API calls.
- **`X_API_USE_REAL`** (optional): Set to `"true"` to use real API instead of mock data. Default is `"false"` (mock mode).

## Testing the Connection

Once configured, you can test in Claude Desktop:

1. Ask Claude: "What tools do you have available?"
2. Claude should list `get_user_info` and `get_user_timeline`
3. Try: "Get user info for elonmusk"
4. Try: "Get the timeline for elonmusk with 5 tweets"

## Troubleshooting

### MCP Server Not Appearing

1. **Check Claude Desktop logs:**
   - macOS: `~/Library/Logs/Claude/`
   - Windows: `%APPDATA%\Claude\logs\`
   - Look for MCP-related errors

2. **Verify the command works:**
   ```bash
   cd /path/to/agentic-x-twitter-search
   npm run mcp
   ```
   The server should start and wait for input (stdio mode).

3. **Check file paths:**
   - Ensure all paths in `claude_desktop_config.json` are absolute
   - Verify the files exist at those paths

### "Cannot find module" Errors

- Make sure you've run `npm install` in the project directory
- Check that `node_modules/@modelcontextprotocol/sdk` exists

### Mock Mode Not Working

- Verify `X_API_USE_REAL` is not set to `"true"` (or is missing)
- Check that `libs/x-twitter-api/mock-data.json` exists

## Example Claude Desktop Config (Full)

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
        "X_API_BEARER_TOKEN": "AAAAAAAAAAAAAAAAAAAAAMISSAEAAAAAGJdh5VkUU%2FYRcUAF7LBs7t5VtoI%3DLAEQlPTilMp3ABoWybFbevavQSZUZs2FORct80zwsEU9skXyfl",
        "X_API_USE_REAL": "false"
      }
    }
  }
}
```

**Remember:** Replace the paths with your actual project path!

