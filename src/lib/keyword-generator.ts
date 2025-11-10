/**
 * @fileOverview Modular keyword generation service
 * Wraps the AI flow for reuse in UI components and future API endpoints
 */

'use client';

import { generateSearchTermsAction } from '@/app/actions';

export interface KeywordGenerationOptions {
  mode?: 'location-focused' | 'auto';
  targetCity?: string;
  termCount?: number;
  refreshCache?: boolean;
}

export interface KeywordGenerationResult {
  keywords: string[];
  totalGenerated: number;
  cities: string[];
  categories?: {
    generalNeed: number;
    priceRate: number;
    familyPolicy: number;
    locationIntent: number;
    highIntent: number;
  };
}

/**
 * Generate search terms using AI
 * This is a modular service that can be used in UI components and API endpoints
 */
export async function generateSearchTerms(
  options: KeywordGenerationOptions = {}
): Promise<KeywordGenerationResult> {
  try {
    const result = await generateSearchTermsAction({
      mode: options.mode,
      targetCity: options.targetCity,
      termCount: options.termCount || 200,
      refreshCache: options.refreshCache || false,
    });

    return {
      keywords: result.keywords,
      totalGenerated: result.totalGenerated,
      cities: result.cities,
      categories: result.categories,
    };
  } catch (error: any) {
    console.error('Keyword generation error:', error);
    throw new Error(`Failed to generate keywords: ${error.message || 'Unknown error'}`);
  }
}

