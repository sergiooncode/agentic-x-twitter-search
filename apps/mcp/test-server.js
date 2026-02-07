#!/usr/bin/env node
/**
 * Simple test to verify MCP server can start
 * Run: node apps/mcp/test-server.js
 */

// Test if we can import and instantiate the service
async function test() {
  try {
    console.log('Testing MCP server initialization...');
    
    // Test 1: Can we import the service?
    const { XTwitterApiService } = await import('../../libs/x-twitter-api/index.js');
    console.log('✓ Service imported');
    
    // Test 2: Can we create an instance?
    const apiService = new XTwitterApiService({
      bearerToken: 'test_token',
      useMock: true,
    });
    console.log('✓ Service instantiated');
    
    // Test 3: Can we call a method?
    const result = await apiService.getUserInfo('elonmusk');
    console.log('✓ Service method called');
    console.log('Result:', JSON.stringify(result, null, 2).substring(0, 200) + '...');
    
    // Test 4: Cleanup
    await apiService.shutdown();
    console.log('✓ Service shutdown');
    
    console.log('\n✅ All tests passed!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

test();

