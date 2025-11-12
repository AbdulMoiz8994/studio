import { NextRequest, NextResponse } from 'next/server';
import { ScrapyHarvester } from '@/lib/scrapy-harvester';
import { collection, query, where, getDocs, updateDoc, doc, addDoc } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { scoreLeadIntent } from '@/ai/flows/score-lead-intent';
import { generateEmailSequence } from '@/ai/flows/generate-email-sequence';
import { GeminiRateLimiter } from '@/lib/rate-limiter';
import type { InsuranceLead, EmailSequence } from '@/lib/types';

// Increase timeout for this route (harvesting can take a long time)
export const maxDuration = 300; // 5 minutes for full harvests
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { keywords, maxResultsPerKeyword = 10, maxKeywords = 10, skipScoring = false, skipEmails = false } = await request.json();

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return NextResponse.json(
        { error: 'Keywords array is required' },
        { status: 400 }
      );
    }

    // Step 1: Harvest leads
    console.log('[Scrapy V3 API] Starting harvest...');
    const harvester = new ScrapyHarvester();
    const harvestResult = await harvester.harvestV3(
      keywords,
      maxResultsPerKeyword,
      maxKeywords
    );

    const response: any = {
      ...harvestResult,
      scoringResults: null,
      emailResults: null,
    };

    // Step 2: Score leads (if enabled and leads were found)
    // Score leads even if they weren't saved (work with extractedLeads)
    if (!skipScoring && harvestResult.leadsFound > 0 && harvestResult.extractedLeads && harvestResult.extractedLeads.length > 0 && db) {
      console.log('[Scrapy V3 API] Starting lead scoring...');
      try {
        // Get leads to score: either from DB (if saved) or from extractedLeads (if not saved)
        const leadsToScore: InsuranceLead[] = [];
        
        if (harvestResult.leadsAdded > 0) {
          // Try to get saved leads from DB
          const leadsRef = collection(db, 'insuranceLeads');
          const unscoredQuery = query(
            leadsRef,
            where('intentScore', '==', null)
          );
          
          const snapshot = await getDocs(unscoredQuery);
          const savedUnscoredLeads = snapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as InsuranceLead))
            .filter(lead => 
              harvestResult.extractedLeads?.some(e => e.email === lead.email)
            );
          
          leadsToScore.push(...savedUnscoredLeads);
        }
        
        // Also score extracted leads that weren't saved (due to permission errors)
        const extractedEmails = new Set(leadsToScore.map(l => l.email.toLowerCase()));
        const unsavedLeads = harvestResult.extractedLeads.filter(
          e => !extractedEmails.has(e.email.toLowerCase())
        );
        leadsToScore.push(...unsavedLeads);

        if (leadsToScore.length > 0) {
          let scoredCount = 0;
          let savedWithScoreCount = 0;
          const scoringErrors: string[] = [];

          // Score leads in batches
          const batchSize = 5;
          for (let i = 0; i < leadsToScore.length; i += batchSize) {
            const batch = leadsToScore.slice(i, i + batchSize);
            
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

                // Update lead with score
                lead.intentScore = scoreResult.intentScore;
                lead.intentLabel = scoreResult.intentLabel;
                lead.scoreReason = scoreResult.reason;
                lead.emailSequenceStatus = 'pending';

                // Try to save/update in DB
                try {
                  const leadDocRef = doc(db, 'insuranceLeads', lead.id);
                  // Check if document exists by trying to update, if it fails, try to create
                  try {
                    await updateDoc(leadDocRef, {
                      intentScore: scoreResult.intentScore,
                      intentLabel: scoreResult.intentLabel,
                      scoreReason: scoreResult.reason,
                      emailSequenceStatus: 'pending',
                    });
                    savedWithScoreCount++;
                  } catch (updateError: any) {
                    // Document doesn't exist, try to create it
                    const { setDoc } = await import('firebase/firestore');
                    await setDoc(leadDocRef, {
                      ...lead,
                      intentScore: scoreResult.intentScore,
                      intentLabel: scoreResult.intentLabel,
                      scoreReason: scoreResult.reason,
                      emailSequenceStatus: 'pending',
                    });
                    savedWithScoreCount++;
                  }
                } catch (saveError: any) {
                  // Lead scored but couldn't be saved - that's okay, we'll still use it for emails
                  console.warn(`[Scrapy V3 API] Scored lead ${lead.id} but couldn't save: ${saveError.message}`);
                }

                scoredCount++;
              } catch (error: any) {
                scoringErrors.push(`Lead ${lead.email}: ${error.message || error}`);
              }
            }

            // Delay between batches
            if (i + batchSize < leadsToScore.length) {
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }

          response.scoringResults = {
            totalUnscored: leadsToScore.length,
            scoredCount,
            savedWithScoreCount,
            errors: scoringErrors,
          };
          console.log(`[Scrapy V3 API] Scored ${scoredCount} leads (${savedWithScoreCount} saved)`);
        }
      } catch (error: any) {
        console.error('[Scrapy V3 API] Scoring error:', error);
        response.scoringResults = {
          error: error.message || 'Scoring failed',
        };
      }
    }

    // Step 3: Generate emails (if enabled and leads were scored)
    // Generate emails for scored leads, even if they weren't saved
    if (!skipEmails && response.scoringResults && response.scoringResults.scoredCount > 0 && db) {
      console.log('[Scrapy V3 API] Starting email generation...');
      try {
        // Get scored leads from DB (if saved) or use scored extracted leads
        const leadsForEmails: InsuranceLead[] = [];
        
        // Try to get saved scored leads from DB
        try {
          const leadsRef = collection(db, 'insuranceLeads');
          const scoredQuery = query(
            leadsRef,
            where('intentScore', '!=', null),
            where('emailSequenceStatus', '==', 'pending')
          );
          
          const snapshot = await getDocs(scoredQuery);
          const savedScoredLeads = snapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() } as InsuranceLead))
            .filter(lead => 
              harvestResult.extractedLeads?.some(e => e.email === lead.email)
            );
          
          leadsForEmails.push(...savedScoredLeads);
        } catch (queryError: any) {
          console.warn('[Scrapy V3 API] Could not query saved leads:', queryError.message);
        }
        
        // Also use scored extracted leads that might not be in DB
        const savedEmails = new Set(leadsForEmails.map(l => l.email.toLowerCase()));
        const scoredExtractedLeads = (harvestResult.extractedLeads || [])
          .filter(lead => 
            lead.intentScore != null && 
            !savedEmails.has(lead.email.toLowerCase()) &&
            lead.emailSequenceStatus === 'pending'
          );
        leadsForEmails.push(...scoredExtractedLeads);

        if (leadsForEmails.length > 0) {
          let emailsGenerated = 0;
          const emailErrors: string[] = [];

          // Generate emails in batches
          const batchSize = 3;
          for (let i = 0; i < leadsForEmails.length; i += batchSize) {
            const batch = leadsForEmails.slice(i, i + batchSize);
            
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

                // Try to save email sequence
                try {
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
                } catch (saveError: any) {
                  console.warn(`[Scrapy V3 API] Generated email for ${lead.email} but couldn't save sequence: ${saveError.message}`);
                }

                // Try to update lead status
                try {
                  const leadDocRef = doc(db, 'insuranceLeads', lead.id);
                  await updateDoc(leadDocRef, {
                    emailSequenceStatus: 'pending',
                  });
                } catch (updateError: any) {
                  // Lead might not exist in DB, that's okay
                  console.warn(`[Scrapy V3 API] Could not update lead ${lead.id} status: ${updateError.message}`);
                }

                emailsGenerated++;
              } catch (error: any) {
                emailErrors.push(`Lead ${lead.email}: ${error.message || error}`);
              }
            }

            // Delay between batches
            if (i + batchSize < leadsForEmails.length) {
              await new Promise(resolve => setTimeout(resolve, 2000));
            }
          }

          response.emailResults = {
            totalScored: leadsForEmails.length,
            emailsGenerated,
            errors: emailErrors,
          };
          console.log(`[Scrapy V3 API] Generated ${emailsGenerated} email sequences`);
        }
      } catch (error: any) {
        console.error('[Scrapy V3 API] Email generation error:', error);
        response.emailResults = {
          error: error.message || 'Email generation failed',
        };
      }
    }

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('Scrapy harvest V3 error:', error);
    return NextResponse.json(
      {
        success: false,
        leadsFound: 0,
        leadsAdded: 0,
        duplicatesSkipped: 0,
        errors: [error.message || 'Harvest failed'],
        totalUrlsScraped: 0,
        urlsFailed: 0,
        executionTime: 0,
        scoringResults: null,
        emailResults: null,
      },
      { status: 500 }
    );
  }
}

