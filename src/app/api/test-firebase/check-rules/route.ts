import { NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDoc } from 'firebase/firestore';

/**
 * Test endpoint to check if rules are actually working
 * Tries multiple approaches to write a test document
 */
export async function GET() {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const testId = `rules_test_${Date.now()}`;
    const testData = {
      id: testId,
      name: 'Rules Test',
      email: 'test@example.com',
      city: 'Orlando',
      source: 'Test',
      sourceUrl: 'https://example.com',
      keyword: 'test',
      intentTag: 'general',
      dateFound: new Date().toISOString(),
      status: 'New',
    };

    const leadsRef = collection(db, 'insuranceLeads');
    const testDocRef = doc(leadsRef, testId);

    // Try to write
    try {
      await setDoc(testDocRef, testData);
      
      // Try to read it back
      const readDoc = await getDoc(testDocRef);
      
      // Clean up - delete the test document
      try {
        const { deleteDoc } = await import('firebase/firestore');
        await deleteDoc(testDocRef);
      } catch (deleteError) {
        // Ignore delete errors
      }

      return NextResponse.json({
        success: true,
        message: 'Rules are working! Write and read successful.',
        testId,
        dataWritten: testData,
        dataRead: readDoc.exists() ? readDoc.data() : null,
        timestamp: new Date().toISOString(),
      });
    } catch (writeError: any) {
      return NextResponse.json({
        success: false,
        message: 'Rules are blocking writes',
        error: writeError.message,
        code: writeError.code,
        testId,
        dataAttempted: testData,
        suggestion: 'Check Firebase Console → Firestore → Rules tab. Verify rules are published and match firestore.rules file.',
        timestamp: new Date().toISOString(),
      }, { status: 403 });
    }
  } catch (error: any) {
    return NextResponse.json(
      {
        error: error.message || 'Rules check failed',
        code: error.code,
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}

