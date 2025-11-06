import { NextRequest, NextResponse } from 'next/server';
import { ScrapyHarvester } from '@/lib/scrapy-harvester';

// Increase timeout for this route (harvesting can take a long time)
export const maxDuration = 300; // 5 minutes for full harvests
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { keywords, maxResultsPerKeyword = 10, maxKeywords = 10 } = await request.json();

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return NextResponse.json(
        { error: 'Keywords array is required' },
        { status: 400 }
      );
    }

    // No API keys needed - completely free!
    const harvester = new ScrapyHarvester();
    const result = await harvester.harvestV3(
      keywords,
      maxResultsPerKeyword,
      maxKeywords
    );

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Scrapy harvest V3 error:', error);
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

