#!/usr/bin/env node
/**
 * MCP Server with Logging
 * 
 * This version logs to a file for debugging purposes.
 * For production, use server.ts (which is silent).
 */

import { Server } from '@modelcontextprotocol/sdk/server';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio';
import {
  CallToolRequestSchema,
  CompatibilityCallToolResultSchema,
  ListToolsRequestSchema,
  ListToolsResultSchema,
} from '@modelcontextprotocol/sdk/types';
import { XTwitterApiService } from '../../libs/x-twitter-api/index.js';
import { writeFileSync, appendFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

// Log file location
const LOG_FILE = join(homedir(), 'Library', 'Logs', 'x-twitter-mcp.log');

function log(message: string, data?: unknown) {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] ${message}${data ? '\n' + JSON.stringify(data, null, 2) : ''}\n`;
  try {
    appendFileSync(LOG_FILE, logEntry, 'utf-8');
  } catch (error) {
    // If logging fails, don't break the server
  }
}

// Initialize log file
try {
  writeFileSync(LOG_FILE, `=== X-Twitter MCP Server Started ===\n`, 'utf-8');
} catch (error) {
  // Continue even if log file can't be created
}

log('Initializing MCP server...');

// Configure API service (mock mode by default)
const apiService = new XTwitterApiService({
  bearerToken: process.env.X_API_BEARER_TOKEN || 'mock_token',
  useMock: process.env.X_API_USE_REAL !== 'true',
});

log('API service initialized', { mockMode: apiService.isMockMode() });

const transport = new StdioServerTransport();

// Minimal capabilities: we only claim tools support for now
const server = new Server(
  { name: 'x-twitter-mcp', version: '1.0.0' },
  {
    capabilities: {
      tools: {
        list: true,
        call: true,
      },
      logging: undefined,
      prompts: undefined,
      resources: undefined,
      sampling: undefined,
    } as any,
  },
);

// tools/list handler
server.setRequestHandler(ListToolsRequestSchema, async (request) => {
  log('tools/list request received');
  const tools = [
    {
      name: 'get_user_info',
      description: 'Get user profile info from X (mock by default)',
      inputSchema: {
        type: 'object',
        properties: {
          username: { type: 'string', description: 'Username without @' },
          useRealApi: {
            type: 'boolean',
            description: 'Use real API instead of mock data (default false)',
          },
        },
        required: ['username'],
      },
    },
    {
      name: 'get_user_timeline',
      description: 'Get recent tweets for a user (mock by default)',
      inputSchema: {
        type: 'object',
        properties: {
          username: { type: 'string', description: 'Username without @' },
          maxResults: {
            type: 'number',
            minimum: 1,
            maximum: 100,
            description: 'Max number of tweets to return (default 10)',
          },
          excludeReplies: { type: 'boolean' },
          excludeRetweets: { type: 'boolean' },
          paginationToken: { type: 'string' },
          useRealApi: {
            type: 'boolean',
            description: 'Use real API instead of mock data (default false)',
          },
        },
        required: ['username'],
      },
    },
  ];

  log('tools/list response', { toolCount: tools.length });
  return {
    tools,
  } as any;
});

// tools/call handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  log('tools/call request', { tool: name, args });

  try {
    if (name === 'get_user_info') {
      const username = String(args?.username || '');
      const useRealApi = Boolean(args?.useRealApi);
      log('Calling getUserInfo', { username, useRealApi });
      const res = await apiService.getUserInfo(username, { useRealApi });
      log('getUserInfo result', { username, hasData: !!res.data });
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(res, null, 2),
          },
        ],
      } as any;
    }

    if (name === 'get_user_timeline') {
      const username = String(args?.username || '');
      const maxResults = Number(args?.maxResults || 10);
      const excludeReplies = Boolean(args?.excludeReplies);
      const excludeRetweets = Boolean(args?.excludeRetweets);
      const paginationToken =
        typeof args?.paginationToken === 'string' ? args.paginationToken : undefined;
      const useRealApi = Boolean(args?.useRealApi);

      log('Calling getUserTimeline', {
        username,
        maxResults,
        excludeReplies,
        excludeRetweets,
        useRealApi,
      });

      const res = await apiService.getUserTimeline(username, {
        maxResults,
        excludeReplies,
        excludeRetweets,
        paginationToken,
        useRealApi,
      });

      log('getUserTimeline result', {
        username,
        tweetCount: res.data?.length || 0,
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(res, null, 2),
          },
        ],
      } as any;
    }

    log('Unknown tool called', { tool: name });
    return {
      content: [
        {
          type: 'text',
          text: `Unknown tool: ${name}`,
        },
      ],
      isError: true,
    } as any;
  } catch (error) {
    log('Tool call error', {
      tool: name,
      error: error instanceof Error ? error.message : String(error),
    });
    return {
      content: [
        {
          type: 'text',
          text:
            'Error calling tool ' +
            name +
            ': ' +
            (error instanceof Error ? error.message : String(error)),
        },
      ],
      isError: true,
    } as any;
  }
});

// Graceful shutdown
const shutdown = async (): Promise<void> => {
  log('Shutting down server...');
  try {
    await apiService.shutdown();
    log('Server shutdown complete');
  } catch (err) {
    log('Shutdown error', { error: err instanceof Error ? err.message : String(err) });
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start the server
(async () => {
  try {
    log('Connecting server to transport...');
    await server.connect(transport);
    log('Server connected and ready');
  } catch (err: unknown) {
    log('Server connection error', {
      error: err instanceof Error ? err.message : String(err),
    });
    await apiService.shutdown().catch(() => {});
    process.exit(1);
  }
})();

