/**
 * X Twitter API Service Layer
 * 
 * This is the main API layer consumed by MCP server.
 * It integrates:
 * - X API Client (libs/x-twitter-api/x-api-client.ts)
 * - Redis Cache (libs/cache/redis-client.ts)
 * - Rate Limit Manager (libs/rate-limit/manager.ts)
 * 
 * Returns mock data by default to preserve API quota.
 */

import { XApiClient, XApiResponse } from './x-api-client.js';
import { getRedisCache, CacheKeys, closeRedisClient } from '../cache/redis-client.js';
import { RateLimitManager } from '../rate-limit/manager.js';

interface GetUserTimelineOptions {
  maxResults?: number;
  excludeReplies?: boolean;
  excludeRetweets?: boolean;
  paginationToken?: string;
  useRealApi?: boolean; // Override default mock mode
}

interface GetUserInfoOptions {
  useRealApi?: boolean; // Override default mock mode
}

export class XTwitterApiService {
  private apiClient: XApiClient;
  private cache: Awaited<ReturnType<typeof getRedisCache>> | null = null;
  private rateLimitManager: RateLimitManager;
  private defaultUseMock: boolean;

  constructor(config: {
    bearerToken: string;
    useMock?: boolean; // Default: true to preserve quota
  }) {
    // Default to mock mode to preserve API quota
    this.defaultUseMock = config.useMock ?? process.env.X_API_USE_MOCK !== 'false';
    
    this.apiClient = new XApiClient({
      bearerToken: config.bearerToken,
      useMock: this.defaultUseMock,
    });

    this.rateLimitManager = new RateLimitManager();

    // Initialize cache lazily (don't block constructor)
    // Cache will be initialized on first use
    this.cache = null;
  }

  /**
   * Get or initialize Redis cache (lazy initialization)
   */
  private async getCache(): Promise<Awaited<ReturnType<typeof getRedisCache>> | null> {
    if (this.cache === null) {
      // Try to initialize cache on first use (non-blocking, fails gracefully)
      this.cache = await getRedisCache();
    }
    return this.cache;
  }

  /**
   * Get user information by username
   */
  async getUserInfo(
    username: string,
    options: GetUserInfoOptions = {}
  ): Promise<XApiResponse<{ id: string; username: string; name: string }>> {
    const useRealApi = options.useRealApi ?? !this.defaultUseMock;
    const cacheKey = CacheKeys.userInfo(username);

    // Try cache first (even in mock mode, cache can help)
    const cache = await this.getCache();
    if (cache && !useRealApi) {
      const cached = await cache.get<XApiResponse<{ id: string; username: string; name: string }>>(cacheKey);
      if (cached) {
        // Silently return cached data - don't log to stdout (breaks MCP stdio protocol)
        // console.error(`[XTwitterApiService] Cache hit for user: ${username}`); // Uncomment for debugging
        return cached;
      }
    }

    // Check rate limit if using real API
    if (useRealApi) {
      const canMakeRequest = await this.rateLimitManager.canMakeReadRequest();
      if (!canMakeRequest.allowed) {
        throw new Error(`Rate limit: ${canMakeRequest.reason}`);
      }
      // Rate limit warnings are handled silently to avoid breaking MCP stdio protocol
      // if (canMakeRequest.reason) {
      //   console.error(`[XTwitterApiService] ${canMakeRequest.reason}`);
      // }
    }

    // Fetch from API (or mock)
    const response = await this.apiClient.getUserByUsername(username);

    // Cache the result (30 days for user info)
    const cacheForWrite = await this.getCache();
    if (cacheForWrite && response.data) {
      await cacheForWrite.set(cacheKey, response, 2592000); // 30 days
    }

    return response;
  }

  /**
   * Get user timeline (posts)
   */
  async getUserTimeline(
    username: string,
    options: GetUserTimelineOptions = {}
  ): Promise<XApiResponse<unknown[]>> {
    const useRealApi = options.useRealApi ?? !this.defaultUseMock;
    const maxResults = options.maxResults ?? 10;

    // First, get user info to get user ID
    const userInfo = await this.getUserInfo(username, { useRealApi });
    if (!userInfo.data?.id) {
      throw new Error(`User not found: ${username}`);
    }

    const userId = userInfo.data.id;
    const cacheKey = CacheKeys.userTimeline(userId);

    // Helper to filter timeline according to options
    const filterTimeline = (timeline: XApiResponse<unknown[]>): XApiResponse<unknown[]> => {
      if (!timeline.data || !Array.isArray(timeline.data)) return timeline;

      let filtered = timeline.data as Array<Record<string, unknown>>;

      if (options.excludeRetweets) {
        filtered = filtered.filter((tweet) => {
          const text = (tweet.text as string) || '';
          return !text.startsWith('RT ');
        });
      }

      if (options.excludeReplies) {
        filtered = filtered.filter((tweet) => {
          const text = (tweet.text as string) || '';
          return !text.startsWith('@');
        });
      }

      if (maxResults < filtered.length) {
        filtered = filtered.slice(0, maxResults);
      }

      return {
        ...timeline,
        data: filtered,
        meta: {
          ...timeline.meta,
          result_count: filtered.length,
        },
      };
    };

    // Try cache first
    const cache = await this.getCache();
    if (cache && !useRealApi) {
      const cached = await cache.get<XApiResponse<unknown[]>>(cacheKey);
      if (cached) {
        // Silently return cached data - don't log to stdout (breaks MCP stdio protocol)
        // console.error(`[XTwitterApiService] Cache hit for timeline: ${username}`); // Uncomment for debugging
        return filterTimeline(cached);
      }
    }

    // Check rate limit if using real API
    if (useRealApi) {
      const canMakeRequest = await this.rateLimitManager.canMakeReadRequest();
      if (!canMakeRequest.allowed) {
        throw new Error(`Rate limit: ${canMakeRequest.reason}`);
      }
      // Rate limit warnings are handled silently to avoid breaking MCP stdio protocol
      // if (canMakeRequest.reason) {
      //   console.error(`[XTwitterApiService] ${canMakeRequest.reason}`);
      // }
    }

    // Build request parameters
    const params: Record<string, unknown> = {
      max_results: maxResults,
      'tweet.fields': ['created_at', 'public_metrics', 'text', 'author_id'],
      'user.fields': ['username', 'name', 'verified'],
      expansions: ['author_id'],
    };

    if (options.excludeReplies) {
      params.exclude = ['replies'];
    }
    if (options.excludeRetweets) {
      params.exclude = [...(params.exclude as string[] || []), 'retweets'];
    }
    if (options.paginationToken) {
      params.pagination_token = options.paginationToken;
    }

    // Fetch from API (or mock)
    const response = await this.apiClient.getUserPostsByUsername(username, params);
    const filteredResponse = filterTimeline(response);

    // Cache the result (30 days for timeline)
    const cacheForWrite = await this.getCache();
    if (cacheForWrite && filteredResponse.data) {
      await cacheForWrite.set(cacheKey, filteredResponse, 2592000); // 30 days
    }

    return filteredResponse;
  }

  /**
   * Get budget status
   */
  async getBudgetStatus(): Promise<string> {
    return this.rateLimitManager.getBudgetStatus();
  }

  /**
   * Check if mock mode is enabled
   */
  isMockMode(): boolean {
    return this.defaultUseMock;
  }

  /**
   * Clean shutdown: close cache connections
   */
  async shutdown(): Promise<void> {
    try {
      await closeRedisClient();
    } catch (error) {
      // Silently handle shutdown errors - don't log to avoid breaking MCP stdio protocol
    }
  }
}

