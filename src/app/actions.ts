'use server';

import {
  craftPersonalizedEmails,
} from '@/ai/flows/craft-personalized-emails';
import {
  writeDailySummary,
} from '@/ai/flows/write-daily-summary';
import {
  scoreLeadIntent,
} from '@/ai/flows/score-lead-intent';
import type { DailyStats } from '@/lib/types';


export async function scoreLead(leadContext: string) {
  const result = await scoreLeadIntent({ leadContext });
  return result;
}

export async function craftEmail(leadName: string, leadContext: string, insuranceType: string) {
  const result = await craftPersonalizedEmails({ leadName, leadContext, insuranceType });
  return result;
}

export async function getDailySummary(stats: DailyStats) {
  const result = await writeDailySummary({
    leadsCollected: stats.leadsCollected,
    emailsSent: stats.emailsSent,
    hotLeads: stats.hotLeads,
    warmLeads: stats.warmLeads,
    coldLeads: stats.coldLeads,
    engagementRate: stats.engagementRate,
  });
  return result;
}
