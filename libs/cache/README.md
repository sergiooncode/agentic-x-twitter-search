# Redis Cache Service

Fast in-memory caching layer using Redis to minimize X API calls and stay within the 100 reads/month free tier limit.

## Usage

```typescript
import { getRedisCache, CacheKeys } from '../../libs/cache/redis-client';

// Get cache instance
const cache = await getRedisCache();

// Cache user info (30 days = 2,592,000 seconds)
await cache.set(
  CacheKeys.userInfo('elonmusk'),
  { id: '123', name: 'Elon Musk', verified: true },
  2592000 // 30 days in seconds
);

// Retrieve from cache
const userInfo = await cache.get(CacheKeys.userInfo('elonmusk'));

// Check if exists
const exists = await cache.exists(CacheKeys.userInfo('elonmusk'));

// Get TTL
const ttl = await cache.getTTL(CacheKeys.userInfo('elonmusk'));
```

## Cache Key Patterns

- `user:info:{username}` - User profile information (30 days)
- `user:timeline:{userId}` - User timeline (30 days)
- `tweet:{tweetId}` - Individual tweet (7 days)
- `tweets:{ids}` - Batch of tweets (7 days)
- `budget:monthly:{month}` - Monthly request budget
- `api:requests:{month}` - API request counter

## TTL Recommendations

Based on free tier constraints (100 reads/month):

- **User Info**: 30 days (2,592,000 seconds) - Rarely changes
- **User Timeline**: 30 days (2,592,000 seconds) - Refresh monthly
- **Individual Tweets**: 7 days (604,800 seconds) - Tweets are static
- **Batch Tweets**: 7 days (604,800 seconds)

## Docker Compose

Redis is configured in `docker-compose.yml`:

```yaml
redis:
  image: redis:7-alpine
  ports:
    - "6379:6379"
  volumes:
    - redis_data:/data
```

## Environment Variables

- `REDIS_URL` - Full Redis connection URL (default: `redis://localhost:6379`)
- `REDIS_HOST` - Redis host (default: `localhost`)
- `REDIS_PORT` - Redis port (default: `6379`)

## Error Handling

All cache operations are wrapped in try-catch blocks and return safe defaults:
- `get()` returns `null` on error
- `set()` returns `false` on error
- Operations never throw - cache failures should not break the application

## Performance

Redis provides:
- Sub-millisecond latency for cache hits
- High throughput for batch operations
- Memory-efficient storage with LRU eviction policy
- Persistence with AOF (Append Only File) for durability

