'use server';

/**
 * @fileOverview Generates a daily summary of key metrics using GenAI.
 *
 * - writeDailySummary - A function to generate the daily summary.
 * - WriteDailySummaryInput - The input type for the writeDailySummary function.
 * - WriteDailySummaryOutput - The return type for the writeDailySummary function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const WriteDailySummaryInputSchema = z.object({
  leadsCollected: z.number().describe('The number of leads collected today.'),
  emailsSent: z.number().describe('The number of emails sent today.'),
  hotLeads: z.number().describe('The number of leads scored as hot today.'),
  warmLeads: z.number().describe('The number of leads scored as warm today.'),
  coldLeads: z.number().describe('The number of leads scored as cold today.'),
  smsLeads: z.number().describe('Number of leads from SMS.'),
  smsOpenRate: z.number().describe('Open rate for SMS messages.'),
  smsResponseRate: z.number().describe('Response rate for SMS messages.'),
  emailLeads: z.number().describe('Number of leads from email.'),
  emailOpenRate: z.number().describe('Open rate for emails.'),
  emailResponseRate: z.number().describe('Response rate for emails.'),
  websiteLeads: z.number().describe('Number of leads from the website.'),
  aiAgentCallLeads: z.number().describe('Number of leads from AI agent calls.'),
  liveAgentCallLeads: z.number().describe('Number of leads from live agent calls.'),
  policiesInUnderwriting: z.number().describe('Number of policies currently in underwriting.'),
  policiesSubmitted: z.number().describe('Number of policies submitted today.'),
});
export type WriteDailySummaryInput = z.infer<typeof WriteDailySummaryInputSchema>;

const WriteDailySummaryOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the daily metrics for a life insurance business.'),
});
export type WriteDailySummaryOutput = z.infer<typeof WriteDailySummaryOutputSchema>;

export async function writeDailySummary(input: WriteDailySummaryInput): Promise<WriteDailySummaryOutput> {
  return writeDailySummaryFlow(input);
}

const prompt = ai.definePrompt({
  name: 'writeDailySummaryPrompt',
  input: {schema: WriteDailySummaryInputSchema},
  output: {schema: WriteDailySummaryOutputSchema},
  prompt: `You are an AI assistant tasked with summarizing daily metrics for a life insurance business.

  Here are today's key metrics:
  - Total Leads Collected: {{leadsCollected}}
  - Hot Leads: {{hotLeads}}
  - Warm Leads: {{warmLeads}}
  - Cold Leads: {{coldLeads}}
  
  Lead Sources:
  - Website: {{websiteLeads}}
  - Email: {{emailLeads}} (Open Rate: {{emailOpenRate}}%, Response Rate: {{emailResponseRate}}%)
  - SMS: {{smsLeads}} (Open Rate: {{smsOpenRate}}%, Response Rate: {{smsResponseRate}}%)
  - AI Agent Calls: {{aiAgentCallLeads}}
  - Live Agent Calls: {{liveAgentCallLeads}}

  Policy Pipeline:
  - Policies Submitted Today: {{policiesSubmitted}}
  - Policies Currently in Underwriting: {{policiesInUnderwriting}}

  Write a concise summary (around 75-100 words) highlighting the most important takeaways from these metrics. Focus on trends, channel performance, and the overall health of the sales funnel. Write in the first person perspective, as if you are informing the user of the daily report. Use a professional and informative tone.
  `,
});

const writeDailySummaryFlow = ai.defineFlow(
  {
    name: 'writeDailySummaryFlow',
    inputSchema: WriteDailySummaryInputSchema,
    outputSchema: WriteDailySummaryOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
