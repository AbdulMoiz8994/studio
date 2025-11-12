import { NextRequest, NextResponse } from 'next/server';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '@/firebase/config';

/**
 * N8N Endpoint for Marking Emails as Sent
 * 
 * This endpoint marks individual emails in a sequence as sent and updates:
 * - Email sequence document (email1Sent, email2Sent, email3Sent flags)
 * - Lead document (emailSequenceStatus and lastEmailSent)
 * 
 * Usage in N8N:
 * - Method: POST
 * - URL: https://your-domain.com/api/n8n/email-sent
 * - Body: {
 *     "sequenceId": "abc123",
 *     "emailIndex": 0,  // 0 for email1, 1 for email2, 2 for email3
 *     "sentAt": "2024-01-01T10:00:00.000Z"  // Optional, defaults to now
 *   }
 */
export async function POST(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const { sequenceId, emailIndex, sentAt } = await request.json();

    if (sequenceId === undefined || emailIndex === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: sequenceId, emailIndex' },
        { status: 400 }
      );
    }

    if (emailIndex < 0 || emailIndex > 2) {
      return NextResponse.json(
        { error: 'emailIndex must be 0, 1, or 2' },
        { status: 400 }
      );
    }

    const sentAtTime = sentAt || new Date().toISOString();
    const emailType = emailIndex === 0 ? 'introduction' : emailIndex === 1 ? 'follow_up' : 'final_offer';

    // Get the email sequence document
    const sequenceRef = doc(db, 'emailSequences', sequenceId);
    const sequenceDoc = await getDoc(sequenceRef);

    if (!sequenceDoc.exists()) {
      return NextResponse.json(
        { error: 'Email sequence not found' },
        { status: 404 }
      );
    }

    const sequenceData = sequenceDoc.data();
    const leadId = sequenceData.leadId;

    // Update email sequence with sent flags
    const updateData: any = {};
    
    if (emailIndex === 0) {
      updateData.email1Sent = true;
      updateData.email1SentAt = sentAtTime;
    } else if (emailIndex === 1) {
      updateData.email2Sent = true;
      updateData.email2SentAt = sentAtTime;
    } else if (emailIndex === 2) {
      updateData.email3Sent = true;
      updateData.email3SentAt = sentAtTime;
    }

    // Mark entire sequence as sent if all 3 emails are sent
    const email1Sent = emailIndex === 0 ? true : sequenceData.email1Sent || false;
    const email2Sent = emailIndex === 1 ? true : sequenceData.email2Sent || false;
    const email3Sent = emailIndex === 2 ? true : sequenceData.email3Sent || false;
    
    if (email1Sent && email2Sent && email3Sent) {
      updateData.sent = true;
      updateData.completedAt = sentAtTime;
    }

    await updateDoc(sequenceRef, updateData);

    // Update lead status
    if (leadId) {
      try {
        const leadRef = doc(db, 'insuranceLeads', leadId);
        const leadStatus = 
          emailIndex === 0 ? 'email1_sent' : 
          emailIndex === 1 ? 'email2_sent' : 
          'email3_sent';

        await updateDoc(leadRef, {
          emailSequenceStatus: leadStatus,
          lastEmailSent: sentAtTime,
          status: 'Contacted',
        });
      } catch (leadError: any) {
        // Log but don't fail if lead update fails (lead might not exist)
        console.warn(`[N8N Email Sent] Could not update lead ${leadId}:`, leadError.message);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Email ${emailIndex + 1} marked as sent`,
      sequenceId,
      emailIndex,
      emailType,
      sentAt: sentAtTime,
      allEmailsSent: email1Sent && email2Sent && email3Sent,
    });
  } catch (error: any) {
    console.error('[N8N Email Sent] Error:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Failed to mark email as sent', 
        details: error.message || error 
      },
      { status: 500 }
    );
  }
}

