'use server';

/**
 * @fileOverview A flow for collecting publicly available leads from online sources and extracting lead information using GenAI.
 *
 * - collectAndExtractLeads - A function that initiates the lead collection and extraction process.
 * - CollectAndExtractLeadsInput - The input type for the collectAndExtractLeads function.
 * - CollectAndExtractLeadsOutput - The return type for the collectAndExtractLeads function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const CollectAndExtractLeadsInputSchema = z.object({
  searchQuery: z
    .string()
    .describe('The search query to use to find potential leads.'),
  numResults: z
    .number()
    .int()
    .min(1)
    .max(10) // Limiting results to avoid overwhelming the LLM and exceeding token limits.
    .describe('The number of search results to process.'),
});
export type CollectAndExtractLeadsInput = z.infer<
  typeof CollectAndExtractLeadsInputSchema
>;

const LeadInfoSchema = z.object({
  name: z.string().describe('The name of the lead.'),
  email: z.string().email().describe('The email address of the lead.'),
  phone: z.string().describe('The phone number of the lead.'),
  location: z.string().describe('The location of the lead.'),
  sourceUrl: z.string().url().describe('The URL where the lead was found.'),
});

const CollectAndExtractLeadsOutputSchema = z.array(LeadInfoSchema).describe(
  'An array of lead information extracted from online sources.'
);
export type CollectAndExtractLeadsOutput = z.infer<
  typeof CollectAndExtractLeadsOutputSchema
>;

async function performWebSearch(query: string, numResults: number): Promise<string[]> {
  // In a real application, this would perform a web search using a search engine API.
  // For the purpose of this example, we'll return mock search results.
  const mockResults = [];
  for (let i = 0; i < numResults; i++) {
    mockResults.push(`https://example.com/lead${i + 1}`);
  }
  return mockResults;
}

async function scrapeWebsiteContent(url: string): Promise<string> {
  // In a real application, this would scrape the content of the website at the given URL.
  // For the purpose of this example, we'll return mock website content.
  return `Mock website content for ${url}. This content contains information about a potential lead.  Name: John Doe, Email: john.doe@example.com, Phone: 555-555-5555, Location: Anytown, USA`;
}

export async function collectAndExtractLeads(
  input: CollectAndExtractLeadsInput
): Promise<CollectAndExtractLeadsOutput> {
  return collectAndExtractLeadsFlow(input);
}

const extractLeadInfoPrompt = ai.definePrompt({
  name: 'extractLeadInfoPrompt',
  input: {
    schema: z.object({
      websiteContent: z
        .string()
        .describe('The content of the website to extract lead information from.'),
      sourceUrl: z.string().url().describe('The URL of the website.'),
    }),
  },
  output: {schema: LeadInfoSchema},
  prompt: `You are an expert lead generation specialist. Extract lead information from the following website content.

Website Content:
{{websiteContent}}

Source URL: {{sourceUrl}}

Ensure that the email address is valid and the phone number is properly formatted.`,
});

const collectAndExtractLeadsFlow = ai.defineFlow(
  {
    name: 'collectAndExtractLeadsFlow',
    inputSchema: CollectAndExtractLeadsInputSchema,
    outputSchema: CollectAndExtractLeadsOutputSchema,
  },
  async input => {
    const searchResults = await performWebSearch(
      input.searchQuery,
      input.numResults
    );

    const leadInformation = await Promise.all(
      searchResults.map(async sourceUrl => {
        const websiteContent = await scrapeWebsiteContent(sourceUrl);
        try {
          // Added try-catch to handle cases where prompt fails and returns null.
          const {output} = await extractLeadInfoPrompt({
            websiteContent,
            sourceUrl,
          });
          return output!;
        } catch (e) {
          console.error(`Failed to extract lead info from ${sourceUrl}: ${e}`);
          return null;
        }
      })
    );

    // Filter out any null values that might have been returned due to errors.
    return leadInformation.filter(lead => lead !== null) as CollectAndExtractLeadsOutput;
  }
);
