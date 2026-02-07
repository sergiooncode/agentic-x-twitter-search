import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Lazy load Prisma to avoid errors when not generated (e.g., in mock mode)
let prisma: any = null;
async function getPrisma() {
  if (!prisma) {
    try {
      const { prisma: prismaClient } = await import('../db/client.js');
      prisma = prismaClient;
    } catch (error) {
      // Prisma not available - that's okay in mock mode
      console.error('[WARNING] Prisma client not available - logging disabled');
      return null;
    }
  }
  return prisma;
}

/**
 * X API Client for making authenticated requests
 * Documentation: https://docs.x.com/x-api/posts/lookup/introduction
 */

interface XApiConfig {
  bearerToken: string;
  baseUrl?: string;
  useMock?: boolean;
}

export interface XApiResponse<T> {
  data?: T;
  meta?: {
    result_count: number;
    next_token?: string;
    previous_token?: string;
    newest_id?: string;
    oldest_id?: string;
  };
  includes?: Record<string, unknown[]>;
  errors?: Array<{
    value: string;
    detail: string;
    title: string;
    resource_type: string;
    parameter: string;
    resource_id: string;
    type: string;
  }>;
}

interface MockData {
  [username: string]: {
    user: XApiResponse<{ id: string; username: string; name: string }>;
    timeline: XApiResponse<unknown[]>;
  };
}

interface GetUserPostsParams {
  userId?: string;
  username?: string;
  maxResults?: number;
  paginationToken?: string;
  exclude?: ('replies' | 'retweets')[];
  expansions?: string[];
  'tweet.fields'?: string[];
  'user.fields'?: string[];
}

export class XApiClient {
  private bearerToken: string;
  private baseUrl: string;
  private useMock: boolean;
  private mockData: MockData | null = null;

  constructor(config: XApiConfig) {
    this.bearerToken = config.bearerToken;
    this.baseUrl = config.baseUrl || 'https://api.x.com';
    // Mock mode is DEFAULT to preserve API quota
    // Disable mock mode only if explicitly set to false or X_API_USE_REAL=true
    const useReal = config.useMock === false || process.env.X_API_USE_REAL === 'true';
    this.useMock = !useReal;
    
    if (this.useMock) {
      this.loadMockData();
    }
  }

  /**
   * Load mock data from JSON file
   */
  private loadMockData(): void {
    try {
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = dirname(__filename);
      const mockDataPath = join(__dirname, 'mock-data.json');
      const fileContent = readFileSync(mockDataPath, 'utf-8');
      this.mockData = JSON.parse(fileContent) as MockData;
      // Silently load mock data - don't log to stdout (breaks MCP stdio protocol)
      // console.error('[MOCK MODE] Loaded mock data from mock-data.json'); // Uncomment for debugging
    } catch (error) {
      console.error('[MOCK MODE] Failed to load mock data:', error);
      this.mockData = {};
    }
  }

  /**
   * Get posts for a user by user ID
   * Endpoint: GET /2/users/:id/tweets
   * Documentation: https://docs.x.com/x-api/users/get-posts
   */
  async getUserPostsByUserId(
    userId: string,
    params?: Omit<GetUserPostsParams, 'userId' | 'username'>
  ): Promise<XApiResponse<unknown[]>> {
    const url = `${this.baseUrl}/2/users/${userId}/tweets`;
    return this.makeRequest(url, params);
  }

  /**
   * Get user ID by username, then fetch their posts
   */
  async getUserPostsByUsername(
    username: string,
    params?: Omit<GetUserPostsParams, 'userId' | 'username'>
  ): Promise<XApiResponse<unknown[]>> {
    if (this.useMock && this.mockData) {
      const mockUser = this.mockData[username.toLowerCase()];
      if (mockUser?.timeline) {
        // Silently return mock data - don't log to stdout (breaks MCP stdio protocol)
        // console.error(`[MOCK MODE] Returning mock timeline for: ${username}`); // Uncomment for debugging
        // Apply max_results limit if specified
        let timeline = { ...mockUser.timeline };
        if (params?.maxResults && timeline.data && Array.isArray(timeline.data)) {
          timeline = {
            ...timeline,
            data: timeline.data.slice(0, params.maxResults),
            meta: {
              ...timeline.meta,
              result_count: Math.min(params.maxResults, timeline.data.length),
            },
          };
        }
        return timeline;
      }
      // If no mock data, return empty timeline
      // Silently return empty timeline - don't log to stdout (breaks MCP stdio protocol)
      // console.error(`[MOCK MODE] No mock timeline for ${username}, returning empty timeline`); // Uncomment for debugging
      return {
        data: [],
        meta: {
          result_count: 0,
        },
      };
    }

    // First, get the user ID from username
    const user = await this.getUserByUsername(username);
    
    if (!user.data?.id) {
      throw new Error(`User not found: ${username}`);
    }

    return this.getUserPostsByUserId(user.data.id, params);
  }

  /**
   * Get user information by username
   * Endpoint: GET /2/users/by/username/:username
   */
  async getUserByUsername(username: string): Promise<XApiResponse<{ id: string; username: string; name: string }>> {
    if (this.useMock && this.mockData) {
      const mockUser = this.mockData[username.toLowerCase()];
      if (mockUser?.user) {
        // Silently return mock data - don't log to stdout (breaks MCP stdio protocol)
        // console.error(`[MOCK MODE] Returning mock user data for: ${username}`); // Uncomment for debugging
        return mockUser.user;
      }
      // If no mock data, return a generic mock user
      // Silently return generic mock - don't log to stdout (breaks MCP stdio protocol)
      // console.error(`[MOCK MODE] No mock data for ${username}, returning generic mock user`); // Uncomment for debugging
      return {
        data: {
          id: '44196397',
          username: username.toLowerCase(),
          name: username.charAt(0).toUpperCase() + username.slice(1),
        },
      };
    }
    
    const url = `${this.baseUrl}/2/users/by/username/${username}`;
    return this.makeRequest(url);
  }

  /**
   * Make an authenticated request to the X API and log it via Prisma
   */
  private async makeRequest<T>(
    url: string,
    params?: Record<string, unknown>
  ): Promise<XApiResponse<T>> {
    // In mock mode, this should not be called for user/timeline requests
    // But handle it gracefully if it is
    if (this.useMock) {
      console.error(`[MOCK MODE] makeRequest called for ${url} - this should not happen in mock mode`);
      throw new Error('Mock mode: makeRequest should not be called directly');
    }

    const urlObj = new URL(url);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            urlObj.searchParams.append(key, value.join(','));
          } else {
            urlObj.searchParams.append(key, String(value));
          }
        }
      });
    }

    const fullUrl = urlObj.toString();

    try {
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.bearerToken}`,
          'Content-Type': 'application/json',
        },
      });

      // Best-effort logging of the API request
      try {
        const prismaClient = await getPrisma();
        if (prismaClient) {
          await prismaClient.apiRequestLog.create({
            data: {
              method: 'GET',
              url: fullUrl,
              endpoint: urlObj.pathname,
              statusCode: response.status,
            },
          });
        }
      } catch {
        // Never block the main flow if logging fails
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          `X API request failed: ${response.status} ${response.statusText}. ${JSON.stringify(
            errorData,
          )}`,
        );
      }

      return (await response.json()) as XApiResponse<T>;
    } catch (error) {
      // Also log failures where fetch itself throws
      try {
        const prismaClient = await getPrisma();
        if (prismaClient) {
          await prismaClient.apiRequestLog.create({
            data: {
              method: 'GET',
              url: fullUrl,
              endpoint: urlObj.pathname,
              statusCode: 0,
            },
          });
        }
      } catch {
        // ignore logging errors
      }

      throw error;
    }
  }
}


