import { NextRequest, NextResponse } from 'next/server';
import { FirecrawlHarvester } from '@/lib/firecrawl-harvester';

// Increase timeout for this route (harvesting can take a long time)
export const maxDuration = 300; // 5 minutes for full harvests
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { keywords, maxResultsPerKeyword = 5, maxKeywords = 3 } = await request.json();

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return NextResponse.json(
        { error: 'Keywords array is required' },
        { status: 400 }
      );
    }

    const firecrawlApiKey = process.env.FIRECRAWL_API_KEY;

    if (!firecrawlApiKey) {
      return NextResponse.json(
        { error: 'FIRECRAWL_API_KEY not configured' },
        { status: 500 }
      );
    }

    const harvester = new FirecrawlHarvester(firecrawlApiKey);
    const result = await harvester.harvestV2(
      keywords,
      maxResultsPerKeyword,
      maxKeywords
    );

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Firecrawl harvest V2 error:', error);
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

