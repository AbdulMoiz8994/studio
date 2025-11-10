import { NextRequest, NextResponse } from 'next/server';
import { generateInsuranceKeywords } from '@/ai/flows/generate-insurance-keywords';
import { LeadHarvester } from '@/lib/lead-harvesting';
import { GeminiRateLimiter } from '@/lib/rate-limiter';

export async function POST(request: NextRequest) {
  try {
    const { action } = await request.json();

    switch (action) {
      case 'harvest':
        return await handleHarvest();
      case 'score':
        return await handleScore();
      case 'prepare-emails':
        return await handlePrepareEmails();
      default:
        return NextResponse.json(
          { error: 'Invalid action. Use: harvest, score, or prepare-emails' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Automation API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

async function handleHarvest() {
  try {
    // Get API keys from environment
    const googleApiKey = process.env.GOOGLE_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!googleApiKey || !searchEngineId) {
      return NextResponse.json(
        { error: 'Missing Google API credentials' },
        { status: 500 }
      );
    }

    // Generate keywords using AI
    const keywordResult = await GeminiRateLimiter.executeWithRateLimit(
      () => generateInsuranceKeywords({ refreshCache: false, termCount: 300 })
    );

    // Limit to 100 keywords due to free tier constraints
    const keywordsToUse = keywordResult.keywords.slice(0, 100);

    // Harvest leads
    const harvester = new LeadHarvester(googleApiKey, searchEngineId);
    const harvestResult = await harvester.harvestLeads(keywordsToUse);

    return NextResponse.json({
      success: true,
      keywordsGenerated: keywordResult.totalGenerated,
      keywordsUsed: keywordsToUse.length,
      leadsFound: harvestResult.leadsFound,
      leadsAdded: harvestResult.leadsAdded,
      duplicatesSkipped: harvestResult.duplicatesSkipped,
      errors: harvestResult.errors,
    });
  } catch (error) {
    console.error('Harvest error:', error);
    return NextResponse.json(
      { error: 'Harvest failed', details: error },
      { status: 500 }
    );
  }
}

async function handleScore() {
  // This will be implemented in the score endpoint
  return NextResponse.json(
    { error: 'Use /api/lead-automation/score endpoint' },
    { status: 400 }
  );
}

async function handlePrepareEmails() {
  // This will be implemented in the prepare-emails endpoint
  return NextResponse.json(
    { error: 'Use /api/lead-automation/prepare-emails endpoint' },
    { status: 400 }
  );
}
