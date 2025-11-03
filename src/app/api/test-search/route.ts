import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const googleApiKey = process.env.GOOGLE_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    // Check if environment variables are set
    const diagnostics: any = {
      hasApiKey: !!googleApiKey,
      hasSearchEngineId: !!searchEngineId,
      apiKeyLength: googleApiKey?.length || 0,
      searchEngineIdLength: searchEngineId?.length || 0,
      apiKeyPreview: googleApiKey ? `${googleApiKey.substring(0, 10)}...` : 'Not set',
      searchEngineIdPreview: searchEngineId ? `${searchEngineId}` : 'Not set',
      errors: []
    };

    if (!googleApiKey) {
      return NextResponse.json({
        error: 'GOOGLE_API_KEY not found in environment variables',
        diagnostics,
        suggestion: 'Add GOOGLE_API_KEY to your .env.local file'
      }, { status: 500 });
    }

    if (!searchEngineId) {
      return NextResponse.json({
        error: 'GOOGLE_SEARCH_ENGINE_ID not found in environment variables',
        diagnostics,
        suggestion: 'Add GOOGLE_SEARCH_ENGINE_ID to your .env.local file'
      }, { status: 500 });
    }

    // Test a simple search with detailed error handling
    const testKeyword = 'life insurance Orlando';
    const url = new URL('https://www.googleapis.com/customsearch/v1');
    url.searchParams.set('key', googleApiKey);
    url.searchParams.set('cx', searchEngineId);
    url.searchParams.set('q', testKeyword);
    url.searchParams.set('num', '1'); // Just 1 result for testing

    console.log('Testing Custom Search API with:');
    console.log('- API Key:', googleApiKey.substring(0, 10) + '...');
    console.log('- Search Engine ID:', searchEngineId);
    console.log('- URL:', url.toString());

    const response = await fetch(url.toString());
    
    diagnostics.statusCode = response.status;
    diagnostics.statusText = response.statusText;

    if (!response.ok) {
      const errorText = await response.text();
      let errorJson;
      try {
        errorJson = JSON.parse(errorText);
      } catch {
        errorJson = { raw: errorText };
      }

      diagnostics.errorDetails = errorJson;

      // Provide specific guidance based on error code
      let guidance = {};
      if (response.status === 403) {
        const errorReason = errorJson?.error?.errors?.[0]?.reason || '';
        const errorMessage = errorJson?.error?.message || '';

        if (errorReason === 'accessNotConfigured' || errorMessage.includes('not been used')) {
          guidance = {
            issue: 'Custom Search API is not enabled',
            steps: [
              '1. Go to Google Cloud Console',
              '2. Select the project associated with your API key',
              '3. Navigate to APIs & Services > Library',
              '4. Search for "Custom Search API"',
              '5. Click Enable',
              '6. Wait 2-3 minutes for propagation'
            ],
            directLink: errorJson?.error?.details?.[0]?.metadata?.activationUrl || 
                       'https://console.cloud.google.com/apis/library/customsearch.googleapis.com'
          };
        } else if (errorMessage.includes('API key not valid')) {
          guidance = {
            issue: 'API key is invalid',
            steps: [
              '1. Go to Google Cloud Console > Credentials',
              '2. Verify your API key is correct',
              '3. Check if API key is restricted',
              '4. Make sure Custom Search API is in the allowed APIs list'
            ]
          };
        } else if (errorMessage.includes('restriction')) {
          guidance = {
            issue: 'API key has restrictions',
            steps: [
              '1. Go to Google Cloud Console > Credentials',
              '2. Click on your API key',
              '3. Check "API restrictions"',
              '4. Either add "Custom Search API" to allowed APIs, or',
              '5. Set to "Don\'t restrict key" (for testing)'
            ]
          };
        } else if (errorReason === 'rateLimitExceeded') {
          guidance = {
            issue: 'Quota exceeded',
            steps: [
              '1. You\'ve hit the 100 queries/day free limit',
              '2. Wait until tomorrow for reset',
              '3. Or upgrade to paid plan for higher limits'
            ]
          };
        } else {
          guidance = {
            issue: 'Unknown 403 error',
            steps: [
              '1. Check API key restrictions in Google Cloud Console',
              '2. Verify Custom Search API is enabled',
              '3. Check if billing is enabled (required for some APIs)'
            ],
            errorMessage: errorMessage
          };
        }

        return NextResponse.json({
          error: `API test failed: ${response.status} ${response.statusText}`,
          diagnostics,
          guidance,
          errorDetails: errorJson
        }, { status: response.status });
      } else if (response.status === 400) {
        guidance = {
          issue: 'Invalid request parameters',
          steps: [
            '1. Check if GOOGLE_SEARCH_ENGINE_ID is correct',
            '2. Verify the Search Engine ID from cse.google.com',
            '3. Make sure the search engine is configured correctly'
          ]
        };

        return NextResponse.json({
          error: `API test failed: ${response.status} ${response.statusText}`,
          diagnostics,
          guidance,
          errorDetails: errorJson
        }, { status: response.status });
      } else if (response.status === 401) {
        guidance = {
          issue: 'API key authentication failed',
          steps: [
            '1. Verify your API key is correct',
            '2. Check if API key is expired or revoked',
            '3. Regenerate API key if necessary'
          ]
        };

        return NextResponse.json({
          error: `API test failed: ${response.status} ${response.statusText}`,
          diagnostics,
          guidance,
          errorDetails: errorJson
        }, { status: response.status });
      }

      return NextResponse.json({
        error: `API test failed: ${response.status} ${response.statusText}`,
        diagnostics,
        errorDetails: errorJson
      }, { status: response.status });
    }

    const data = await response.json();
    
    return NextResponse.json({
      success: true,
      message: 'API configuration is working perfectly!',
      diagnostics,
      testKeyword,
      resultsFound: data.items?.length || 0,
      searchInfo: data.searchInformation,
      firstResult: data.items?.[0] ? {
        title: data.items[0].title,
        link: data.items[0].link,
        snippet: data.items[0].snippet?.substring(0, 100) + '...'
      } : null
    });

  } catch (error: any) {
    return NextResponse.json({
      error: 'Test failed with exception',
      diagnostics: {
        errorMessage: error.message,
        errorStack: error.stack?.substring(0, 500)
      },
      suggestion: 'Check your network connection and API configuration'
    }, { status: 500 });
  }
}