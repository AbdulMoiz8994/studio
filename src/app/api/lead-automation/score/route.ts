import { NextRequest, NextResponse } from 'next/server';
import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { scoreLeadIntent } from '@/ai/flows/score-lead-intent';
import { GeminiRateLimiter } from '@/lib/rate-limiter';
import type { InsuranceLead } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    // Get unscored leads
    const leadsRef = collection(db, 'insuranceLeads');
    const unscoredQuery = query(
      leadsRef,
      where('intentScore', '==', null),
      where('intentScore', '==', undefined)
    );
    
    const snapshot = await getDocs(unscoredQuery);
    const unscoredLeads = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as InsuranceLead[];

    if (unscoredLeads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No unscored leads found',
        scoredCount: 0,
      });
    }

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
          });

          scoredCount++;
        } catch (error) {
          errors.push(`Lead ${lead.id}: ${error}`);
        }
      }

      // Small delay between batches
      if (i + batchSize < unscoredLeads.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return NextResponse.json({
      success: true,
      totalUnscored: unscoredLeads.length,
      scoredCount,
      errors,
    });
  } catch (error) {
    console.error('Score leads error:', error);
    return NextResponse.json(
      { error: 'Scoring failed', details: error },
      { status: 500 }
    );
  }
}
