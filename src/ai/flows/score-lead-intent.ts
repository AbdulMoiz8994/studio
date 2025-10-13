'use server';

/**
 * @fileOverview An AI agent that scores the intent of a lead based on context.
 *
 * - scoreLeadIntent - A function that scores the intent of a lead.
 * - ScoreLeadIntentInput - The input type for the scoreLeadIntent function.
 * - ScoreLeadIntentOutput - The return type for the scoreLeadIntent function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ScoreLeadIntentInputSchema = z.object({
  leadContext: z
    .string()
    .describe(
      'The context of the lead, including information about their online activity, demographics, and any other relevant data.'
    ),
});
export type ScoreLeadIntentInput = z.infer<typeof ScoreLeadIntentInputSchema>;

const ScoreLeadIntentOutputSchema = z.object({
  intentScore: z
    .enum(['Hot', 'Warm', 'Cold'])
    .describe('The intent score of the lead.'),
  reason: z
    .string()
    .describe('The reason for the assigned intent score.'),
});
export type ScoreLeadIntentOutput = z.infer<typeof ScoreLeadIntentOutputSchema>;

export async function scoreLeadIntent(
  input: ScoreLeadIntentInput
): Promise<ScoreLeadIntentOutput> {
  return scoreLeadIntentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'scoreLeadIntentPrompt',
  input: {schema: ScoreLeadIntentInputSchema},
  output: {schema: ScoreLeadIntentOutputSchema},
  prompt: `You are an expert lead scorer for life insurance leads.

  Analyze the following lead context and assign an intent score of Hot, Warm, or Cold. Explain your reasoning for the score.

  Lead Context: {{{leadContext}}}

  Intent Score: {intentScore}
  Reason: {reason}`,
});

const scoreLeadIntentFlow = ai.defineFlow(
  {
    name: 'scoreLeadIntentFlow',
    inputSchema: ScoreLeadIntentInputSchema,
    outputSchema: ScoreLeadIntentOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
