'use server';

/**
 * @fileOverview Generates location-intent keywords for life insurance using GenAI.
 *
 * - generateLifeInsuranceKeywords - A function that generates the keywords.
 * - GenerateLifeInsuranceKeywordsInput - The input type for the generateLifeInsuranceKeywords function.
 * - GenerateLifeInsuranceKeywordsOutput - The return type for the generateLifeInsuranceKeywords function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateLifeInsuranceKeywordsInputSchema = z.object({
  location: z.string().describe('The target location for life insurance leads.'),
});
export type GenerateLifeInsuranceKeywordsInput = z.infer<typeof GenerateLifeInsuranceKeywordsInputSchema>;

const GenerateLifeInsuranceKeywordsOutputSchema = z.object({
  keywords: z.array(z.string()).describe('An array of location-intent keywords for life insurance.'),
});
export type GenerateLifeInsuranceKeywordsOutput = z.infer<typeof GenerateLifeInsuranceKeywordsOutputSchema>;

export async function generateLifeInsuranceKeywords(input: GenerateLifeInsuranceKeywordsInput): Promise<GenerateLifeInsuranceKeywordsOutput> {
  return generateLifeInsuranceKeywordsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateLifeInsuranceKeywordsPrompt',
  input: {schema: GenerateLifeInsuranceKeywordsInputSchema},
  output: {schema: GenerateLifeInsuranceKeywordsOutputSchema},
  prompt: `You are an expert in generating keywords for life insurance lead generation.

  Generate a list of location-intent keywords for life insurance in the following location:
  {{location}}

  The keywords should be specific and target individuals actively seeking life insurance.
  Return the keywords as a JSON array of strings.
  `,
});

const generateLifeInsuranceKeywordsFlow = ai.defineFlow(
  {
    name: 'generateLifeInsuranceKeywordsFlow',
    inputSchema: GenerateLifeInsuranceKeywordsInputSchema,
    outputSchema: GenerateLifeInsuranceKeywordsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
