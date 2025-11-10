import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, doc, setDoc } from 'firebase/firestore';

/**
 * Debug endpoint to test Firestore rules with detailed logging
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

    // Create test lead with all required fields
    const testLead = {
      id: lead?.id || `test_${Date.now()}`,
      name: lead?.name || 'Test User',
      email: lead?.email || 'test@example.com',
      city: lead?.city || 'Orlando',
      source: lead?.source || 'Test',
      sourceUrl: lead?.sourceUrl || 'https://example.com',
      keyword: lead?.keyword || 'test keyword',
      intentTag: lead?.intentTag || 'general',
      dateFound: lead?.dateFound || new Date().toISOString(),
      status: lead?.status || 'New',
    };

    // Remove any undefined fields
    const cleanLead: any = {};
    Object.keys(testLead).forEach(key => {
      if (testLead[key as keyof typeof testLead] !== undefined) {
        cleanLead[key] = testLead[key as keyof typeof testLead];
      }
    });

    // Verify against rules requirements
    const requiredFields = ['id', 'name', 'email', 'city', 'source', 'sourceUrl', 'keyword', 'intentTag', 'dateFound', 'status'];
    const validation = {
      hasAllFields: requiredFields.every(field => cleanLead[field] !== undefined),
      missingFields: requiredFields.filter(field => cleanLead[field] === undefined),
      idMatches: cleanLead.id === testLead.id,
      emailIsString: typeof cleanLead.email === 'string',
      emailHasAt: cleanLead.email.includes('@'),
      emailSize: cleanLead.email.length > 0,
      nameIsString: typeof cleanLead.name === 'string',
      cityIsString: typeof cleanLead.city === 'string',
      allKeys: Object.keys(cleanLead),
    };

    const leadsRef = collection(db, 'insuranceLeads');
    const leadDocRef = doc(leadsRef, cleanLead.id);

    try {
      await setDoc(leadDocRef, cleanLead);

      return NextResponse.json({
        success: true,
        message: 'Write successful! Rules validation passed.',
        validation,
        dataSent: cleanLead,
        documentPath: `insuranceLeads/${cleanLead.id}`,
        timestamp: new Date().toISOString(),
      });
    } catch (writeError: any) {
      // Detailed error analysis
      const errorAnalysis = {
        errorMessage: writeError.message,
        errorCode: writeError.code,
        errorType: writeError.code === 7 || writeError.message?.includes('PERMISSION_DENIED') ? 'PERMISSION_DENIED' : 'OTHER',
        validation,
        dataAttempted: cleanLead,
        rulesCheck: {
          rulePath: 'insuranceLeads/{leadId}',
          expectedCondition: 'isSignedIn() || (all fields valid && id matches)',
          serverSideCondition: 'All fields valid && id matches (no auth required)',
        },
        troubleshooting: [
          '1. Verify Firestore rules are deployed in Firebase Console',
          '2. Check that rules allow server-side writes (no auth) when fields are valid',
          '3. Ensure document ID matches lead.id field',
          '4. Verify all required fields are present and correct types',
          '5. Check that email contains @ and has length > 0',
        ],
      };

      return NextResponse.json({
        success: false,
        message: 'Write failed - Permission denied',
        errorAnalysis,
        timestamp: new Date().toISOString(),
      }, { status: 403 });
    }
  } catch (error: any) {
    return NextResponse.json(
      {
        error: error.message || 'Debug test failed',
        code: error.code,
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}

