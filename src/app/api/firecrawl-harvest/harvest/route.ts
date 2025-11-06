import { NextRequest, NextResponse } from 'next/server';
import { FirecrawlHarvester } from '@/lib/firecrawl-harvester';

// Increase timeout for this route (harvesting can take a long time)
export const maxDuration = 300; // 5 minutes for full harvests
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { keywords, maxUrlsPerKeyword = 10 } = await request.json();

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return NextResponse.json(
        { error: 'Keywords array is required' },
        { status: 400 }
      );
    }

    const firecrawlApiKey = process.env.FIRECRAWL_API_KEY;
    const googleApiKey = process.env.GOOGLE_API_KEY;
    const googleSearchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!firecrawlApiKey) {
      return NextResponse.json(
        { error: 'FIRECRAWL_API_KEY not configured' },
        { status: 500 }
      );
    }

    if (!googleApiKey || !googleSearchEngineId) {
      return NextResponse.json(
        { error: 'Google API credentials not configured' },
        { status: 500 }
      );
    }

    const harvester = new FirecrawlHarvester(firecrawlApiKey);
    const result = await harvester.harvestWithFirecrawl(
      keywords,
      googleApiKey,
      googleSearchEngineId,
      maxUrlsPerKeyword
    );

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Firecrawl harvest error:', error);
    return NextResponse.json(
      {
        success: false,
        leadsFound: 0,
        leadsAdded: 0,
        duplicatesSkipped: 0,
        errors: [error.message || 'Harvest failed'],
        totalUrlsScraped: 0,
        urlsFailed: 0,
        executionTime: 0,
      },
      { status: 500 }
    );
  }
}

