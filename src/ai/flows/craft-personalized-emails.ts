'use server';

/**
 * @fileOverview This file defines a Genkit flow for crafting personalized emails to new leads.
 *
 * The flow takes lead information as input and generates a personalized email
 * using a combination of the "Show Me You Know Me" personalization style and
 * the Alex Hormozi direct-response tone.
 *
 * @interface CraftPersonalizedEmailsInput - The input type for the craftPersonalizedEmails function.
 * @interface CraftPersonalizedEmailsOutput - The output type for the craftPersonalizedEmails function.
 * @function craftPersonalizedEmails - The main function to craft personalized emails.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const CraftPersonalizedEmailsInputSchema = z.object({
  leadName: z.string().describe('The name of the lead.'),
  leadContext: z.string().describe('Contextual information about the lead (e.g., industry, interests, recent activities).'),
  insuranceType: z.string().describe('The type of life insurance to offer.'),
});
export type CraftPersonalizedEmailsInput = z.infer<typeof CraftPersonalizedEmailsInputSchema>;

const CraftPersonalizedEmailsOutputSchema = z.object({
  emailSubject: z.string().describe('The subject line of the personalized email.'),
  emailBody: z.string().describe('The body of the personalized email.'),
});
export type CraftPersonalizedEmailsOutput = z.infer<typeof CraftPersonalizedEmailsOutputSchema>;

export async function craftPersonalizedEmails(input: CraftPersonalizedEmailsInput): Promise<CraftPersonalizedEmailsOutput> {
  return craftPersonalizedEmailsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'craftPersonalizedEmailsPrompt',
  input: {schema: CraftPersonalizedEmailsInputSchema},
  output: {schema: CraftPersonalizedEmailsOutputSchema},
  prompt: `You are an expert copywriter specializing in personalized email marketing for life insurance.
  Your goal is to craft emails that resonate with new leads, using a combination of the "Show Me You Know Me" personalization style (demonstrating you understand their needs and context) and the Alex Hormozi direct-response tone (clear, concise, and action-oriented).

  Here's the lead information:
  Lead Name: {{{leadName}}}
  Lead Context: {{{leadContext}}}
  Insurance Type: {{{insuranceType}}}

  Craft an email subject and body that:
  *   Grabs their attention immediately.
  *   Shows you understand their specific situation (based on the provided context).
  *   Clearly explains how the life insurance can benefit them.
  *   Includes a clear call to action.
  *   Adheres to the Alex Hormozi direct-response tone (short, direct, and benefit-driven).

  Subject:`,
});

const craftPersonalizedEmailsFlow = ai.defineFlow(
  {
    name: 'craftPersonalizedEmailsFlow',
    inputSchema: CraftPersonalizedEmailsInputSchema,
    outputSchema: CraftPersonalizedEmailsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
