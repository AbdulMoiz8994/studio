import { NextRequest, NextResponse } from 'next/server';
import { generateEmailSequence } from '@/ai/flows/generate-email-sequence';

export async function POST(request: NextRequest) {
  try {
    const { leadName, leadEmail, leadCity, leadContext, intentScore, intentLabel } = await request.json();

    if (!leadName || !leadEmail || !leadCity || !leadContext) {
      return NextResponse.json(
        { error: 'leadName, leadEmail, leadCity, and leadContext are required' },
        { status: 400 }
      );
    }

    if (intentScore === undefined || !intentLabel) {
      return NextResponse.json(
        { error: 'intentScore and intentLabel are required' },
        { status: 400 }
      );
    }

    const emailResult = await generateEmailSequence({
      leadName,
      leadEmail,
      leadCity,
      leadContext,
      intentScore,
      intentLabel,
    });

    return NextResponse.json(emailResult);

  } catch (error: any) {
    console.error('Test generate emails error:', error);
    return NextResponse.json(
      { error: error.message || 'Email generation failed' },
      { status: 500 }
    );
  }
}
