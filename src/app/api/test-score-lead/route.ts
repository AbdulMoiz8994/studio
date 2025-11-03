import { NextRequest, NextResponse } from 'next/server';
import { scoreLeadIntent } from '@/ai/flows/score-lead-intent';

export async function POST(request: NextRequest) {
  try {
    const { leadContext, location, source, keyword, intentTag } = await request.json();

    if (!leadContext) {
      return NextResponse.json(
        { error: 'leadContext is required' },
        { status: 400 }
      );
    }

    const scoreResult = await scoreLeadIntent({
      leadContext,
      location,
      source,
      keyword,
      intentTag,
    });

    return NextResponse.json(scoreResult);

  } catch (error: any) {
    console.error('Test score lead error:', error);
    return NextResponse.json(
      { error: error.message || 'Scoring failed' },
      { status: 500 }
    );
  }
}
