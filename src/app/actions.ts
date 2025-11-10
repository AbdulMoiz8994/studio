'use server';

import {
  craftPersonalizedEmails,
} from '@/ai/flows/craft-personalized-emails';
import {
  writeDailySummary,
  WriteDailySummaryInput,
} from '@/ai/flows/write-daily-summary';
import {
  scoreLeadIntent,
} from '@/ai/flows/score-lead-intent';
import {
  generateAdCopy,
  GenerateAdCopyInput
} from '@/ai/flows/generate-ad-copy';
import {
  generateInsuranceKeywords,
} from '@/ai/flows/generate-insurance-keywords';
import {
  generateEmailSequence,
} from '@/ai/flows/generate-email-sequence';
import { LeadHarvester } from '@/lib/lead-harvesting';
import { GeminiRateLimiter } from '@/lib/rate-limiter';
import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { InsuranceLead } from '@/lib/types';


export async function scoreLead(leadContext: string) {
  const result = await scoreLeadIntent({ leadContext });
  return result;
}

export async function craftEmail(leadName: string, leadContext: string, insuranceType: string) {
  const result = await craftPersonalizedEmails({ leadName, leadContext, insuranceType });
  return result;
}

export async function getDailySummary(stats: WriteDailySummaryInput) {
  const result = await writeDailySummary(stats);
  return result;
}

export async function generateAdCopyAction(input: GenerateAdCopyInput) {
  return await generateAdCopy(input);
}

// Automation Actions
export async function generateSearchTermsAction(options: {
  mode?: 'location-focused' | 'auto';
  targetCity?: string;
  termCount?: number;
  refreshCache?: boolean;
}) {
  try {
    const result = await GeminiRateLimiter.executeWithRateLimit(() =>
      generateInsuranceKeywords({
        mode: options.mode,
        targetCity: options.targetCity,
        termCount: options.termCount || 200,
        refreshCache: options.refreshCache || false,
      })
    );

    return {
      keywords: result.keywords,
      totalGenerated: result.totalGenerated,
      cities: result.cities,
      categories: result.categories,
    };
  } catch (error: any) {
    console.error('Keyword generation error:', error);
    throw new Error(`Failed to generate keywords: ${error.message || 'Unknown error'}`);
  }
}

export async function triggerLeadHarvest() {
  try {
    const googleApiKey = process.env.GOOGLE_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;

    if (!googleApiKey || !searchEngineId) {
      throw new Error('Missing Google API credentials');
    }

    // Generate keywords
    const keywordResult = await GeminiRateLimiter.executeWithRateLimit(
      () => generateInsuranceKeywords({ refreshCache: false, termCount: 300 })
    );

    // Harvest leads (smart prioritization will use top 20 high-intent keywords)
    const harvester = new LeadHarvester(googleApiKey, searchEngineId);
    const harvestResult = await harvester.harvestLeads(keywordResult.keywords);

    return {
      success: true,
      keywordsGenerated: keywordResult.totalGenerated,
      keywordsUsed: harvestResult.quotaUsed || 0, // Actual searches performed
      leadsFound: harvestResult.leadsFound,
      leadsAdded: harvestResult.leadsAdded,
      duplicatesSkipped: harvestResult.duplicatesSkipped,
      quotaUsed: harvestResult.quotaUsed || 0,
      quotaRemaining: harvestResult.quotaRemaining || 0,
      errors: harvestResult.errors,
      message: `Processed ${harvestResult.quotaUsed || 0} high-priority searches (out of ${keywordResult.totalGenerated} total keywords)`,
    };
  } catch (error) {
    console.error('Lead harvest error:', error);
    throw error;
  }
}

export async function scoreAllLeads() {
  try {
    if (!db) {
      throw new Error('Firestore not initialized');
    }

    // Get unscored leads
    const leadsRef = collection(db, 'insuranceLeads');
    const unscoredQuery = query(
      leadsRef,
      where('intentScore', '==', null)
    );
    
    const snapshot = await getDocs(unscoredQuery);
    const unscoredLeads = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as InsuranceLead[];

    let scoredCount = 0;
    const errors: string[] = [];

    // Score leads in batches
    const batchSize = 5;
    for (let i = 0; i < unscoredLeads.length; i += batchSize) {
      const batch = unscoredLeads.slice(i, i + batchSize);
      
      for (const lead of batch) {
        try {
          const scoreResult = await GeminiRateLimiter.executeWithRateLimit(
            () => scoreLeadIntent({
              leadContext: `${lead.name} from ${lead.city} found via ${lead.source} using keyword "${lead.keyword}". Intent tag: ${lead.intentTag}`,
              location: lead.city,
              source: lead.source,
              keyword: lead.keyword,
              intentTag: lead.intentTag,
            })
          );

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

      // Delay between batches
      if (i + batchSize < unscoredLeads.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return {
      success: true,
      totalUnscored: unscoredLeads.length,
      scoredCount,
      errors,
    };
  } catch (error) {
    console.error('Score leads error:', error);
    throw error;
  }
}

export async function generateEmailsForLead(leadId: string) {
  try {
    if (!db) {
      throw new Error('Firestore not initialized');
    }

    // Get lead data
    const leadDocRef = doc(db, 'insuranceLeads', leadId);
    const leadSnapshot = await getDocs(query(collection(db, 'insuranceLeads'), where('__name__', '==', leadId)));
    
    if (leadSnapshot.empty) {
      throw new Error('Lead not found');
    }

    const lead = { id: leadId, ...leadSnapshot.docs[0].data() } as InsuranceLead;

    // Generate email sequence
    const emailResult = await GeminiRateLimiter.executeWithRateLimit(
      () => generateEmailSequence({
        leadName: lead.name,
        leadEmail: lead.email,
        leadCity: lead.city,
        leadContext: `Found via ${lead.source} using keyword "${lead.keyword}". Intent: ${lead.intentTag}`,
        intentScore: lead.intentScore || 0,
        intentLabel: lead.intentLabel || 'Cold',
      })
    );

    return {
      success: true,
      leadId,
      emails: emailResult.emails,
    };
  } catch (error) {
    console.error('Generate emails error:', error);
    throw error;
  }
}
