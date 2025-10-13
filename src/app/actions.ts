'use server';

import {
  craftPersonalizedEmails,
} from '@/ai/flows/craft-personalized-emails';
import {
  writeDailySummary,
  WriteDailySummaryInput,
} from '@/ai/flows/write-daily-summary';
import {
  scoreLeadIntent,
} from '@/ai/flows/score-lead-intent';
import {
  generateAdCopy,
  GenerateAdCopyInput
} from '@/ai/flows/generate-ad-copy';


export async function scoreLead(leadContext: string) {
  const result = await scoreLeadIntent({ leadContext });
  return result;
}

export async function craftEmail(leadName: string, leadContext: string, insuranceType: string) {
  const result = await craftPersonalizedEmails({ leadName, leadContext, insuranceType });
  return result;
}

export async function getDailySummary(stats: WriteDailySummaryInput) {
  const result = await writeDailySummary(stats);
  return result;
}

export async function generateAdCopyAction(input: GenerateAdCopyInput) {
  return await generateAdCopy(input);
}
