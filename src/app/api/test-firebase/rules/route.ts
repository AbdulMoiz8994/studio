import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, doc, setDoc } from 'firebase/firestore';
import type { InsuranceLead } from '@/lib/types';

/**
 * Test endpoint to validate Firestore rules
 * Attempts to write a lead and provides detailed feedback
 */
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

    // Prepare clean lead data
    const cleanLead: any = {
      id: lead.id,
      name: lead.name || 'Unknown',
      email: lead.email,
      city: lead.city || 'Unknown',
      source: lead.source || 'Unknown',
      sourceUrl: lead.sourceUrl || '',
      keyword: lead.keyword || 'unknown',
      intentTag: lead.intentTag || 'general',
      dateFound: lead.dateFound || new Date().toISOString(),
      status: lead.status || 'New',
    };

    if (lead.phone) cleanLead.phone = lead.phone;

    // Validate against rules requirements
    const rulesRequirements = {
      requiredFields: ['id', 'name', 'email', 'city', 'source', 'sourceUrl', 'keyword', 'intentTag', 'dateFound', 'status'],
      fieldTypes: {
        email: 'string',
        name: 'string',
        city: 'string',
      },
      emailValidation: {
        mustContain: '@',
        minSize: 1,
      },
    };

    const validationResults: any = {
      hasAllRequiredFields: true,
      fieldTypesValid: true,
      emailValid: true,
      idMatches: true,
      issues: [],
    };

    // Check required fields
    const missingFields = rulesRequirements.requiredFields.filter(field => !cleanLead[field]);
    if (missingFields.length > 0) {
      validationResults.hasAllRequiredFields = false;
      validationResults.issues.push(`Missing fields: ${missingFields.join(', ')}`);
    }

    // Check field types
    if (typeof cleanLead.email !== 'string') {
      validationResults.fieldTypesValid = false;
      validationResults.issues.push('email must be a string');
    }
    if (typeof cleanLead.name !== 'string') {
      validationResults.fieldTypesValid = false;
      validationResults.issues.push('name must be a string');
    }
    if (typeof cleanLead.city !== 'string') {
      validationResults.fieldTypesValid = false;
      validationResults.issues.push('city must be a string');
    }

    // Check email format
    if (!cleanLead.email.includes('@') || cleanLead.email.length === 0) {
      validationResults.emailValid = false;
      validationResults.issues.push('email must contain @ and have length > 0');
    }

    // Check ID matches
    if (cleanLead.id !== lead.id) {
      validationResults.idMatches = false;
      validationResults.issues.push(`Document ID (${cleanLead.id}) must match lead.id (${lead.id})`);
    }

    // Try to write
    const leadsRef = collection(db, 'insuranceLeads');
    const leadDocRef = doc(leadsRef, cleanLead.id);

    try {
      await setDoc(leadDocRef, cleanLead);
      
      return NextResponse.json({
        success: true,
        message: 'Rules validation passed - lead written successfully',
        validation: validationResults,
        documentId: cleanLead.id,
        dataSent: cleanLead,
        timestamp: new Date().toISOString(),
      });
    } catch (writeError: any) {
      return NextResponse.json({
        success: false,
        message: 'Rules validation failed - write operation denied',
        validation: validationResults,
        writeError: {
          message: writeError.message,
          code: writeError.code,
          details: writeError.toString(),
        },
        dataAttempted: cleanLead,
        suggestion: 'Check Firestore rules in Firebase Console. Rules should allow server-side writes when all required fields are present.',
        timestamp: new Date().toISOString(),
      }, { status: 403 });
    }
  } catch (error: any) {
    return NextResponse.json(
      {
        error: error.message || 'Rules validation test failed',
        code: error.code,
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}

