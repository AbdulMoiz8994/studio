import { NextRequest, NextResponse } from 'next/server';
import { collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { generateEmailSequence } from '@/ai/flows/generate-email-sequence';
import { GeminiRateLimiter } from '@/lib/rate-limiter';
import type { InsuranceLead, EmailSequence } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    // Get scored leads that don't have email sequences yet
    const leadsRef = collection(db, 'insuranceLeads');
    const scoredQuery = query(
      leadsRef,
      where('intentScore', '!=', null),
      where('emailSequenceStatus', '==', 'pending')
    );
    
    const snapshot = await getDocs(scoredQuery);
    const scoredLeads = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as InsuranceLead[];

    if (scoredLeads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No leads ready for email generation',
        emailsGenerated: 0,
      });
    }

    let emailsGenerated = 0;
    const errors: string[] = [];

    // Generate email sequences in batches
    const batchSize = 3;
    for (let i = 0; i < scoredLeads.length; i += batchSize) {
      const batch = scoredLeads.slice(i, i + batchSize);
      
      for (const lead of batch) {
        try {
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

          // Ensure we have exactly 3 emails
          const mappedEmails = emailResult.emails.map(email => ({
            subject: email.subject,
            body: email.body,
            sendDelay: email.sendDelay,
          }));

          if (mappedEmails.length !== 3) {
            throw new Error(`Expected 3 emails, got ${mappedEmails.length}`);
          }

          // Create email sequence document
          const emailSequence: EmailSequence = {
            leadEmail: lead.email,
            leadName: lead.name,
            leadCity: lead.city,
            emails: [mappedEmails[0], mappedEmails[1], mappedEmails[2]],
            generatedAt: new Date().toISOString(),
          };

          // Store in email sequences collection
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

          emailsGenerated++;
        } catch (error) {
          errors.push(`Lead ${lead.id}: ${error}`);
        }
      }

      // Small delay between batches
      if (i + batchSize < scoredLeads.length) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    return NextResponse.json({
      success: true,
      totalLeads: scoredLeads.length,
      emailsGenerated,
      errors,
    });
  } catch (error) {
    console.error('Prepare emails error:', error);
    return NextResponse.json(
      { error: 'Email preparation failed', details: error },
      { status: 500 }
    );
  }
}
