import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';

// Use GEMINI_API_KEY if provided, otherwise fall back to default behavior
const geminiApiKey = process.env.GEMINI_API_KEY;

export const ai = genkit({
  plugins: [
    googleAI(
      geminiApiKey
        ? {
            apiKey: geminiApiKey,
          }
        : undefined
    ),
  ],
  model: 'googleai/gemini-2.5-flash',
});
