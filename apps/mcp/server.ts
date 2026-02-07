#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio';
import {
  CallToolRequestSchema,
  CompatibilityCallToolResultSchema,
  ListToolsRequestSchema,
  ListToolsResultSchema,
} from '@modelcontextprotocol/sdk/types';
import { XTwitterApiService } from '../../libs/x-twitter-api/index.js';

// Configure API service (mock mode by default)
const apiService = new XTwitterApiService({
  bearerToken: process.env.X_API_BEARER_TOKEN || 'mock_token',
  useMock: process.env.X_API_USE_REAL !== 'true',
});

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

  return {
    tools,
  } as any; // Match ListToolsResultSchema
});

// tools/call handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    if (name === 'get_user_info') {
      const username = String(args?.username || '');
      const useRealApi = Boolean(args?.useRealApi);
      const res = await apiService.getUserInfo(username, { useRealApi });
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

      const res = await apiService.getUserTimeline(username, {
        maxResults,
        excludeReplies,
        excludeRetweets,
        paginationToken,
        useRealApi,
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
  try {
    await apiService.shutdown();
  } catch (err) {
    // Don't log to stderr during shutdown - MCP protocol is sensitive
    // Errors are handled silently to avoid breaking stdio communication
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start the server
(async () => {
  try {
    await server.connect(transport);
  } catch (err: unknown) {
    // Don't log to stderr - MCP protocol uses stdio for JSON-RPC
    // Errors are handled silently to avoid breaking communication
    await apiService.shutdown().catch(() => {});
    process.exit(1);
  }
})();
