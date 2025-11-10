import { NextRequest, NextResponse } from 'next/server';
import { collection, query, where, getDocs, updateDoc, doc, orderBy, limit as limitQuery } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { scoreLeadIntent } from '@/ai/flows/score-lead-intent';
import { GeminiRateLimiter } from '@/lib/rate-limiter';
import type { InsuranceLead } from '@/lib/types';

export const maxDuration = 300; // 5 minutes for scoring
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    // Get unscored leads - Firestore doesn't support querying for "field doesn't exist"
    // So we get a larger batch, filter in memory, and take top 50
    const leadsRef = collection(db, 'insuranceLeads');
    
    // Get recent leads ordered by dateFound (most recent first)
    // We'll fetch more than 50 to account for already-scored leads
    const recentQuery = query(
      leadsRef,
      orderBy('dateFound', 'desc'),
      limitQuery(200) // Get 200 to ensure we have 50 unscored
    );
    
    const snapshot = await getDocs(recentQuery);
    
    // Filter for unscored leads (null, undefined, or field doesn't exist) and take top 50
    const allLeads = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data
      } as InsuranceLead;
    });
    
    const unscoredLeads = allLeads
      .filter(lead => {
        // Check if intentScore is null, undefined, or doesn't exist
        return lead.intentScore === null || 
               lead.intentScore === undefined || 
               !('intentScore' in lead);
      })
      .slice(0, 50); // Take top 50 most recent unscored leads

    if (unscoredLeads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No unscored leads found',
        scoredCount: 0,
        totalUnscored: 0,
      });
    }

    console.log(`[Score Leads API] Found ${unscoredLeads.length} unscored leads to score`);

    let scoredCount = 0;
    const errors: string[] = [];

    // Score leads in batches to respect rate limits
    const batchSize = 5;
    for (let i = 0; i < unscoredLeads.length; i += batchSize) {
      const batch = unscoredLeads.slice(i, i + batchSize);
      
      for (const lead of batch) {
        try {
          // Score the lead
          const scoreResult = await GeminiRateLimiter.executeWithRateLimit(
            () => scoreLeadIntent({
              leadContext: `${lead.name} from ${lead.city} found via ${lead.source} using keyword "${lead.keyword}". Intent tag: ${lead.intentTag}`,
              location: lead.city,
              source: lead.source,
              keyword: lead.keyword,
              intentTag: lead.intentTag,
            })
          );

          // Update the lead with score
          const leadDocRef = doc(db, 'insuranceLeads', lead.id);
          await updateDoc(leadDocRef, {
            intentScore: scoreResult.intentScore,
            intentLabel: scoreResult.intentLabel,
            scoreReason: scoreResult.reason,
            emailSequenceStatus: 'pending', // Mark as ready for email generation
          });

          scoredCount++;
          console.log(`[Score Leads API] Scored lead ${lead.id}: ${scoreResult.intentLabel} (${scoreResult.intentScore})`);
        } catch (error: any) {
          const errorMsg = `Lead ${lead.id}: ${error.message || error}`;
          errors.push(errorMsg);
          console.error(`[Score Leads API] Error scoring lead ${lead.id}:`, error);
        }
      }

      // Small delay between batches
      if (i + batchSize < unscoredLeads.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    console.log(`[Score Leads API] Completed: ${scoredCount}/${unscoredLeads.length} leads scored`);

    return NextResponse.json({
      success: true,
      totalUnscored: unscoredLeads.length,
      scoredCount,
      errors: errors.length > 0 ? errors : undefined,
      message: `Successfully scored ${scoredCount} out of ${unscoredLeads.length} leads`,
    });
  } catch (error: any) {
    console.error('[Score Leads API] Error:', error);
    return NextResponse.json(
      { 
        success: false,
        error: error.message || 'Scoring failed', 
        details: error.toString() 
      },
      { status: 500 }
    );
  }
}
