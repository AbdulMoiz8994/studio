import { NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, getDocs, limit } from 'firebase/firestore';

export async function GET() {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const leadsRef = collection(db, 'insuranceLeads');
    const { query, limit: limitQuery } = await import('firebase/firestore');
    const testQuery = query(leadsRef, limitQuery(5));
    const snapshot = await getDocs(testQuery);

    const leads = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({
      success: true,
      message: 'Read operation successful',
      totalDocs: snapshot.size,
      leads: leads,
      collection: 'insuranceLeads',
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error: error.message || 'Read operation failed',
        code: error.code,
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}

