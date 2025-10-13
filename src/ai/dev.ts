import { config } from 'dotenv';
config();

import '@/ai/flows/generate-life-insurance-keywords.ts';
import '@/ai/flows/collect-and-extract-leads.ts';
import '@/ai/flows/craft-personalized-emails.ts';
import '@/ai/flows/write-daily-summary.ts';
import '@/ai/flows/score-lead-intent.ts';