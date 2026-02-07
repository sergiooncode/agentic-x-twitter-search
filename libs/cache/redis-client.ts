/**
 * Redis client for fast in-memory caching
 * Used for aggressive caching to minimize X API calls (100 reads/month limit)
 */

import { createClient, RedisClientType } from 'redis';

let redisClient: RedisClientType | null = null;

export async function getRedisClient(): Promise<RedisClientType> {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  const redisUrl = process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}`;

  redisClient = createClient({
    url: redisUrl,
    socket: {
      connectTimeout: 2000, // 2 second timeout
      reconnectStrategy: false, // Don't auto-reconnect if connection fails
    },
  }) as RedisClientType;

  redisClient.on('error', (err) => {
    // Silently handle errors - don't log to avoid breaking MCP stdio protocol
    // Errors are handled by throwing in the connect() call below
  });

  redisClient.on('connect', () => {
    // Silently connect - don't log to stdout (breaks MCP stdio protocol)
    // console.error('[Redis] Client Connected'); // Uncomment for debugging
  });

  if (!redisClient.isOpen) {
    // Add timeout to prevent hanging if Redis is unavailable
    const connectPromise = redisClient.connect();
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Redis connection timeout')), 1000); // 1 second timeout
    });
    
    try {
      await Promise.race([connectPromise, timeoutPromise]);
    } catch (error) {
      // Connection failed or timed out - clean up silently
      // Redis is optional, so we don't throw - just return null client
      try {
        if (redisClient && redisClient.isOpen) {
          await redisClient.quit();
        }
      } catch {
        // Ignore cleanup errors
      }
      redisClient = null;
      throw error; // Re-throw so caller knows connection failed
    }
  }

  return redisClient;
}

export async function closeRedisClient(): Promise<void> {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
    redisClient = null;
  }
}

/**
 * Cache helper functions with TTL support
 */
export class RedisCache {
  private client: RedisClientType;

  constructor(client: RedisClientType) {
    this.client = client;
  }

  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      if (!value) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      console.error(`Redis get error for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set value in cache with TTL (time to live in seconds)
   */
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<boolean> {
    try {
      const serialized = JSON.stringify(value);
      if (ttlSeconds) {
        await this.client.setEx(key, ttlSeconds, serialized);
      } else {
        await this.client.set(key, serialized);
      }
      return true;
    } catch (error) {
      console.error(`Redis set error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Delete key from cache
   */
  async delete(key: string): Promise<boolean> {
    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      console.error(`Redis delete error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      console.error(`Redis exists error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Get TTL (time to live) for a key in seconds
   */
  async getTTL(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (error) {
      console.error(`Redis TTL error for key ${key}:`, error);
      return -1;
    }
  }

  /**
   * Set expiration for existing key
   */
  async expire(key: string, ttlSeconds: number): Promise<boolean> {
    try {
      const result = await this.client.expire(key, ttlSeconds);
      // Redis expire returns number of keys that were updated (0 or 1)
      return result === 1;
    } catch (error) {
      console.error(`Redis expire error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Get multiple keys at once
   */
  async mGet<T>(keys: string[]): Promise<(T | null)[]> {
    try {
      const values = await this.client.mGet(keys);
      return values.map((v) => (v ? (JSON.parse(v) as T) : null));
    } catch (error) {
      console.error(`Redis mGet error:`, error);
      return keys.map(() => null);
    }
  }

  /**
   * Set multiple keys at once
   */
  async mSet(
    keyValuePairs: Array<{ key: string; value: unknown; ttlSeconds?: number }>,
  ): Promise<boolean> {
    try {
      // Use pipeline for better performance
      const pipeline = this.client.multi();
      
      for (const { key, value, ttlSeconds } of keyValuePairs) {
        const serialized = JSON.stringify(value);
        if (ttlSeconds) {
          pipeline.setEx(key, ttlSeconds, serialized);
        } else {
          pipeline.set(key, serialized);
        }
      }
      
      await pipeline.exec();
      return true;
    } catch (error) {
      console.error(`Redis mSet error:`, error);
      return false;
    }
  }

  /**
   * Delete multiple keys
   */
  async mDelete(keys: string[]): Promise<number> {
    try {
      return await this.client.del(keys);
    } catch (error) {
      console.error(`Redis mDelete error:`, error);
      return 0;
    }
  }

  /**
   * Get all keys matching a pattern
   */
  async keys(pattern: string): Promise<string[]> {
    try {
      return await this.client.keys(pattern);
    } catch (error) {
      console.error(`Redis keys error for pattern ${pattern}:`, error);
      return [];
    }
  }

  /**
   * Clear all cache (use with caution!)
   */
  async flushAll(): Promise<boolean> {
    try {
      await this.client.flushAll();
      return true;
    } catch (error) {
      console.error('Redis flushAll error:', error);
      return false;
    }
  }
}

/**
 * Get a RedisCache instance
 * Returns null if Redis is unavailable (non-blocking)
 */
export async function getRedisCache(): Promise<RedisCache | null> {
  try {
    const client = await getRedisClient();
    return new RedisCache(client);
  } catch (error) {
    // Redis is optional - return null if unavailable
    return null;
  }
}

/**
 * Cache key generators for consistent naming
 */
export const CacheKeys = {
  userInfo: (username: string) => `user:info:${username}`,
  userTimeline: (userId: string) => `user:timeline:${userId}`,
  tweet: (tweetId: string) => `tweet:${tweetId}`,
  tweets: (tweetIds: string[]) => `tweets:${tweetIds.sort().join(',')}`,
  monthlyBudget: (month: string) => `budget:monthly:${month}`,
  apiRequestCount: (month: string) => `api:requests:${month}`,
} as const;

