'use server';

import {
  generateLifeInsuranceKeywords,
} from '@/ai/flows/generate-life-insurance-keywords';
import {
  collectAndExtractLeads,
} from '@/ai/flows/collect-and-extract-leads';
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


export async function generateKeywords(location: string) {
  const result = await generateLifeInsuranceKeywords({ location });
  return result.keywords;
}

export async function harvestLeads(searchQuery: string) {
  const result = await collectAndExtractLeads({ searchQuery, numResults: 5 });
  return result;
}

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
