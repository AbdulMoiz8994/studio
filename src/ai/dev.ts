'use server';
import { config } from 'dotenv';
config();

import '@/ai/flows/craft-personalized-emails.ts';
import '@/ai/flows/write-daily-summary.ts';
import '@/ai/flows/score-lead-intent.ts';
import '@/ai/flows/generate-ad-copy.ts';
