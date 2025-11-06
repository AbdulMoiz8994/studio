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

Generate 300+ unique location-based keywords targeting INDIVIDUALS who are actively seeking life insurance (not businesses/agents selling insurance) in these Central Florida cities:
- Kissimmee, Orlando, Davenport, Poinciana, Celebration, Haines City, Winter Haven, St. Cloud, Sanford, Clermont

Create keyword variations for each city using these CONSUMER-INTENT patterns (people looking to buy, not businesses selling):
- "looking for life insurance {city}"
- "need life insurance quote {city}"
- "want to buy life insurance {city}"
- "best life insurance {city}"
- "comparing life insurance {city}"
- "life insurance reviews {city}"
- "should I get life insurance {city}"
- "is life insurance worth it {city}"
- "what life insurance to buy {city}"
- "life insurance recommendations {city}"
- "life insurance experiences {city}"
- "life insurance advice {city}"
- "affordable life insurance {city}"
- "cheap life insurance {city}"
- "life insurance quote {city}"
- "life insurance rates {city}"
- "life insurance cost {city}"
- "how much does life insurance cost {city}"
- "which life insurance is best {city}"
- "life insurance options {city}"
- "term life insurance {city}"
- "whole life insurance {city}"
- "final expense insurance {city}"
- "burial policy {city}"
- "family protection plan {city}"

AVOID business-focused patterns like:
- "life insurance agent {city}" (finds businesses)
- "life insurance company {city}" (finds businesses)
- "life insurance broker {city}" (finds businesses)

Also include variations with:
- "FL" instead of city name
- "Florida" instead of city name
- "Central Florida"
- "near me" variations
- "local" variations
- Forum/social media focused: "life insurance reddit {city}", "life insurance quora {city}"

Ensure you generate AT LEAST 300 unique keywords. Prioritize high-intent keywords that indicate someone is actively looking to PURCHASE life insurance (not sell it).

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
