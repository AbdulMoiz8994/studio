import { NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import type { InsuranceLead } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (!db) {
      return NextResponse.json(
        { error: 'Firestore not initialized' },
        { status: 500 }
      );
    }

    const leadsRef = collection(db, 'insuranceLeads');
    
    // Get all leads
    const snapshot = await getDocs(leadsRef);
    const allLeads = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InsuranceLead));

    // Calculate statistics
    const totalLeads = allLeads.length;
    const hotLeads = allLeads.filter(lead => lead.intentLabel === 'Hot').length;
    const warmLeads = allLeads.filter(lead => lead.intentLabel === 'Warm').length;
    const coldLeads = allLeads.filter(lead => lead.intentLabel === 'Cold').length;
    const unscoredLeads = allLeads.filter(lead => !lead.intentLabel).length;
    
    // Email statistics
    const emailsQueued = allLeads.filter(lead => 
      lead.emailSequenceStatus === 'pending' || 
      lead.emailSequenceStatus === 'email1_sent' || 
      lead.emailSequenceStatus === 'email2_sent'
    ).length;
    
    // Status breakdown
    const newLeads = allLeads.filter(lead => lead.status === 'New').length;
    const contactedLeads = allLeads.filter(lead => lead.status === 'Contacted').length;
    const engagedLeads = allLeads.filter(lead => lead.status === 'Engaged').length;
    const convertedLeads = allLeads.filter(lead => lead.status === 'Converted').length;

    // Recent leads (last 24 hours)
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    const recentLeads = allLeads.filter(lead => {
      const dateFound = new Date(lead.dateFound);
      return dateFound >= oneDayAgo;
    }).length;

    return NextResponse.json({
      success: true,
      stats: {
        totalLeads,
        hotLeads,
        warmLeads,
        coldLeads,
        unscoredLeads,
        emailsQueued,
        newLeads,
        contactedLeads,
        engagedLeads,
        convertedLeads,
        recentLeads,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[Leads Stats API] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch leads statistics',
      },
      { status: 500 }
    );
  }
}

