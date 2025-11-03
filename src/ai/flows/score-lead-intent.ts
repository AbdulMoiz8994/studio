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
  location: z
    .string()
    .optional()
    .describe('The city or location of the lead.'),
  source: z
    .string()
    .optional()
    .describe('The source where the lead was found (e.g., Google Maps, Facebook).'),
  keyword: z
    .string()
    .optional()
    .describe('The search keyword that led to finding this lead.'),
  intentTag: z
    .string()
    .optional()
    .describe('The initial intent tag assigned during harvesting.'),
});
export type ScoreLeadIntentInput = z.infer<typeof ScoreLeadIntentInputSchema>;

const ScoreLeadIntentOutputSchema = z.object({
  intentScore: z
    .number()
    .min(0)
    .max(100)
    .describe('The numeric intent score of the lead (0-100).'),
  intentLabel: z
    .enum(['Hot', 'Warm', 'Cold'])
    .describe('The categorical intent score of the lead.'),
  reason: z
    .string()
    .describe('The detailed reason for the assigned intent score.'),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe('Confidence level in the scoring (0-1).'),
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
  prompt: `You are an expert lead scorer for life insurance leads in Central Florida.

Analyze the following lead information and assign both a numeric score (0-100) and categorical label (Hot/Warm/Cold). Provide detailed reasoning and confidence level.

Lead Information:
- Context: {{{leadContext}}}
- Location: {{{location}}}
- Source: {{{source}}}
- Keyword: {{{keyword}}}
- Intent Tag: {{{intentTag}}}

Scoring Guidelines:
- Hot (80-100): Actively seeking coverage, urgent need, explicit search intent
- Warm (50-79): Comparing options, moderate interest, considering purchase
- Cold (0-49): Early interest, information gathering, no immediate need

Scoring Factors to Consider:
1. Explicit search intent ("need life insurance", "get quote", "affordable coverage")
2. Urgency signals (deadline, immediate need, recent life events)
3. Financial indicators (income level, existing policies, affordability concerns)
4. Keyword relevance (specific insurance terms vs general interest)
5. Source credibility (business listings vs social media vs news)
6. Location relevance (Central Florida focus)

Provide:
- Numeric score (0-100)
- Categorical label (Hot/Warm/Cold)
- Detailed reasoning
- Confidence level (0-1)`,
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
