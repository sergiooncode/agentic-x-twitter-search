import { Command, Option } from 'commander';
import { XApiClient } from '../../libs/x-twitter-api/x-api-client.js';

const program = new Command();
const postsCommand = new Command('posts');

postsCommand
  .description('Get posts for a user using the X API')
  .addOption(
    new Option('-u, --user <username>', 'username (without @)')
      .conflicts('userId')
  )
  .addOption(
    new Option('--userId <id>', 'user ID')
      .conflicts('user')
  )
  .addOption(
    new Option('-m, --max-results <number>', 'maximum number of results')
      .argParser(parseInt)
      .default(10)
  )
  .addOption(
    new Option('-f, --format <type>', 'output format')
      .choices(['json', 'table', 'csv'])
      .default('json')
  )
  .addOption(
    new Option('--exclude-replies', 'exclude replies')
  )
  .addOption(
    new Option('--exclude-retweets', 'exclude retweets')
  )
  .addOption(
    new Option('--token <token>', 'pagination token for next page')
  )
  .addOption(
    new Option('--real', 'use real API calls (default is mock mode to preserve quota)')
  )
  .requiredOption(
    '--bearer-token <token>',
    'X API bearer token (or set X_API_BEARER_TOKEN env var)'
  )
  .action(async (options: {
    user?: string;
    userId?: string;
    maxResults?: number;
    format?: string;
    excludeReplies?: boolean;
    excludeRetweets?: boolean;
    token?: string;
    bearerToken?: string;
    real?: boolean;
  }) => {
    try {
      // Get bearer token from option or environment variable
      let bearerToken = options.bearerToken || process.env.X_API_BEARER_TOKEN;
      
      if (!bearerToken) {
        console.error('Error: Bearer token is required. Use --bearer-token or set X_API_BEARER_TOKEN environment variable.');
        process.exit(1);
      }

      // Decode URL-encoded bearer token if needed
      try {
        bearerToken = decodeURIComponent(bearerToken);
      } catch {
        // If decoding fails, use the original token
      }

      if (!options.user && !options.userId) {
        console.error('Error: Either --user or --userId must be provided.');
        process.exit(1);
      }

      // Mock mode is DEFAULT to preserve API quota
      // Use --real flag or X_API_USE_REAL=true to make real API calls
      const useReal = options.real || process.env.X_API_USE_REAL === 'true';
      const useMock = !useReal;
      
      if (useMock) {
        console.error('[MOCK MODE] Using mock data - no API calls will be made');
        console.error('[MOCK MODE] Use --real flag to make real API calls');
      }

      const client = new XApiClient({ 
        bearerToken,
        useMock,
      });

      // Build request parameters
      const exclude: string[] = [];
      if (options.excludeReplies) exclude.push('replies');
      if (options.excludeRetweets) exclude.push('retweets');

      const params: Record<string, unknown> = {
        max_results: options.maxResults,
        'tweet.fields': ['created_at', 'public_metrics', 'text', 'author_id'],
        'user.fields': ['username', 'name', 'verified'],
        expansions: ['author_id'],
      };

      if (exclude.length > 0) {
        params.exclude = exclude;
      }

      if (options.token) {
        params.pagination_token = options.token;
      }

      // Fetch posts
      let response;
      if (options.userId) {
        response = await client.getUserPostsByUserId(options.userId, params);
      } else if (options.user) {
        response = await client.getUserPostsByUsername(options.user, params);
      } else {
        throw new Error('Either user or userId must be provided');
      }

      // Handle errors
      if (response.errors && response.errors.length > 0) {
        console.error('X API Errors:');
        response.errors.forEach((error) => {
          console.error(`  - ${error.title}: ${error.detail}`);
        });
        process.exit(1);
      }

      // Output results
      if (options.format === 'json') {
        console.log(JSON.stringify(response, null, 2));
      } else if (options.format === 'table') {
        if (response.data && Array.isArray(response.data)) {
          console.table(response.data);
        } else {
          console.log('No posts found.');
        }
      } else if (options.format === 'csv') {
        // Simple CSV output
        if (response.data && Array.isArray(response.data)) {
          const posts = response.data as Array<Record<string, unknown>>;
          if (posts.length > 0) {
            // Header
            const headers = Object.keys(posts[0]);
            console.log(headers.join(','));
            // Rows
            posts.forEach((post) => {
              const values = headers.map((h) => {
                const val = post[h];
                return typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val;
              });
              console.log(values.join(','));
            });
          }
        }
      }

      // Show pagination info
      if (response.meta?.next_token) {
        console.error(`\nNext page token: ${response.meta.next_token}`);
        console.error(`Use --token "${response.meta.next_token}" to fetch the next page`);
      }

      if (response.meta) {
        console.error(`\nResults: ${response.meta.result_count || 0} posts`);
      }
    } catch (error) {
      console.error('Error fetching posts:', error instanceof Error ? error.message : error);
      if (error instanceof Error && error.stack) {
        console.error('Stack trace:', error.stack);
      }
      process.exit(1);
    }
  });

// Add the command to the program and parse arguments
program.addCommand(postsCommand);

// Parse command line arguments
program.parse();

export default postsCommand;

