import { NextRequest, NextResponse } from 'next/server';
import { LeadHarvester } from '@/lib/lead-harvesting';

export async function POST(request: NextRequest) {
  try {
    const { keyword } = await request.json();

    if (!keyword || typeof keyword !== 'string') {
      return NextResponse.json(
        { error: 'Keyword is required' },
        { status: 400 }
      );
    }

    const googleApiKey = process.env.GOOGLE_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!googleApiKey || !searchEngineId) {
      return NextResponse.json(
        { error: 'Missing Google API credentials' },
        { status: 500 }
      );
    }

    // Create harvester instance
    const harvester = new LeadHarvester(googleApiKey, searchEngineId);

    // Test search with detailed output
    const testResult = await harvester.testSearchAndExtract(keyword);

    return NextResponse.json({
      keyword,
      rawResponse: testResult.rawResponse,
      extractedLeads: testResult.extractedLeads,
      parseAttempts: testResult.parseAttempts,
      errors: testResult.errors,
      quotaUsed: testResult.quotaUsed,
      quotaRemaining: testResult.quotaRemaining,
    });

  } catch (error: any) {
    console.error('Test extraction error:', error);
    return NextResponse.json(
      { error: error.message || 'Test failed' },
      { status: 500 }
    );
  }
}
