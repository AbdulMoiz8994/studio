import { NextRequest, NextResponse } from 'next/server';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '@/firebase/config';

export async function GET(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const intentLabel = searchParams.get('intent') || 'Hot';
    const limitCount = parseInt(searchParams.get('limit') || '10');

    // Get current time to determine which emails should be sent
    const now = new Date();
    const currentHour = now.getHours();

    // Determine which emails to send based on time and intent
    let shouldSend = false;
    if (intentLabel === 'Hot' && (currentHour >= 9 && currentHour < 10)) {
      shouldSend = true; // 9 AM for Hot leads
    } else if (intentLabel === 'Warm' && (currentHour >= 14 && currentHour < 15)) {
      shouldSend = true; // 2 PM for Warm leads
    } else if (intentLabel === 'Cold' && (currentHour >= 19 && currentHour < 20)) {
      shouldSend = true; // 7 PM for Cold leads
    }

    if (!shouldSend) {
      return NextResponse.json({
        success: true,
        message: `Not time to send ${intentLabel} leads yet`,
        emails: [],
        nextSendTime: getNextSendTime(intentLabel),
      });
    }

    // Get email sequences ready to send
    const sequencesRef = collection(db, 'emailSequences');
    const readyQuery = query(
      sequencesRef,
      where('intentLabel', '==', intentLabel),
      where('sent', '==', false),
      orderBy('generatedAt'),
      limit(limitCount)
    );

    const snapshot = await getDocs(readyQuery);
    const emailSequences = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Array<{
      id: string;
      leadEmail: string;
      leadName: string;
      leadCity: string;
      intentLabel: string;
      emails: Array<{ subject: string; body: string; sendDelay: number }>;
    }>;

    // Format emails for n8n to send
    const emailsToSend = emailSequences.map(seq => ({
      sequenceId: seq.id,
      leadEmail: seq.leadEmail,
      leadName: seq.leadName,
      leadCity: seq.leadCity,
      intentLabel: seq.intentLabel,
      email: seq.emails[0], // Send first email in sequence
      emailType: 'introduction',
    }));

    return NextResponse.json({
      success: true,
      emails: emailsToSend,
      count: emailsToSend.length,
      intentLabel,
      sentAt: now.toISOString(),
    });
  } catch (error) {
    console.error('Email queue error:', error);
    return NextResponse.json(
      { error: 'Failed to get email queue', details: error },
      { status: 500 }
    );
  }
}

function getNextSendTime(intentLabel: string): string {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  let targetHour = 9; // Default to 9 AM
  if (intentLabel === 'Warm') targetHour = 14; // 2 PM
  if (intentLabel === 'Cold') targetHour = 19; // 7 PM

  tomorrow.setHours(targetHour, 0, 0, 0);
  return tomorrow.toISOString();
}
