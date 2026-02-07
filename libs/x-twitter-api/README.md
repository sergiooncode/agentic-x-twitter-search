# X Twitter API Client

X (Twitter) API client with mock mode support for development.

## Mock Mode (Default)

**Mock mode is enabled by default** to preserve your API quota (100 reads/month on free tier). Mock mode returns saved responses instead of making real API calls.

### Default Behavior (Mock Mode)

```bash
# Uses mock data - no API calls made
npm run cli posts -- --user elonmusk --bearer-token YOUR_TOKEN
```

### Enable Real API Calls

**Option 1: CLI Flag**
```bash
npm run cli posts -- --user elonmusk --bearer-token YOUR_TOKEN --real
```

**Option 2: Environment Variable**
```bash
export X_API_USE_REAL=true
npm run cli posts -- --user elonmusk --bearer-token YOUR_TOKEN
```

### Mock Data

Mock data is stored in `mock-data.json`. The structure is:

```json
{
  "username": {
    "user": { /* User lookup response */ },
    "timeline": { /* Timeline response */ }
  }
}
```

### Adding More Mock Data

1. Make a real API call to get the response:
   ```bash
   npm run cli posts -- --user someuser --bearer-token YOUR_TOKEN
   ```

2. Copy the response and add it to `mock-data.json`:
   ```json
   {
     "someuser": {
       "user": { /* paste user response */ },
       "timeline": { /* paste timeline response */ }
     }
   }
   ```

3. Use mock mode to test:
   ```bash
   npm run cli posts -- --user someuser --bearer-token YOUR_TOKEN --mock
   ```

### Current Mock Data

- `elonmusk` - 10 tweets from February 2, 2026

### Notes

- Mock mode respects `max_results` parameter (slices the mock data)
- Mock mode does NOT make any API calls (saves your quota!)
- Mock mode logs `[MOCK MODE]` messages to stderr
- If a username is not in mock data, returns empty/generic responses

