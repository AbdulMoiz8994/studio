'use server';

/**
 * @fileOverview An AI agent that generates location-based insurance keywords for Central Florida.
 *
 * - generateInsuranceKeywords - A function that generates 300+ location-intent keywords.
 * - GenerateInsuranceKeywordsInput - The input type for the generateInsuranceKeywords function.
 * - GenerateInsuranceKeywordsOutput - The return type for the generateInsuranceKeywords function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateInsuranceKeywordsInputSchema = z.object({
  refreshCache: z
    .boolean()
    .optional()
    .describe('Whether to refresh the keyword cache (default: false)'),
});

export type GenerateInsuranceKeywordsInput = z.infer<typeof GenerateInsuranceKeywordsInputSchema>;

const GenerateInsuranceKeywordsOutputSchema = z.object({
  keywords: z
    .array(z.string())
    .describe('Array of location-based insurance keywords'),
  totalGenerated: z
    .number()
    .describe('Total number of keywords generated'),
  cities: z
    .array(z.string())
    .describe('Cities covered in the keywords'),
});

export type GenerateInsuranceKeywordsOutput = z.infer<typeof GenerateInsuranceKeywordsOutputSchema>;

export async function generateInsuranceKeywords(
  input: GenerateInsuranceKeywordsInput = {}
): Promise<GenerateInsuranceKeywordsOutput> {
  return generateInsuranceKeywordsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateInsuranceKeywordsPrompt',
  input: {schema: GenerateInsuranceKeywordsInputSchema},
  output: {schema: GenerateInsuranceKeywordsOutputSchema},
  prompt: `You are an expert keyword generator for life insurance lead generation in Central Florida.

Generate 300+ unique location-based keywords targeting these Central Florida cities:
- Kissimmee, Orlando, Davenport, Poinciana, Celebration, Haines City, Winter Haven, St. Cloud, Sanford, Clermont

Create keyword variations for each city using these patterns:
- "life insurance quote {city}"
- "burial policy {city}"
- "term coverage {city}"
- "affordable life insurance near {city}"
- "family protection plan {city}"
- "life insurance agent {city}"
- "whole life insurance {city}"
- "final expense insurance {city}"
- "life insurance rates {city}"
- "life insurance company {city}"
- "life insurance broker {city}"
- "life insurance quotes {city}"
- "cheap life insurance {city}"
- "life insurance policy {city}"
- "life insurance coverage {city}"
- "life insurance cost {city}"
- "life insurance premium {city}"
- "life insurance benefits {city}"
- "life insurance options {city}"
- "life insurance plans {city}"

Also include variations with:
- "FL" instead of city name
- "Florida" instead of city name
- "Central Florida"
- "near me" variations
- "local" variations

Ensure you generate AT LEAST 300 unique keywords. Prioritize high-intent keywords that indicate someone is actively looking for life insurance.

Return the keywords as an array of strings, along with the total count and cities covered.`,
});

const generateInsuranceKeywordsFlow = ai.defineFlow(
  {
    name: 'generateInsuranceKeywordsFlow',
    inputSchema: GenerateInsuranceKeywordsInputSchema,
    outputSchema: GenerateInsuranceKeywordsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
