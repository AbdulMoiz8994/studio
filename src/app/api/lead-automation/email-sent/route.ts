import { NextRequest, NextResponse } from 'next/server';
import { doc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/firebase/config';

export async function POST(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const { sequenceId, emailType, sentAt } = await request.json();

    if (!sequenceId || !emailType) {
      return NextResponse.json(
        { error: 'Missing required fields: sequenceId, emailType' },
        { status: 400 }
      );
    }

    // Update email sequence to mark as sent
    const sequenceRef = doc(db, 'emailSequences', sequenceId);
    await updateDoc(sequenceRef, {
      sent: true,
      sentAt: sentAt || new Date().toISOString(),
      emailType,
    });

    // Update lead status
    const sequencesRef = collection(db, 'emailSequences');
    const sequenceQuery = query(sequencesRef, where('__name__', '==', sequenceId));
    const sequenceSnapshot = await getDocs(sequenceQuery);
    
    if (!sequenceSnapshot.empty) {
      const sequenceData = sequenceSnapshot.docs[0].data();
      const leadRef = doc(db, 'insuranceLeads', sequenceData.leadId);
      
      await updateDoc(leadRef, {
        emailSequenceStatus: emailType === 'introduction' ? 'email1_sent' : 
                           emailType === 'follow_up' ? 'email2_sent' : 'email3_sent',
        lastEmailSent: sentAt || new Date().toISOString(),
        status: 'Contacted',
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Email marked as sent',
      sequenceId,
      emailType,
      sentAt: sentAt || new Date().toISOString(),
    });
  } catch (error) {
    console.error('Email sent confirmation error:', error);
    return NextResponse.json(
      { error: 'Failed to confirm email sent', details: error },
      { status: 500 }
    );
  }
}
