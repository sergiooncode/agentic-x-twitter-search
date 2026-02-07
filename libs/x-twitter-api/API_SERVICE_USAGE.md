# X Twitter API Service Usage

This is the main API layer that will be consumed by the MCP server. It integrates caching, rate limiting, and returns mock data by default.

## Architecture

```
MCP Server
    ↓
XTwitterApiService (this layer)
    ↓
    ├──► XApiClient (libs/x-twitter-api/x-api-client.ts)
    ├──► Redis Cache (libs/cache/redis-client.ts)
    └──► Rate Limit Manager (libs/rate-limit/manager.ts)
```

## Usage

### Basic Example

```typescript
import { XTwitterApiService } from './libs/x-twitter-api/index.js';

// Initialize service (mock mode by default)
const apiService = new XTwitterApiService({
  bearerToken: 'your_token_here',
  // useMock: true (default) - preserves API quota
});

// Get user info
const userInfo = await apiService.getUserInfo('elonmusk');
console.log(userInfo.data);

// Get user timeline
const timeline = await apiService.getUserTimeline('elonmusk', {
  maxResults: 10,
  excludeReplies: false,
  excludeRetweets: false,
});
console.log(timeline.data);

// Check budget status
const budget = await apiService.getBudgetStatus();
console.log(budget);
```

### Mock Mode (Default)

By default, the service returns mock data to preserve your API quota:

```typescript
const apiService = new XTwitterApiService({
  bearerToken: 'your_token', // Required but not used in mock mode
});

// Returns mock data - no API calls made
const timeline = await apiService.getUserTimeline('elonmusk');
```

### Real API Mode

To make real API calls, set `useMock: false`:

```typescript
const apiService = new XTwitterApiService({
  bearerToken: 'your_token',
  useMock: false, // Enable real API calls
});

// Makes real API call (checks rate limits first)
const timeline = await apiService.getUserTimeline('elonmusk');
```

Or use environment variable:
```bash
export X_API_USE_MOCK=false
```

### Options

#### getUserTimeline Options

```typescript
await apiService.getUserTimeline('elonmusk', {
  maxResults: 20,           // Number of tweets (default: 10)
  excludeReplies: true,    // Exclude replies
  excludeRetweets: true,    // Exclude retweets
  paginationToken: '...',   // Pagination token
  useRealApi: false,       // Override default mock mode
});
```

#### getUserInfo Options

```typescript
await apiService.getUserInfo('elonmusk', {
  useRealApi: false,       // Override default mock mode
});
```

## Features

### 1. Automatic Caching
- User info cached for 30 days
- User timelines cached for 30 days
- Cache-first strategy (returns cached data if available)

### 2. Rate Limit Management
- Tracks monthly budget (100 reads/month free tier)
- Warns at 80% usage
- Blocks at 95% usage
- Automatically checks before making real API calls

### 3. Mock Mode by Default
- Returns mock data to preserve quota
- No API calls made unless explicitly enabled
- Same response structure as real API

### 4. Error Handling
- Gracefully handles missing Redis cache
- Gracefully handles missing Prisma database
- Clear error messages for rate limits

## Integration with MCP Server

The MCP server will use this service like:

```typescript
// In apps/mcp/tools/user-timeline.ts
import { XTwitterApiService } from '../../libs/x-twitter-api/index.js';

export async function getUserTimelineTool(username: string) {
  const apiService = new XTwitterApiService({
    bearerToken: process.env.X_API_BEARER_TOKEN!,
  });
  
  return await apiService.getUserTimeline(username);
}
```

## Current Mock Data

- `elonmusk` - 10 tweets from February 2, 2026

To add more mock data, edit `libs/x-twitter-api/mock-data.json`.

