import { NextRequest, NextResponse } from 'next/server';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '@/firebase/config';

/**
 * N8N Endpoint for Fetching Queued Emails with Scheduled Times
 * 
 * This endpoint fetches email sequences that are ready to be sent based on:
 * - generatedAt timestamp + sendDelay (hours) for each email
 * - Tracks which emails in the sequence have already been sent
 * 
 * Usage in N8N:
 * - Method: GET
 * - URL: https://your-domain.com/api/n8n/email-queue
 * - Query Params (optional):
 *   - limit: Number of emails to fetch (default: 50)
 *   - intent: Filter by intent label ('Hot', 'Warm', 'Cold') - optional
 * 
 * Returns emails that are ready to send based on scheduled times.
 * Each email sequence has 3 emails with different send delays.
 */
export async function GET(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limitCount = parseInt(searchParams.get('limit') || '50');
    const intentLabel = searchParams.get('intent'); // Optional filter

    const now = new Date();
    const nowTime = now.getTime();

    // Build query for email sequences
    const sequencesRef = collection(db, 'emailSequences');
    let readyQuery = query(sequencesRef);

    // Add intent filter if provided
    if (intentLabel) {
      readyQuery = query(readyQuery, where('intentLabel', '==', intentLabel));
    }

    // Order by generatedAt to process oldest first
    readyQuery = query(readyQuery, orderBy('generatedAt'), limit(limitCount * 3)); // Get more to filter

    const snapshot = await getDocs(readyQuery);
    const allSequences = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Array<{
      id: string;
      leadId: string;
      leadEmail: string;
      leadName: string;
      leadCity: string;
      intentLabel: string;
      intentScore: number;
      emails: Array<{ subject: string; body: string; sendDelay: number }>;
      generatedAt: string;
      email1Sent?: boolean;
      email2Sent?: boolean;
      email3Sent?: boolean;
      email1SentAt?: string;
      email2SentAt?: string;
      email3SentAt?: string;
    }>;

    const emailsToSend: Array<{
      sequenceId: string;
      leadId: string;
      leadEmail: string;
      leadName: string;
      leadCity: string;
      intentLabel: string;
      intentScore: number;
      email: { subject: string; body: string; sendDelay: number };
      emailIndex: number; // 0, 1, or 2
      emailType: 'introduction' | 'follow_up' | 'final_offer';
      scheduledTime: string;
    }> = [];

    // Process each sequence to find emails ready to send
    for (const sequence of allSequences) {
      const generatedAt = new Date(sequence.generatedAt).getTime();
      
      // Check each email in the sequence
      for (let i = 0; i < sequence.emails.length; i++) {
        const email = sequence.emails[i];
        const emailIndex = i;
        const emailType = i === 0 ? 'introduction' : i === 1 ? 'follow_up' : 'final_offer';
        
        // Check if this email has already been sent
        const isSent = 
          (emailIndex === 0 && sequence.email1Sent) ||
          (emailIndex === 1 && sequence.email2Sent) ||
          (emailIndex === 2 && sequence.email3Sent);

        if (isSent) {
          continue; // Skip already sent emails
        }

        // Calculate when this email should be sent
        const sendDelayMs = email.sendDelay * 60 * 60 * 1000; // Convert hours to milliseconds
        const scheduledTime = generatedAt + sendDelayMs;
        
        // Check if it's time to send (allow 1 hour buffer - send if scheduled time has passed)
        const timeSinceScheduled = nowTime - scheduledTime;
        const oneHourMs = 60 * 60 * 1000;
        
        // Send if scheduled time has passed (or within 1 hour before)
        if (timeSinceScheduled >= -oneHourMs) {
          // Check if previous emails in sequence have been sent (for email 2 and 3)
          if (emailIndex === 1 && !sequence.email1Sent) {
            continue; // Can't send email 2 if email 1 hasn't been sent
          }
          if (emailIndex === 2 && (!sequence.email1Sent || !sequence.email2Sent)) {
            continue; // Can't send email 3 if email 1 or 2 hasn't been sent
          }

          emailsToSend.push({
            sequenceId: sequence.id,
            leadId: sequence.leadId,
            leadEmail: sequence.leadEmail,
            leadName: sequence.leadName,
            leadCity: sequence.leadCity,
            intentLabel: sequence.intentLabel,
            intentScore: sequence.intentScore,
            email: {
              subject: email.subject,
              body: email.body,
              sendDelay: email.sendDelay,
            },
            emailIndex,
            emailType,
            scheduledTime: new Date(scheduledTime).toISOString(),
          });
        }
      }
    }

    // Sort by scheduled time (oldest first)
    emailsToSend.sort((a, b) => 
      new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime()
    );

    // Limit results
    const limitedEmails = emailsToSend.slice(0, limitCount);

    return NextResponse.json({
      success: true,
      emails: limitedEmails,
      count: limitedEmails.length,
      totalReady: emailsToSend.length,
      fetchedAt: now.toISOString(),
    });
  } catch (error: any) {
    console.error('[N8N Email Queue] Error:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Failed to get email queue', 
        details: error.message || error 
      },
      { status: 500 }
    );
  }
}

