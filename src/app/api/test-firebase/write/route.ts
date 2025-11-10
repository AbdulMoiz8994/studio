import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, doc, setDoc } from 'firebase/firestore';
import type { InsuranceLead } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const { lead } = await request.json();

    if (!lead) {
      return NextResponse.json(
        { error: 'Lead data is required' },
        { status: 400 }
      );
    }

    // Validate required fields
    const requiredFields = ['id', 'name', 'email', 'city', 'source', 'sourceUrl', 'keyword', 'intentTag', 'dateFound', 'status'];
    const missingFields = requiredFields.filter(field => !lead[field]);
    
    if (missingFields.length > 0) {
      return NextResponse.json(
        {
          error: `Missing required fields: ${missingFields.join(', ')}`,
          missingFields,
          providedFields: Object.keys(lead),
        },
        { status: 400 }
      );
    }

    // Clean lead data - remove undefined fields
    const cleanLead: any = {
      id: lead.id,
      name: lead.name,
      email: lead.email,
      city: lead.city,
      source: lead.source,
      sourceUrl: lead.sourceUrl,
      keyword: lead.keyword,
      intentTag: lead.intentTag,
      dateFound: lead.dateFound,
      status: lead.status,
    };

    // Only include optional fields if they exist
    if (lead.phone) cleanLead.phone = lead.phone;
    if (lead.intentScore !== undefined) cleanLead.intentScore = lead.intentScore;
    if (lead.intentLabel) cleanLead.intentLabel = lead.intentLabel;
    if (lead.scoreReason) cleanLead.scoreReason = lead.scoreReason;
    if (lead.emailSequenceStatus) cleanLead.emailSequenceStatus = lead.emailSequenceStatus;
    if (lead.lastEmailSent) cleanLead.lastEmailSent = lead.lastEmailSent;

    // Verify document ID matches lead.id
    if (cleanLead.id !== lead.id) {
      return NextResponse.json(
        {
          error: 'Document ID mismatch',
          expected: lead.id,
          actual: cleanLead.id,
        },
        { status: 400 }
      );
    }

    // Try to write to Firestore
    const leadsRef = collection(db, 'insuranceLeads');
    const leadDocRef = doc(leadsRef, cleanLead.id);

    // Log what we're sending for debugging
    console.log('[Test Firebase Write] Attempting to write:', {
      documentId: cleanLead.id,
      data: cleanLead,
      dataKeys: Object.keys(cleanLead),
      hasAllRequiredFields: requiredFields.every(f => cleanLead[f] !== undefined),
    });

    await setDoc(leadDocRef, cleanLead);

    return NextResponse.json({
      success: true,
      message: 'Lead written successfully',
      documentId: cleanLead.id,
      data: cleanLead,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    // Detailed error information
    const errorInfo: any = {
      error: error.message || 'Write operation failed',
      code: error.code,
      details: error.toString(),
    };

    // Check for permission denied
    if (error.message?.includes('PERMISSION_DENIED') || 
        error.message?.includes('permission denied') || 
        error.code === 'permission-denied' ||
        error.code === 7) {
      errorInfo.type = 'PERMISSION_DENIED';
      errorInfo.suggestion = 'Check Firestore security rules. Rules must allow server-side writes for insuranceLeads collection.';
      errorInfo.ruleCheck = 'Verify rules allow: allow create: if isSignedIn() || (request.resource.data.keys().hasAll([...]) && ...)';
    }

    // Check for invalid data
    if (error.message?.includes('Invalid data') || error.message?.includes('undefined')) {
      errorInfo.type = 'INVALID_DATA';
      errorInfo.suggestion = 'Ensure all fields have valid values (no undefined).';
    }

    return NextResponse.json(
      errorInfo,
      { status: 500 }
    );
  }
}

