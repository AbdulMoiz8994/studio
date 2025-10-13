'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating ad copy.
 *
 * The flow takes a campaign objective, target audience, and platform to
 * generate a compelling headline, body, call to action, and visual ideas for an ad.
 *
 * @interface GenerateAdCopyInput - The input type for the generateAdCopy function.
 * @interface GenerateAdCopyOutput - The output type for the generateAdCopy function.
 * @function generateAdCopy - The main function to generate ad copy.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const GenerateAdCopyInputSchema = z.object({
  objective: z.string().describe('The main goal of the ad campaign.'),
  targetAudience: z.string().describe('A description of the target audience.'),
  platform: z.string().describe('The platform where the ad will be displayed (e.g., Facebook, Google Ads).'),
});
export type GenerateAdCopyInput = z.infer<typeof GenerateAdCopyInputSchema>;

const GenerateAdCopyOutputSchema = z.object({
  headline: z.string().describe('A compelling headline for the ad.'),
  body: z.string().describe('The main body text of the ad.'),
  callToAction: z.string().describe('A clear and concise call to action (e.g., "Learn More", "Sign Up").'),
  photoSuggestion: z.string().describe('A suggestion for a compelling photo to use with the ad.'),
  videoSuggestion: z.string().describe('A concept for a short video ad (e.g., a storyboard or script idea).'),
});
export type GenerateAdCopyOutput = z.infer<typeof GenerateAdCopyOutputSchema>;

export async function generateAdCopy(input: GenerateAdCopyInput): Promise<GenerateAdCopyOutput> {
  return generateAdCopyFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateAdCopyPrompt',
  input: { schema: GenerateAdCopyInputSchema },
  output: { schema: GenerateAdCopyOutputSchema },
  prompt: `You are an expert digital marketing copywriter and creative director for a life insurance business. Your task is to create high-performing ad copy and visual concepts.

  Campaign Details:
  - Objective: {{{objective}}}
  - Target Audience: {{{targetAudience}}}
  - Platform: {{{platform}}}

  Based on these details, generate the following components for the ad:
  1.  **Headline:** A short, attention-grabbing headline that speaks directly to the target audience's needs or pain points.
  2.  **Body:** Persuasive and concise ad copy. Highlight the key benefits, address potential objections, and create a sense of urgency or value.
  3.  **Call to Action:** A clear and compelling call to action that tells the user exactly what to do next.
  4.  **Photo Suggestion:** A descriptive idea for a static image that would capture attention and align with the ad's message.
  5.  **Video Suggestion:** A brief concept for a 15-30 second video. This could be a simple scene, a motion graphic idea, or a short script.

  The tone should be direct, trustworthy, and benefit-driven.
  `,
});

const generateAdCopyFlow = ai.defineFlow(
  {
    name: 'generateAdCopyFlow',
    inputSchema: GenerateAdCopyInputSchema,
    outputSchema: GenerateAdCopyOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
