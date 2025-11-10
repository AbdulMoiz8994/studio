import { NextRequest, NextResponse } from 'next/server';
import { generateInsuranceKeywords } from '@/ai/flows/generate-insurance-keywords';

export async function GET(request: NextRequest) {
  try {
    const results = {
      customSearchAPI: null as any,
      geminiAPI: null as any,
      timestamp: new Date().toISOString(),
      configuration: {
        hasGoogleApiKey: !!process.env.GOOGLE_API_KEY,
        hasGeminiApiKey: !!process.env.GEMINI_API_KEY,
        googleApiKeyPreview: process.env.GOOGLE_API_KEY ? 
          `${process.env.GOOGLE_API_KEY.substring(0, 10)}...` : 'Not set',
        geminiApiKeyPreview: process.env.GEMINI_API_KEY ? 
          `${process.env.GEMINI_API_KEY.substring(0, 10)}...` : 'Not set',
      }
    };

    // Test Custom Search API
    const googleApiKey = process.env.GOOGLE_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (googleApiKey && searchEngineId) {
      try {
        const url = new URL('https://www.googleapis.com/customsearch/v1');
        url.searchParams.set('key', googleApiKey);
        url.searchParams.set('cx', searchEngineId);
        url.searchParams.set('q', 'test');
        url.searchParams.set('num', '1');

        const searchResponse = await fetch(url.toString());
        if (searchResponse.ok) {
          results.customSearchAPI = {
            status: 'working',
            message: 'Custom Search API is enabled and working'
          };
        } else {
          const error = await searchResponse.json();
          results.customSearchAPI = {
            status: 'error',
            code: searchResponse.status,
            message: error.error?.message || 'Custom Search API test failed'
          };
        }
      } catch (error: any) {
        results.customSearchAPI = {
          status: 'error',
          message: error.message
        };
      }
    } else {
      results.customSearchAPI = {
        status: 'not_configured',
        message: 'GOOGLE_API_KEY or GOOGLE_SEARCH_ENGINE_ID not set'
      };
    }

    // Test Gemini API
    try {
      const keywordResult = await generateInsuranceKeywords({ refreshCache: false, termCount: 200 });
      results.geminiAPI = {
        status: 'working',
        message: 'Gemini API is enabled and working',
        keywordsGenerated: keywordResult.totalGenerated
      };
    } catch (error: any) {
      results.geminiAPI = {
        status: 'error',
        message: error.message,
        hint: error.message.includes('403') ? 
          'Enable Generative Language API in Google Cloud Console' : 
          'Check Gemini API configuration'
      };
    }

    // Overall status
    const allWorking = results.customSearchAPI.status === 'working' && 
                       results.geminiAPI.status === 'working';

    return NextResponse.json({
      success: allWorking,
      message: allWorking ? 
        'All APIs are working correctly!' : 
        'Some APIs need configuration',
      results
    });

  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}
