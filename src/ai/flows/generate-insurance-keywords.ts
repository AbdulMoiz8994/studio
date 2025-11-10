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
  mode: z
    .enum(['location-focused', 'auto'])
    .optional()
    .describe('Generation mode: location-focused (single city) or auto (multiple cities)'),
  targetCity: z
    .string()
    .optional()
    .describe('Target city name for location-focused mode (e.g., "Orlando, FL")'),
  termCount: z
    .number()
    .optional()
    .describe('Number of keywords to generate (default: 200)'),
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
  categories: z
    .object({
      generalNeed: z.number().describe('Count of "Need/Looking for/Want" phrases'),
      priceRate: z.number().describe('Count of price and rate-focused keywords'),
      familyPolicy: z.number().describe('Count of family/policy type keywords'),
      locationIntent: z.number().describe('Count of location + intent combos'),
      highIntent: z.number().describe('Count of high-intent action phrases'),
    })
    .optional()
    .describe('Breakdown of keywords by category'),
});

export type GenerateInsuranceKeywordsOutput = z.infer<typeof GenerateInsuranceKeywordsOutputSchema>;

export async function generateInsuranceKeywords(
  input: GenerateInsuranceKeywordsInput = {}
): Promise<GenerateInsuranceKeywordsOutput> {
  // Set default termCount if not provided
  const inputWithDefaults = {
    ...input,
    termCount: input.termCount || 200,
  };
  return generateInsuranceKeywordsFlow(inputWithDefaults);
}

const generateInsuranceKeywordsFlow = ai.defineFlow(
  {
    name: 'generateInsuranceKeywordsFlow',
    inputSchema: GenerateInsuranceKeywordsInputSchema,
    outputSchema: GenerateInsuranceKeywordsOutputSchema,
  },
  async input => {
    // Build dynamic prompt based on input
    const termCount = input.termCount || 200;
    const mode = input.mode;
    const targetCity = input.targetCity;

    let locationInstruction = '';
    if (mode === 'location-focused' && targetCity) {
      locationInstruction = `Generate EXACTLY ${termCount} unique location-based keywords targeting INDIVIDUALS who are actively seeking life insurance (not businesses/agents selling insurance) for the city: ${targetCity}

ALL keywords must include "${targetCity}" or variations of the city name. Focus exclusively on this single city.`;
    } else if (mode === 'auto') {
      locationInstruction = `Generate EXACTLY ${termCount} unique location-based keywords targeting INDIVIDUALS who are actively seeking life insurance (not businesses/agents selling insurance).

Distribute keywords across multiple major US cities (mix of cities like New York, Los Angeles, Chicago, Houston, Phoenix, Philadelphia, San Antonio, Miami, Atlanta, Seattle, Denver, Boston, etc.). Vary the cities throughout the keywords.`;
    } else {
      locationInstruction = `Generate EXACTLY ${termCount} unique location-based keywords targeting INDIVIDUALS who are actively seeking life insurance (not businesses/agents selling insurance).

Use a mix of major US cities throughout the keywords.`;
    }

    const dynamicPrompt = `You are an expert keyword generator for life insurance lead generation.

${locationInstruction}

You MUST generate exactly ${termCount} keywords distributed across these 5 categories (approximately 40 keywords per category):

1. 🏠 GENERAL "NEED / LOOKING FOR / WANT" PHRASES (40 keywords)
   Examples: "need life insurance {city}", "looking for life insurance {city}", "want to buy life insurance {city}", "seeking life insurance {city}", "searching for life insurance {city}"

2. 💰 PRICE AND RATE-FOCUSED KEYWORDS (40 keywords)
   Examples: "life insurance quote {city}", "life insurance rates {city}", "affordable life insurance {city}", "cheap life insurance {city}", "life insurance cost {city}", "how much does life insurance cost {city}", "life insurance price {city}"

3. 👨‍👩‍👧‍👦 FAMILY / POLICY TYPE KEYWORDS (40 keywords)
   Examples: "term life insurance {city}", "whole life insurance {city}", "family life insurance {city}", "final expense insurance {city}", "burial policy {city}", "family protection plan {city}", "life insurance for family {city}"

4. 🗺️ LOCATION + INTENT COMBOS (40 keywords)
   Examples: "life insurance {city} near me", "local life insurance {city}", "life insurance {city} agent", "best life insurance {city}", "life insurance options {city}", "life insurance {city} reviews"

5. ⚙️ HIGH-INTENT ACTION PHRASES (40 keywords)
   Examples: "buy life insurance {city}", "get life insurance quote {city}", "apply for life insurance {city}", "purchase life insurance {city}", "compare life insurance {city}", "shop for life insurance {city}"

AVOID business-focused patterns like:
- "life insurance agent {city}" (finds businesses)
- "life insurance company {city}" (finds businesses)
- "life insurance broker {city}" (finds businesses)

Also include variations with:
- State abbreviations (e.g., "FL", "CA", "TX")
- Full state names (e.g., "Florida", "California", "Texas")
- "near me" variations
- "local" variations
- Forum/social media focused: "life insurance reddit {city}", "life insurance quora {city}"

Ensure you generate EXACTLY ${termCount} unique keywords. Prioritize high-intent keywords that indicate someone is actively looking to PURCHASE life insurance (not sell it).

IMPORTANT: Return your response as a valid JSON object with the following structure:
{
  "keywords": ["keyword1", "keyword2", ...],
  "totalGenerated": ${termCount},
  "cities": ["city1", "city2", ...],
  "categories": {
    "generalNeed": <number>,
    "priceRate": <number>,
    "familyPolicy": <number>,
    "locationIntent": <number>,
    "highIntent": <number>
  }
}

Return ONLY the JSON object, no other text.`;

    // Use ai.generate with a simple prompt first, then parse manually if needed
    // But actually, let's try using the model's native JSON mode by instructing it in the prompt
    const response = await ai.generate({
      model: 'googleai/gemini-2.5-flash',
      prompt: dynamicPrompt,
    });

    // Parse the response text as JSON
    const responseText = response.text;
    try {
      // Try to extract JSON from the response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return parsed as GenerateInsuranceKeywordsOutput;
      }
      // If no JSON found, try to parse the whole response
      return JSON.parse(responseText) as GenerateInsuranceKeywordsOutput;
    } catch (error) {
      // If parsing fails, throw an error with the response text for debugging
      throw new Error(`Failed to parse AI response as JSON. Response: ${responseText.substring(0, 500)}`);
    }
  }
);
