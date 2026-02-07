# Agentic X Twitter Search

CLI tool for retrieving posts from X (Twitter) API.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up your X API credentials:
```bash
cp .env.example .env
# Edit .env and add your X_API_BEARER_TOKEN
```

Or get your bearer token from the [X Developer Portal](https://developer.x.com/en/portal/dashboard).

## Usage

Get posts for a user by username:
```bash
npm run cli posts -- --user elonmusk --bearer-token YOUR_TOKEN
```

Get posts for a user by user ID:
```bash
npm run cli posts -- --userId 44196397 --bearer-token YOUR_TOKEN
```

### Options

- `-u, --user <username>` - Username (without @)
- `--userId <id>` - User ID
- `-m, --max-results <number>` - Maximum number of results (default: 10)
- `-f, --format <type>` - Output format: json, table, or csv (default: json)
- `--exclude-replies` - Exclude replies from results
- `--exclude-retweets` - Exclude retweets from results
- `--token <token>` - Pagination token for next page
- `--bearer-token <token>` - X API bearer token (or set X_API_BEARER_TOKEN env var)

### Examples

```bash
# Get 20 posts from a user in JSON format
npm run cli posts -- --user elonmusk --max-results 20 --bearer-token YOUR_TOKEN

# Get posts excluding replies and retweets
npm run cli posts -- --user elonmusk --exclude-replies --exclude-retweets --bearer-token YOUR_TOKEN

# Get next page of results
npm run cli posts -- --user elonmusk --token NEXT_PAGE_TOKEN --bearer-token YOUR_TOKEN

# Use environment variable for bearer token
export X_API_BEARER_TOKEN=your_token
npm run cli posts -- --user elonmusk
```

## API Documentation

This tool uses the X API endpoints:
- [Get Posts by User](https://docs.x.com/x-api/users/get-posts)
- [Post Lookup](https://docs.x.com/x-api/posts/lookup/introduction)





# agentic-x-twitter-search
