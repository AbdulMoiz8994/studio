import { NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';

export async function GET() {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const leadsRef = collection(db, 'insuranceLeads');
    
    // Test query with where clause
    const testQuery = query(
      leadsRef,
      where('status', '==', 'New'),
      limit(5)
    );

    const snapshot = await getDocs(testQuery);

    const leads = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({
      success: true,
      message: 'Query operation successful',
      query: 'status == "New"',
      results: snapshot.size,
      leads: leads,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error: error.message || 'Query operation failed',
        code: error.code,
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}

