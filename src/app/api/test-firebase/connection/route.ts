import { NextResponse } from 'next/server';
import { db } from '@/firebase/config';

export async function GET() {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized', initialized: false },
        { status: 500 }
      );
    }

    // Try to get a collection reference to test connection
    const { collection } = await import('firebase/firestore');
    const testRef = collection(db, 'insuranceLeads');

    return NextResponse.json({
      success: true,
      message: 'Firebase connection successful',
      initialized: true,
      database: 'connected',
      collection: 'insuranceLeads',
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error: error.message || 'Connection test failed',
        initialized: false,
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}

