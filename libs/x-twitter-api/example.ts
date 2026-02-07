/**
 * Example usage of XTwitterApiService
 * 
 * Run with: tsx libs/x-twitter-api/example.ts
 */

import { XTwitterApiService } from './api-service.js';

async function main() {
  // Initialize service (mock mode by default)
  const apiService = new XTwitterApiService({
    bearerToken: process.env.X_API_BEARER_TOKEN || 'mock_token',
    // useMock: true (default) - preserves API quota
  });

  console.log('=== X Twitter API Service Example ===\n');
  console.log(`Mock mode: ${apiService.isMockMode()}\n`);

  try {
    // Get user info
    console.log('1. Getting user info for elonmusk...');
    const userInfo = await apiService.getUserInfo('elonmusk');
    console.log('User Info:', JSON.stringify(userInfo.data, null, 2));
    console.log('');

    // Get user timeline
    console.log('2. Getting timeline for elonmusk (10 tweets)...');
    const timeline = await apiService.getUserTimeline('elonmusk', {
      maxResults: 10,
    });
    console.log(`Found ${timeline.data?.length || 0} tweets`);
    if (timeline.data && timeline.data.length > 0) {
      const firstTweet = timeline.data[0] as any;
      console.log('First tweet:', firstTweet.text?.substring(0, 100) + '...');
    }
    console.log('');

    // Get budget status
    console.log('3. Budget status:');
    const budget = await apiService.getBudgetStatus();
    console.log(budget);
    console.log('');

    // Example with options
    console.log('4. Getting timeline with options (5 tweets, exclude retweets)...');
    const timelineFiltered = await apiService.getUserTimeline('elonmusk', {
      maxResults: 5,
      excludeRetweets: true,
    });
    console.log(`Found ${timelineFiltered.data?.length || 0} tweets (excluding retweets)`);
    console.log('');

  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : error);
    process.exit(1);
  } finally {
    // Clean shutdown to avoid hanging due to open connections
    try {
      await apiService.shutdown();
    } catch (err) {
      console.error('Error during shutdown:', err);
    }
  }
}

main();

