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
  engagementRate: z
    .number()
    .describe('The email engagement rate (opens and replies) today.'),
});
export type WriteDailySummaryInput = z.infer<typeof WriteDailySummaryInputSchema>;

const WriteDailySummaryOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the daily metrics.'),
});
export type WriteDailySummaryOutput = z.infer<typeof WriteDailySummaryOutputSchema>;

export async function writeDailySummary(input: WriteDailySummaryInput): Promise<WriteDailySummaryOutput> {
  return writeDailySummaryFlow(input);
}

const prompt = ai.definePrompt({
  name: 'writeDailySummaryPrompt',
  input: {schema: WriteDailySummaryInputSchema},
  output: {schema: WriteDailySummaryOutputSchema},
  prompt: `You are an AI assistant tasked with summarizing daily marketing metrics.

  Here are today's key metrics:
  - Leads Collected: {{leadsCollected}}
  - Emails Sent: {{emailsSent}}
  - Hot Leads: {{hotLeads}}
  - Warm Leads: {{warmLeads}}
  - Cold Leads: {{coldLeads}}
  - Engagement Rate: {{engagementRate}}%

  Write a concise summary (around 50-75 words) highlighting the most important takeaways from these metrics. Focus on trends and areas for improvement. Write in the first person perspective, as if you are informing the user of the daily report. Use a professional and informative tone.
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
