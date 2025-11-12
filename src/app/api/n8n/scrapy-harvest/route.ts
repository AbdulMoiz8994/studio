import { NextRequest, NextResponse } from 'next/server';
import { generateInsuranceKeywords } from '@/ai/flows/generate-insurance-keywords';
import { ScrapyHarvester } from '@/lib/scrapy-harvester';
import { GeminiRateLimiter } from '@/lib/rate-limiter';
import { collection, query, where, getDocs, updateDoc, doc, addDoc } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { scoreLeadIntent } from '@/ai/flows/score-lead-intent';
import { generateEmailSequence } from '@/ai/flows/generate-email-sequence';
import type { InsuranceLead, EmailSequence } from '@/lib/types';

/**
 * N8N Endpoint for Scrapy V3 Lead Harvesting
 * 
 * Auto-generates 200 keywords and harvests leads using free web scraping (DuckDuckGo + Cheerio)
 * Automatically scores leads and generates email sequences
 * Saves leads to Firebase automatically
 * 
 * Usage in N8N:
 * - Method: POST
 * - URL: https://your-domain.com/api/n8n/scrapy-harvest
 * - Headers: Content-Type: application/json
 * - Body (optional): { 
 *     "termCount": 200, 
 *     "maxUrlsPerKeyword": 10, 
 *     "maxKeywords": 10,
 *     "skipScoring": false,
 *     "skipEmails": false
 *   }
 */
export const maxDuration = 300; // 5 minutes
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const termCount = body.termCount || 200;
    const maxUrlsPerKeyword = body.maxUrlsPerKeyword || 10;
    const maxKeywords = body.maxKeywords || 10; // Process 10 keywords at a time
    const skipScoring = body.skipScoring || false;
    const skipEmails = body.skipEmails || false;

    console.log(`[N8N Scrapy Harvest] Starting automated harvest with ${termCount} keywords...`);

    // Step 1: Generate keywords using AI
    console.log(`[N8N Scrapy Harvest] Generating ${termCount} keywords...`);
    const keywordResult = await GeminiRateLimiter.executeWithRateLimit(
      () => generateInsuranceKeywords({ 
        refreshCache: false, 
        termCount,
        mode: 'auto' // Auto mode for multiple cities
      })
    );

    // Process keywords in batches
    const allKeywords = keywordResult.keywords;
    const batches: string[][] = [];
    for (let i = 0; i < allKeywords.length; i += maxKeywords) {
      batches.push(allKeywords.slice(i, i + maxKeywords));
    }

    console.log(`[N8N Scrapy Harvest] Processing ${allKeywords.length} keywords in ${batches.length} batches...`);

    // Step 2: Harvest leads in batches
    const harvester = new ScrapyHarvester();
    let totalLeadsFound = 0;
    let totalLeadsAdded = 0;
    let totalDuplicatesSkipped = 0;
    let totalUrlsScraped = 0;
    let totalUrlsFailed = 0;
    let totalExecutionTime = 0;
    const allErrors: string[] = [];
    const allExtractedLeads: InsuranceLead[] = [];

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      console.log(`[N8N Scrapy Harvest] Processing batch ${i + 1}/${batches.length} (${batch.length} keywords)...`);

      try {
        const harvestResult = await harvester.harvestV3(
          batch,
          maxUrlsPerKeyword,
          batch.length
        );

        totalLeadsFound += harvestResult.leadsFound || 0;
        totalLeadsAdded += harvestResult.leadsAdded || 0;
        totalDuplicatesSkipped += harvestResult.duplicatesSkipped || 0;
        totalUrlsScraped += harvestResult.totalUrlsScraped || 0;
        totalUrlsFailed += harvestResult.urlsFailed || 0;
        totalExecutionTime += harvestResult.executionTime || 0;
        allErrors.push(...(harvestResult.errors || []));
        if (harvestResult.extractedLeads) {
          allExtractedLeads.push(...harvestResult.extractedLeads);
        }
      } catch (error: any) {
        allErrors.push(`Batch ${i + 1} error: ${error.message || 'Unknown error'}`);
      }

      // Small delay between batches
      if (i < batches.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    const response: any = {
      success: totalLeadsAdded > 0 || totalLeadsFound > 0,
      timestamp: new Date().toISOString(),
      keywords: {
        generated: keywordResult.totalGenerated,
        used: allKeywords.length,
        batches: batches.length,
        sample: allKeywords.slice(0, 5), // First 5 for reference
      },
      harvest: {
        leadsFound: totalLeadsFound,
        leadsAdded: totalLeadsAdded,
        duplicatesSkipped: totalDuplicatesSkipped,
        totalUrlsScraped,
        urlsFailed: totalUrlsFailed,
      },
      execution: {
        timeMs: totalExecutionTime,
        timeFormatted: formatTime(totalExecutionTime),
      },
      scoringResults: null,
      emailResults: null,
      errors: allErrors,
      message: `Harvested ${totalLeadsAdded} new leads from ${totalLeadsFound} total leads found. ${totalDuplicatesSkipped} duplicates skipped.`,
    };

    // Step 3: Score leads (if enabled and leads were found)
    if (!skipScoring && totalLeadsAdded > 0 && db) {
      console.log(`[N8N Scrapy Harvest] Starting lead scoring...`);
      try {
        const leadsRef = collection(db, 'insuranceLeads');
        const unscoredQuery = query(
          leadsRef,
          where('intentScore', '==', null)
        );
        
        const snapshot = await getDocs(unscoredQuery);
        const unscoredLeads = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as InsuranceLead))
          .filter(lead => 
            allExtractedLeads.some(e => e.email === lead.email)
          );

        if (unscoredLeads.length > 0) {
          let scoredCount = 0;
          const scoringErrors: string[] = [];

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
                  emailSequenceStatus: 'pending',
                });

                scoredCount++;
              } catch (error: any) {
                scoringErrors.push(`Lead ${lead.id}: ${error.message || error}`);
              }
            }

            if (i + batchSize < unscoredLeads.length) {
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }

          response.scoringResults = {
            totalUnscored: unscoredLeads.length,
            scoredCount,
            errors: scoringErrors,
          };
          console.log(`[N8N Scrapy Harvest] Scored ${scoredCount} leads`);
        }
      } catch (error: any) {
        console.error('[N8N Scrapy Harvest] Scoring error:', error);
        response.scoringResults = {
          error: error.message || 'Scoring failed',
        };
      }
    }

    // Step 4: Generate emails (if enabled and leads were scored)
    if (!skipEmails && response.scoringResults?.scoredCount > 0 && db) {
      console.log(`[N8N Scrapy Harvest] Starting email generation...`);
      try {
        const leadsRef = collection(db, 'insuranceLeads');
        const scoredQuery = query(
          leadsRef,
          where('intentScore', '!=', null),
          where('emailSequenceStatus', '==', 'pending')
        );
        
        const snapshot = await getDocs(scoredQuery);
        const scoredLeads = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as InsuranceLead))
          .filter(lead => 
            allExtractedLeads.some(e => e.email === lead.email)
          );

        if (scoredLeads.length > 0) {
          let emailsGenerated = 0;
          const emailErrors: string[] = [];

          const batchSize = 3;
          for (let i = 0; i < scoredLeads.length; i += batchSize) {
            const batch = scoredLeads.slice(i, i + batchSize);
            
            for (const lead of batch) {
              try {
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

                const mappedEmails = emailResult.emails.map(email => ({
                  subject: email.subject,
                  body: email.body,
                  sendDelay: email.sendDelay,
                }));

                if (mappedEmails.length !== 3) {
                  throw new Error(`Expected 3 emails, got ${mappedEmails.length}`);
                }

                const emailSequence: EmailSequence = {
                  leadEmail: lead.email,
                  leadName: lead.name,
                  leadCity: lead.city,
                  emails: [mappedEmails[0], mappedEmails[1], mappedEmails[2]],
                  generatedAt: new Date().toISOString(),
                };

                await addDoc(collection(db, 'emailSequences'), {
                  ...emailSequence,
                  leadId: lead.id,
                  intentScore: lead.intentScore,
                  intentLabel: lead.intentLabel,
                  email1Sent: false,
                  email2Sent: false,
                  email3Sent: false,
                  sent: false,
                });

                const leadDocRef = doc(db, 'insuranceLeads', lead.id);
                await updateDoc(leadDocRef, {
                  emailSequenceStatus: 'pending',
                });

                emailsGenerated++;
              } catch (error: any) {
                emailErrors.push(`Lead ${lead.id}: ${error.message || error}`);
              }
            }

            if (i + batchSize < scoredLeads.length) {
              await new Promise(resolve => setTimeout(resolve, 2000));
            }
          }

          response.emailResults = {
            totalScored: scoredLeads.length,
            emailsGenerated,
            errors: emailErrors,
          };
          console.log(`[N8N Scrapy Harvest] Generated ${emailsGenerated} email sequences`);
        }
      } catch (error: any) {
        console.error('[N8N Scrapy Harvest] Email generation error:', error);
        response.emailResults = {
          error: error.message || 'Email generation failed',
        };
      }
    }

    console.log(`[N8N Scrapy Harvest] Complete: ${totalLeadsAdded} leads added, ${response.scoringResults?.scoredCount || 0} scored, ${response.emailResults?.emailsGenerated || 0} emails generated`);

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('[N8N Scrapy Harvest] Error:', error);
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

