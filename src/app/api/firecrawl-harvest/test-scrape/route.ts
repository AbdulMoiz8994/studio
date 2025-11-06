import { NextRequest, NextResponse } from 'next/server';
import { FirecrawlHarvester } from '@/lib/firecrawl-harvester';

// Increase timeout for this route (Next.js default is 60s, but Firecrawl can take longer)
export const maxDuration = 180; // 3 minutes (Vercel Pro plan limit)
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json(
        { error: 'URL is required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.FIRECRAWL_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'FIRECRAWL_API_KEY not configured. Please add it to your environment variables.' },
        { status: 500 }
      );
    }

    const harvester = new FirecrawlHarvester(apiKey);
    const result = await harvester.testScrapeUrl(url);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Firecrawl test scrape error:', error);
    const body = await request.json().catch(() => ({ url: '' }));
    return NextResponse.json(
      { 
        error: error.message || 'Failed to scrape URL',
        success: false,
        url: body.url || '',
        content: null,
        emails: [],
        name: null,
        phone: null,
        city: null,
        errors: [error.message || 'Unknown error']
      },
      { status: 500 }
    );
  }
}

