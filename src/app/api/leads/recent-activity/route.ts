import { NextResponse } from 'next/server';
import { db } from '@/firebase/config';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import type { InsuranceLead, RecentActivity } from '@/lib/types';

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
    
    // Get most recent leads, ordered by dateFound
    const recentQuery = query(leadsRef, orderBy('dateFound', 'desc'), limit(20));
    const snapshot = await getDocs(recentQuery);
    const leads = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InsuranceLead));

    // Convert leads to recent activities
    const activities: RecentActivity[] = leads.map((lead, index) => {
      // Determine activity type based on lead state
      let activityType: RecentActivity['type'] = 'New Lead';
      let description = `from ${lead.source}`;
      
      if (lead.emailSequenceStatus && lead.emailSequenceStatus !== 'pending') {
        activityType = 'Email Sent';
        description = `AI Cold Outreach - ${lead.emailSequenceStatus}`;
      } else if (lead.intentLabel) {
        activityType = 'Scored Lead';
        description = `as ${lead.intentLabel}`;
      } else if (lead.status !== 'New') {
        activityType = 'Status Update';
        description = `to ${lead.status}`;
      }

      // Format timestamp
      const dateFound = new Date(lead.dateFound);
      const now = new Date();
      const diffMs = now.getTime() - dateFound.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      let timestamp: string;
      if (diffMins < 1) {
        timestamp = 'just now';
      } else if (diffMins < 60) {
        timestamp = `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
      } else if (diffHours < 24) {
        timestamp = `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
      } else if (diffDays < 7) {
        timestamp = `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
      } else {
        timestamp = dateFound.toLocaleDateString();
      }

      return {
        id: lead.id,
        type: activityType,
        description,
        timestamp,
        leadName: lead.name,
      };
    });

    return NextResponse.json({
      success: true,
      activities,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[Recent Activity API] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch recent activity',
      },
      { status: 500 }
    );
  }
}

