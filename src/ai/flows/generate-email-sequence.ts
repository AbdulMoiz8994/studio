'use server';

/**
 * @fileOverview AI agent that generates personalized 3-email sequences for life insurance leads.
 *
 * - generateEmailSequence - A function that generates a complete 3-email sequence.
 * - GenerateEmailSequenceInput - The input type for the generateEmailSequence function.
 * - GenerateEmailSequenceOutput - The return type for the generateEmailSequence function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateEmailSequenceInputSchema = z.object({
  leadName: z.string().describe('The name of the lead.'),
  leadEmail: z.string().describe('The email address of the lead.'),
  leadCity: z.string().describe('The city where the lead is located.'),
  leadContext: z.string().describe('Contextual information about the lead (source, keyword, intent).'),
  intentScore: z.number().min(0).max(100).describe('The numeric intent score of the lead.'),
  intentLabel: z.enum(['Hot', 'Warm', 'Cold']).describe('The categorical intent score.'),
});

export type GenerateEmailSequenceInput = z.infer<typeof GenerateEmailSequenceInputSchema>;

const GenerateEmailSequenceOutputSchema = z.object({
  emails: z.array(z.object({
    subject: z.string().describe('The subject line of the email.'),
    body: z.string().describe('The body content of the email.'),
    sendDelay: z.number().describe('Hours to wait before sending this email.'),
    emailType: z.enum(['introduction', 'follow_up', 'final_offer']).describe('The type of email in the sequence.'),
  })).length(3).describe('Array of exactly 3 emails in sequence.'),
});

export type GenerateEmailSequenceOutput = z.infer<typeof GenerateEmailSequenceOutputSchema>;

export async function generateEmailSequence(
  input: GenerateEmailSequenceInput
): Promise<GenerateEmailSequenceOutput> {
  return generateEmailSequenceFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateEmailSequencePrompt',
  input: {schema: GenerateEmailSequenceInputSchema},
  output: {schema: GenerateEmailSequenceOutputSchema},
  prompt: `You are an expert email marketer specializing in life insurance lead nurturing. Your goal is to craft a compelling 3-email sequence that converts prospects into clients.

Lead Information:
- Name: {{{leadName}}}
- Email: {{{leadEmail}}}
- City: {{{leadCity}}}
- Context: {{{leadContext}}}
- Intent Score: {{{intentScore}}}/100 ({{{intentLabel}}})

Create a 3-email sequence using "Show Me You Know Me" personalization style combined with Alex Hormozi's direct-response tone:

EMAIL 1 (Introduction + Free Quote Offer) - Send immediately:
- Subject: Personalize with name and city
- Body: Show you understand their specific situation, offer free quote
- Tone: Direct, benefit-focused, clear value proposition
- CTA: Get free quote

EMAIL 2 (Coverage Options & Benefits) - Send after 24 hours:
- Subject: Reference their city and specific needs
- Body: Explain different coverage options, benefits, address objections
- Tone: Educational but still direct, build urgency
- CTA: Schedule consultation or get quote

EMAIL 3 (Last-Chance Offer) - Send after 72 hours:
- Subject: Create urgency with time-sensitive offer
- Body: Final offer, limited-time discount or bonus, social proof
- Tone: Urgent but not pushy, emphasize scarcity
- CTA: Final call to action

Personalization Requirements:
- Use their name and city in every email
- Reference their specific search behavior/keyword
- Show understanding of their local market (Central Florida)
- Address their specific intent level (Hot/Warm/Cold)
- Include relevant local references when appropriate

Alex Hormozi Direct-Response Principles:
- Short, punchy sentences
- Clear benefits over features
- Strong, specific calls to action
- Address objections proactively
- Create urgency without being manipulative

Return exactly 3 emails with subject, body, sendDelay (in hours), and emailType.`,
});

const generateEmailSequenceFlow = ai.defineFlow(
  {
    name: 'generateEmailSequenceFlow',
    inputSchema: GenerateEmailSequenceInputSchema,
    outputSchema: GenerateEmailSequenceOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
