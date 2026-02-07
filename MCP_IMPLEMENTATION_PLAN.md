# MCP Server Implementation Plan for X/Twitter API

## Overview

This plan outlines the implementation of a Model Context Protocol (MCP) server that enables Claude Desktop to interact with the X (Twitter) API, optimized for the **Free tier limitations**.

## X API Free Tier Constraints

### Critical Limitations
- **100 reads per month** - Extremely limited! (~3 reads per day)
- **500 posts per month** - Write limit at app level
- **1 Project, 1 App, 1 Environment** - Single app constraint
- **Historical data**: Only the 3,200 most recent tweets per user
- **No filtered streams**: Streaming requires paid tier
- **No search endpoint**: Requires Basic tier+

### Impact on Implementation
With only **100 reads per month**, we must:
1. **Aggressive caching** - Cache everything for maximum duration
2. **Batch operations** - Maximize data per request
3. **Smart request budgeting** - Track monthly usage carefully
4. **User education** - Clear warnings about limits
5. **Offline-first** - Prioritize cached data over API calls

### Available Endpoints (Free Tier)
- ✅ `GET /2/users/:id/tweets` - Get user timeline (up to 100 tweets per request) - **Use sparingly!**
- ✅ `GET /2/users/by/username/:username` - Get user by username - **Cache heavily!**
- ✅ `GET /2/tweets/:id` - Get single tweet by ID - **Batch up to 100!**
- ✅ `GET /2/tweets` - Get multiple tweets by IDs (up to 100) - **Preferred method!**
- ❌ Filtered streams (Paid tier only)
- ❌ Search tweets (requires Basic tier+)

### Request Budget Strategy
**100 reads/month = ~3.3 reads/day**

Optimal usage pattern:
- **Day 1**: Fetch 5-10 user timelines (100 tweets each) = 5-10 reads → Get 500-1000 tweets
- **Days 2-30**: Use cached data exclusively
- **Batch tweet lookups**: Always batch up to 100 tweet IDs per request
- **User info**: Cache for 30 days (rarely changes)

## Architecture

```
┌─────────────────┐
│  Claude Desktop │
└────────┬────────┘
         │ MCP Protocol (stdio/SSE)
         ▼
┌─────────────────┐
│   MCP Server    │
│  (apps/mcp/)    │
└────────┬────────┘
         │
         ├──► X API Client (libs/x-api/)
         ├──► Cache Layer (libs/cache/)
         ├──► Rate Limit Manager (libs/rate-limit/)
         └──► Database (Prisma - libs/db/)
```

## Implementation Phases

### Phase 1: MCP Server Foundation
**Goal**: Basic MCP server structure with minimal tools

#### 1.1 Setup MCP Server
- [ ] Install `@modelcontextprotocol/sdk` dependency
- [ ] Create `apps/mcp/server.ts` - Main MCP server entry point
- [ ] Implement stdio transport for Claude Desktop
- [ ] Add basic error handling and logging

#### 1.2 Core Tools (Minimal Set)
Implement these tools first to stay within rate limits:

**Tool 1: `get_user_timeline`**
- Input: `username` or `userId`, `maxResults` (default: 10)
- Function: Fetch user's recent tweets
- Caching: 5 minutes
- Rate limit: ~1 request per user

**Tool 2: `get_user_info`**
- Input: `username`
- Function: Get user profile information
- Caching: 15 minutes (user info rarely changes)
- Rate limit: ~1 request per user

**Tool 3: `get_tweet_by_id`**
- Input: `tweetId`
- Function: Get specific tweet details
- Caching: 10 minutes
- Rate limit: Can batch up to 100 IDs

#### 1.3 Rate Limit Manager
- [ ] Create `libs/rate-limit/manager.ts`
- [ ] Track requests in Prisma `ApiRequestLog` table
- [ ] Implement sliding window counter (15-minute windows)
- [ ] Add rate limit checking before API calls
- [ ] Return clear error messages when limits are hit

### Phase 2: Caching Layer
**Goal**: Minimize API calls through intelligent caching

#### 2.1 Database Caching Schema
Extend Prisma schema with **long-term caching**:

```prisma
model CachedUser {
  id          String   @id
  username    String   @unique
  name        String?
  verified    Boolean?
  description String?
  followersCount Int?
  followingCount Int?
  tweetCount  Int?
  cachedAt    DateTime @default(now())
  expiresAt   DateTime @default(dbgenerated("(cached_at + INTERVAL '30 days')"))
  // Cache for 30 days - user info rarely changes
}

model CachedTweet {
  id          String   @id
  text        String   @db.Text
  authorId    String
  authorUsername String?
  createdAt   DateTime
  publicMetrics Json?  // Store engagement metrics
  cachedAt    DateTime @default(now())
  expiresAt   DateTime @default(dbgenerated("(cached_at + INTERVAL '7 days')"))
  // Cache for 7 days - tweets are relatively static
  @@index([authorId])
  @@index([createdAt])
}

model CachedUserTimeline {
  userId      String
  username    String
  tweetIds    String[] // Array of tweet IDs (up to 100)
  lastTweetId String?  // For pagination
  cachedAt    DateTime @default(now())
  expiresAt   DateTime @default(dbgenerated("(cached_at + INTERVAL '30 days')"))
  // Cache for 30 days - only refresh monthly
  @@unique([userId])
  @@index([username])
}

model MonthlyRequestBudget {
  id          String   @id @default(cuid())
  month       String   @unique // Format: "2024-01"
  readsUsed   Int      @default(0)
  readsLimit  Int      @default(100)
  postsUsed   Int      @default(0)
  postsLimit  Int      @default(500)
  updatedAt   DateTime @updatedAt
}
```

#### 2.2 Cache Implementation (Aggressive)
- [ ] Create `libs/cache/tweet-cache.ts`
- [ ] Implement **cache-first, API-last** strategy:
  1. **Always check cache first** - even if expired
  2. **Only fetch from API if**:
     - Cache completely missing
     - User explicitly requests refresh
     - Monthly budget allows it
  3. Store in cache with long expiration
- [ ] Cache durations (optimized for 100 reads/month):
  - User info: **30 days** (rarely changes)
  - User timeline: **30 days** (refresh monthly)
  - Individual tweets: **7 days** (tweets are static)
- [ ] **Stale-while-revalidate**: Return stale cache immediately, refresh in background if budget allows

### Phase 3: Advanced Features (Rate-Limit Aware)
**Goal**: Add more capabilities while respecting limits

#### 3.1 Batch Operations
- [ ] Implement `get_multiple_tweets` tool
- [ ] Batch up to 100 tweet IDs per request
- [ ] Use cache to avoid redundant API calls

#### 3.2 Smart Polling
- [ ] Create `get_user_timeline_since` tool
- [ ] Use `since_id` parameter to get only new tweets
- [ ] Reduces data transfer and API calls

#### 3.3 Search Alternative (Free Tier Workaround)
Since search requires Basic tier, implement:
- [ ] `search_user_timeline` - Search within a user's cached timeline
- [ ] Uses database queries instead of API search
- [ ] Only searches tweets already fetched

### Phase 4: MCP Resources
**Goal**: Expose data as MCP resources for Claude to read

#### 4.1 User Timeline Resource
- [ ] Resource URI: `x://user/{username}/timeline`
- [ ] Returns formatted timeline data
- [ ] Updates when cache expires

#### 4.2 User Profile Resource
- [ ] Resource URI: `x://user/{username}/profile`
- [ ] Returns user profile information

### Phase 5: Prompts & Context
**Goal**: Help Claude understand X API data

#### 5.1 System Prompts
- [ ] Add prompts explaining:
  - Rate limit constraints
  - Cache behavior
  - Available data limitations (3,200 tweet history)

#### 5.2 Context Templates
- [ ] Create templates for common queries:
  - "What are the latest trends?" → Aggregate multiple user timelines
  - "Summarize my mentions" → Requires user context auth (if available)

## File Structure

```
apps/
  mcp/
    server.ts              # Main MCP server
    tools/
      user-timeline.ts    # get_user_timeline tool
      user-info.ts        # get_user_info tool
      tweet-lookup.ts     # get_tweet_by_id tool
      batch-tweets.ts     # get_multiple_tweets tool
    resources/
      user-timeline-resource.ts
      user-profile-resource.ts
    prompts/
      system-prompt.ts

libs/
  x-api/
    client.ts            # Existing XApiClient (reuse)
  cache/
    tweet-cache.ts       # Caching layer
    user-cache.ts
  rate-limit/
    manager.ts           # Rate limit tracking
    window.ts            # Sliding window implementation
  db/
    prisma/
      schema.prisma      # Extended with cache models
    client.ts           # Existing Prisma client
```

## Monthly Request Budget Strategy

### Budget Allocation (100 reads/month)
- **Reserve 10% for overhead**: 90 usable reads
- **Optimal monthly pattern**:
  - **Week 1**: 30 reads → Fetch 3-5 user timelines (100 tweets each) = 300-500 tweets cached
  - **Weeks 2-4**: 0-5 reads → Only for critical missing data
  - **Batch operations**: Always batch up to 100 tweet IDs per request
  - **User info**: Fetch once, cache for 30 days

### Monthly Budget Tracking
- [ ] Create `MonthlyRequestBudget` table in Prisma
- [ ] Track reads per month: `SELECT COUNT(*) FROM ApiRequestLog WHERE createdAt >= start_of_month`
- [ ] **Warn at 80%** (80 reads used)
- **Block at 95%** (95 reads used) - Save 5 for emergencies
- [ ] Reset counter monthly
- [ ] Show budget status in MCP responses

### Request Prioritization
1. **High priority**: User info (cache for 30 days)
2. **Medium priority**: User timelines (batch fetch, cache 30 days)
3. **Low priority**: Individual tweets (prefer batch, cache 7 days)
4. **Never**: Redundant requests for cached data

## Caching Strategy

### Cache Hit Rates (Target with 100 reads/month)
- User info: **99%+** (30-day cache, fetch once per month)
- User timelines: **95%+** (30-day cache, batch fetch monthly)
- Individual tweets: **90%+** (7-day cache, batch operations)
- **Overall target**: **95%+ cache hit rate** to stay within budget

### Cache Invalidation (Conservative)
- **Time-based**: Only expire after full duration (30 days for most)
- **Manual refresh**: `refresh_cache` tool - **WARN user about budget impact**
- **Smart refresh**: Only if:
  - Cache completely missing
  - Monthly budget allows (check before API call)
  - User explicitly requests (with budget warning)
- **Never auto-refresh**: Always prefer stale cache over API calls

## Error Handling

### Monthly Budget Errors
- Return clear MCP error: "Monthly read limit reached (100/month). Budget resets on [date]"
- **Always suggest**: "Using cached data instead. Cache expires on [date]"
- Show budget status: "X/100 reads used this month"
- Provide cache expiration dates
- **Never make API call if budget exceeded** - always return cached data

### API Errors
- Log to `ApiRequestLog` with status code
- Return user-friendly error messages
- Preserve stack traces for debugging

## Testing Strategy

### Unit Tests
- [ ] Rate limit manager calculations
- [ ] Cache hit/miss logic
- [ ] API client error handling

### Integration Tests
- [ ] MCP server with mock X API
- [ ] Cache persistence
- [ ] Rate limit enforcement

### Manual Testing
- [ ] Connect to Claude Desktop
- [ ] Test each tool
- [ ] Verify rate limit behavior
- [ ] Test cache behavior

## Dependencies to Add

```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^0.5.0"
  }
}
```

## Configuration

### Environment Variables
```bash
# X API
X_API_BEARER_TOKEN=your_token

# Database
DATABASE_URL=postgresql://...

# MCP Server
MCP_SERVER_NAME=x-twitter-mcp
MCP_SERVER_VERSION=1.0.0

# Cache Settings (Optimized for 100 reads/month)
CACHE_USER_INFO_TTL=2592000000  # 30 days (2,592,000 seconds)
CACHE_TIMELINE_TTL=2592000000   # 30 days
CACHE_TWEET_TTL=604800000       # 7 days (604,800 seconds)

# Monthly Budget Limits
MONTHLY_READ_LIMIT=100
MONTHLY_POST_LIMIT=500
MONTHLY_BUDGET_WARN_THRESHOLD=80  # 80% (80 reads)
MONTHLY_BUDGET_BLOCK_THRESHOLD=95 # 95% (95 reads)
```

## Claude Desktop Configuration

Users will add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "x-twitter": {
      "command": "node",
      "args": ["/path/to/apps/mcp/server.js"],
      "env": {
        "X_API_BEARER_TOKEN": "...",
        "DATABASE_URL": "..."
      }
    }
  }
}
```

## Success Metrics (Free Tier Optimized)

1. **Monthly Budget Compliance**: < 100 reads per month (ideally < 50)
2. **Cache Hit Rate**: > 95% average (critical for free tier)
3. **Response Time**: < 1 second for cached requests
4. **Error Rate**: < 1% of requests
5. **Budget Efficiency**: > 500 tweets cached per read (batch operations)
6. **User Satisfaction**: Clear warnings, always return cached data when possible

## Future Enhancements (Requires Paid Tier)

If upgrading to Basic/Pro tier:
- [ ] Search tweets endpoint
- [ ] Filtered streams
- [ ] Higher rate limits
- [ ] Historical data beyond 3,200 tweets

## Implementation Priority (Revised for Free Tier)

1. **Week 1**: 
   - Phase 1 (MCP foundation + 3 core tools)
   - **Critical**: Monthly budget tracker
   - **Critical**: Budget checking before every API call

2. **Week 2**: 
   - Phase 2 (Aggressive caching layer)
   - **Critical**: 30-day cache durations
   - **Critical**: Cache-first, API-last strategy

3. **Week 3**: 
   - Phase 3 (Batch operations - maximize efficiency)
   - Smart request batching
   - Budget-aware refresh logic

4. **Week 4**: 
   - Phase 4-5 (Resources & prompts)
   - User education about limits
   - Budget status in responses

## Critical Implementation Notes

### Free Tier Constraints
- **100 reads/month is EXTREMELY limited** - must be hyper-aggressive with caching
- **Always check monthly budget before API calls**
- **Prefer stale cache over API calls** - better to show old data than exhaust budget
- **Batch everything** - maximize data per request (up to 100 tweet IDs)
- **User education is critical** - clearly communicate limits and cache status

### Best Practices
- All API requests are already logged via Prisma (existing implementation)
- Reuse existing `XApiClient` from `libs/x-twitter-api/x-api-client.ts`
- Consider creating a shared library at `libs/x-api/` for reuse
- MCP server can run standalone or be integrated into existing app
- **Implement budget checking as middleware** - block API calls if budget exceeded
- **Return cache status in all responses** - let users know data freshness
- **Monthly reset logic** - automatically reset budget counter on 1st of month

### Recommended Usage Pattern
1. **Initial setup**: User provides list of 3-5 accounts to follow
2. **Day 1**: Fetch all timelines (3-5 reads) → Cache 500-1000 tweets
3. **Days 2-30**: Use cached data exclusively
4. **Month 2**: Refresh cache (3-5 reads) → Repeat cycle

This pattern uses only **6-10 reads per month** while maintaining useful functionality.

