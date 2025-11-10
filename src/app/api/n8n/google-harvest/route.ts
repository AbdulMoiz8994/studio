import { NextRequest, NextResponse } from 'next/server';
import { generateInsuranceKeywords } from '@/ai/flows/generate-insurance-keywords';
import { LeadHarvester } from '@/lib/lead-harvesting';
import { GeminiRateLimiter } from '@/lib/rate-limiter';

/**
 * N8N Endpoint for Google Custom Search Lead Harvesting
 * 
 * Auto-generates 200 keywords and harvests leads using Google Custom Search API
 * Saves leads to Firebase automatically
 * 
 * Usage in N8N:
 * - Method: POST
 * - URL: https://your-domain.com/api/n8n/google-harvest
 * - Headers: Content-Type: application/json
 * - Body (optional): { "termCount": 200, "maxKeywords": 100 }
 */
export const maxDuration = 300; // 5 minutes
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const termCount = body.termCount || 200;
    const maxKeywords = body.maxKeywords || 100; // Limit due to API quota

    // Get API keys from environment
    const googleApiKey = process.env.GOOGLE_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!googleApiKey || !searchEngineId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing Google API credentials. Please configure GOOGLE_API_KEY and GOOGLE_SEARCH_ENGINE_ID environment variables.',
        },
        { status: 500 }
      );
    }

    console.log(`[N8N Google Harvest] Starting automated harvest with ${termCount} keywords...`);

    // Step 1: Generate keywords using AI
    console.log(`[N8N Google Harvest] Generating ${termCount} keywords...`);
    const keywordResult = await GeminiRateLimiter.executeWithRateLimit(
      () => generateInsuranceKeywords({ 
        refreshCache: false, 
        termCount,
        mode: 'auto' // Auto mode for multiple cities
      })
    );

    // Limit to maxKeywords due to API quota constraints
    const keywordsToUse = keywordResult.keywords.slice(0, maxKeywords);
    console.log(`[N8N Google Harvest] Using ${keywordsToUse.length} keywords (limited from ${keywordResult.totalGenerated})`);

    // Step 2: Harvest leads
    console.log(`[N8N Google Harvest] Starting harvest with ${keywordsToUse.length} keywords...`);
    const harvester = new LeadHarvester(googleApiKey, searchEngineId);
    const harvestResult = await harvester.harvestLeads(keywordsToUse);

    // Step 3: Return results in N8N-friendly format
    const response = {
      success: harvestResult.leadsAdded > 0 || harvestResult.leadsFound > 0,
      timestamp: new Date().toISOString(),
      keywords: {
        generated: keywordResult.totalGenerated,
        used: keywordsToUse.length,
        sample: keywordsToUse.slice(0, 5), // First 5 for reference
      },
      harvest: {
        leadsFound: harvestResult.leadsFound,
        leadsAdded: harvestResult.leadsAdded,
        duplicatesSkipped: harvestResult.duplicatesSkipped,
        quotaUsed: harvestResult.quotaUsed || 0,
        quotaRemaining: harvestResult.quotaRemaining || 0,
      },
      execution: {
        timeMs: harvestResult.executionTime || 0,
        timeFormatted: formatTime(harvestResult.executionTime || 0),
      },
      errors: harvestResult.errors || [],
      message: `Harvested ${harvestResult.leadsAdded} new leads from ${harvestResult.leadsFound} total leads found. ${harvestResult.duplicatesSkipped} duplicates skipped.`,
    };

    console.log(`[N8N Google Harvest] Complete: ${harvestResult.leadsAdded} leads added`);

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[N8N Google Harvest] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Harvest failed',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

function formatTime(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

