import { NextRequest, NextResponse } from 'next/server';
import { ScrapyHarvester } from '@/lib/scrapy-harvester';

export const maxDuration = 60; // 1 minute for test scraping
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== 'string') {
      return NextResponse.json(
        { error: 'URL is required' },
        { status: 400 }
      );
    }

    // No API keys needed - completely free!
    const harvester = new ScrapyHarvester();
    const result = await harvester.testScrapeUrl(url);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Scrapy test scrape error:', error);
    return NextResponse.json(
      {
        success: false,
        url: '',
        content: null,
        emails: [],
        name: null,
        phone: null,
        city: null,
        errors: [error.message || 'Test scrape failed'],
      },
      { status: 500 }
    );
  }
}

