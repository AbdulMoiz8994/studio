/**
 * @fileOverview Lead harvesting system using Google Custom Search API.
 * 
 * Harvests publicly available leads from web searches using generated keywords.
 * Extracts contact information and stores in Firestore.
 */

import { collection, addDoc, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { InsuranceLead } from '@/lib/types';

interface GoogleSearchResult {
  title: string;
  link: string;
  snippet: string;
  displayLink: string;
}

interface GoogleSearchResponse {
  items?: GoogleSearchResult[];
  searchInformation: {
    totalResults: string;
  };
}

export interface LeadHarvestResult {
  leadsFound: number;
  leadsAdded: number;
  duplicatesSkipped: number;
  errors: string[];
  quotaUsed?: number;
  quotaRemaining?: number;
}

export interface TestExtractionResult {
  rawResponse: any;
  extractedLeads: InsuranceLead[];
  parseAttempts: number;
  errors: string[];
  quotaUsed?: number;
  quotaRemaining?: number;
}

export class LeadHarvester {
  private apiKey: string;
  private searchEngineId: string;
  private rateLimitDelay: number = 1000; // 1 second between requests

  constructor(apiKey: string, searchEngineId: string) {
    this.apiKey = apiKey;
    this.searchEngineId = searchEngineId;
  }

  /**
   * Harvest leads using a batch of keywords (SMART VERSION - limits API usage)
   */
  async harvestLeads(keywords: string[]): Promise<LeadHarvestResult> {
    const result: LeadHarvestResult = {
      leadsFound: 0,
      leadsAdded: 0,
      duplicatesSkipped: 0,
      errors: [],
      quotaUsed: 0,
      quotaRemaining: 100
    };

    // PRIORITIZE: Only use top 15-20 high-intent keywords (not 100!)
    // This makes each API call count and stays under free tier limits
    const prioritizedKeywords = this.prioritizeKeywords(keywords).slice(0, 20);
    
    console.log(`Processing ${prioritizedKeywords.length} prioritized keywords (out of ${keywords.length} total)`);

    // Process keywords one at a time to avoid quota issues
    for (const keyword of prioritizedKeywords) {
      try {
        // Check quota before each search
        if (result.quotaUsed && result.quotaUsed >= 95) {
          result.errors.push(`Quota limit approaching. Stopping at ${result.quotaUsed}/100 searches.`);
          break;
        }

        const searchResults = await this.searchKeyword(keyword);
        const leads = await this.extractLeadsEnhanced(searchResults, keyword);
        
        result.leadsFound += leads.length;
        result.quotaUsed = (result.quotaUsed || 0) + 1;
        result.quotaRemaining = 100 - result.quotaUsed;

        for (const lead of leads) {
          const isDuplicate = await this.isDuplicateLead(lead.email);
          if (isDuplicate) {
            result.duplicatesSkipped++;
            continue;
          }

          await this.saveLead(lead);
          result.leadsAdded++;
        }

        // Small delay between searches to avoid rate limits
        await this.delay(500);
      } catch (error: any) {
        // Handle quota exceeded gracefully
        if (error.message?.includes('429') || error.message?.includes('quota')) {
          result.errors.push(`Quota exceeded at keyword "${keyword}". Used ${result.quotaUsed || 0} searches.`);
          result.quotaUsed = 100;
          result.quotaRemaining = 0;
          break;
        }
        result.errors.push(`Keyword "${keyword}": ${error.message || error}`);
      }
    }

    return result;
  }

  /**
   * Prioritize keywords by intent (high-intent first)
   */
  private prioritizeKeywords(keywords: string[]): string[] {
    // High-intent keywords (people actively searching)
    const highIntentPatterns = [
      'quote', 'price', 'cost', 'rate', 'affordable', 'cheap', 
      'get', 'buy', 'purchase', 'apply', 'coverage now'
    ];

    // Medium-intent keywords
    const mediumIntentPatterns = [
      'agent', 'broker', 'company', 'compare', 'options', 'plans'
    ];

    const highIntent: string[] = [];
    const mediumIntent: string[] = [];
    const lowIntent: string[] = [];

    for (const keyword of keywords) {
      const keywordLower = keyword.toLowerCase();
      if (highIntentPatterns.some(pattern => keywordLower.includes(pattern))) {
        highIntent.push(keyword);
      } else if (mediumIntentPatterns.some(pattern => keywordLower.includes(pattern))) {
        mediumIntent.push(keyword);
      } else {
        lowIntent.push(keyword);
      }
    }

    // Return: high intent first, then medium, then low
    return [...highIntent, ...mediumIntent, ...lowIntent];
  }

  /**
   * Extract leads with enhanced parsing (async version)
   */
  private async extractLeadsEnhanced(results: GoogleSearchResult[], keyword: string): Promise<InsuranceLead[]> {
    const leads: InsuranceLead[] = [];

    for (const result of results) {
      try {
        const lead = await this.parseLeadEnhanced(result, keyword);
        if (lead) {
          leads.push(lead);
        }
      } catch (err: any) {
        // Continue with other results if one fails
        console.error(`Failed to parse result from ${result.link}:`, err.message);
      }
    }

    return leads;
  }

  /**
   * Process a batch of keywords (legacy method - kept for backward compatibility)
   * New harvestLeads method doesn't use this anymore
   */
  private async processBatch(keywords: string[]): Promise<LeadHarvestResult> {
    const result: LeadHarvestResult = {
      leadsFound: 0,
      leadsAdded: 0,
      duplicatesSkipped: 0,
      errors: []
    };

    for (const keyword of keywords) {
      try {
        const searchResults = await this.searchKeyword(keyword);
        const leads = this.extractLeadsFromResults(searchResults, keyword);
        
        result.leadsFound += leads.length;

        for (const lead of leads) {
          const isDuplicate = await this.isDuplicateLead(lead.email);
          if (isDuplicate) {
            result.duplicatesSkipped++;
            continue;
          }

          await this.saveLead(lead);
          result.leadsAdded++;
        }

        // Small delay between keyword searches
        await this.delay(200);
      } catch (error: any) {
        result.errors.push(`Keyword "${keyword}": ${error.message || error}`);
      }
    }

    return result;
  }

  /**
   * Search for a single keyword using Google Custom Search API
   * Returns full response for testing/debugging
   */
  async searchKeywordRaw(keyword: string): Promise<{ response: GoogleSearchResponse; items: GoogleSearchResult[] }> {
    const url = new URL('https://www.googleapis.com/customsearch/v1');
    url.searchParams.set('key', this.apiKey);
    url.searchParams.set('cx', this.searchEngineId);
    url.searchParams.set('q', keyword);
    url.searchParams.set('num', '10'); // Max results per query

    const response = await fetch(url.toString());
    
    if (!response.ok) {
      let errorMessage = `Search API error: ${response.status} ${response.statusText}`;
      
      if (response.status === 403) {
        errorMessage += '. This usually means: 1) Custom Search API is not enabled, 2) API key is invalid, or 3) API key has restrictions. Check Google Cloud Console.';
      } else if (response.status === 400) {
        errorMessage += '. This usually means the Search Engine ID is invalid. Check your GOOGLE_SEARCH_ENGINE_ID.';
      } else if (response.status === 429) {
        errorMessage += '. Quota exceeded. Daily limit of 100 queries reached.';
      }
      
      throw new Error(errorMessage);
    }

    const data: GoogleSearchResponse = await response.json();
    return { response: data, items: data.items || [] };
  }

  /**
   * Search for a single keyword using Google Custom Search API
   */
  private async searchKeyword(keyword: string): Promise<GoogleSearchResult[]> {
    const result = await this.searchKeywordRaw(keyword);
    return result.items;
  }

  /**
   * Test search and extraction with detailed output
   */
  async testSearchAndExtract(keyword: string): Promise<TestExtractionResult> {
    const errors: string[] = [];
    let rawResponse: any = null;
    let extractedLeads: InsuranceLead[] = [];
    let parseAttempts = 0;

    try {
      // Perform search
      const searchResult = await this.searchKeywordRaw(keyword);
      rawResponse = searchResult.response;
      const items = searchResult.items;

      parseAttempts = items.length;

      // Try enhanced extraction for each result
      for (const item of items) {
        try {
          const lead = await this.parseLeadEnhanced(item, keyword);
          if (lead) {
            extractedLeads.push(lead);
          }
        } catch (err: any) {
          errors.push(`Failed to parse result from ${item.link}: ${err.message}`);
        }
      }

      // Estimate quota (this is approximate)
      // In production, track this more accurately
      const quotaUsed = 1; // One search used
      const quotaRemaining = 100 - quotaUsed; // Free tier limit

      return {
        rawResponse,
        extractedLeads,
        parseAttempts,
        errors,
        quotaUsed,
        quotaRemaining,
      };
    } catch (error: any) {
      errors.push(error.message);
      return {
        rawResponse,
        extractedLeads,
        parseAttempts,
        errors,
      };
    }
  }

  /**
   * Extract lead information from search results
   */
  private extractLeadsFromResults(results: GoogleSearchResult[], keyword: string): InsuranceLead[] {
    const leads: InsuranceLead[] = [];

    for (const result of results) {
      const lead = this.parseLeadFromResult(result, keyword);
      if (lead) {
        leads.push(lead);
      }
    }

    return leads;
  }

  /**
   * Enhanced parsing with multiple strategies
   */
  private async parseLeadEnhanced(result: GoogleSearchResult, keyword: string): Promise<InsuranceLead | null> {
    const { title, snippet, link, displayLink } = result;
    const fullText = `${title} ${snippet}`.toLowerCase();

    // Strategy 1: Quick extraction from snippet (most common case)
    const quickExtract = this.parseFromSnippet(title, snippet, link, displayLink, keyword);
    if (quickExtract && quickExtract.email) {
      return quickExtract;
    }

    // Strategy 2: Extract from business directory URLs (Yelp, Google Maps, BBB)
    if (this.isBusinessDirectory(displayLink)) {
      const directoryExtract = this.parseFromBusinessDirectory(title, snippet, link, displayLink, keyword);
      if (directoryExtract) {
        return directoryExtract;
      }
    }

    // Strategy 3: Try to extract name and city even without email
    // Some directories require visiting the page, but we can infer leads from business listings
    if (this.looksLikeInsuranceBusiness(title, snippet)) {
      const businessExtract = this.parseInsuranceBusiness(title, snippet, link, displayLink, keyword);
      if (businessExtract) {
        return businessExtract;
      }
    }

    return null;
  }

  /**
   * Quick parse from snippet (original method, improved)
   */
  private parseFromSnippet(title: string, snippet: string, link: string, displayLink: string, keyword: string): InsuranceLead | null {
    const fullText = `${title} ${snippet}`;
    const fullTextLower = fullText.toLowerCase();

    // Look for email patterns (multiple formats)
    const emailPatterns = [
      /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, // Standard
      /([a-zA-Z0-9._%+-]+\[at\][a-zA-Z0-9.-]+\[dot\][a-zA-Z]{2,})/g, // Obfuscated
      /([a-zA-Z0-9._%+-]+\s+at\s+[a-zA-Z0-9.-]+\s+dot\s+[a-zA-Z]{2,})/g, // Text obfuscated
    ];

    let email: string | null = null;
    for (const pattern of emailPatterns) {
      const matches = fullText.match(pattern);
      if (matches && matches.length > 0) {
        // Clean up obfuscated emails
        email = matches[0]
          .replace(/\[at\]/gi, '@')
          .replace(/\[dot\]/gi, '.')
          .replace(/\s+at\s+/gi, '@')
          .replace(/\s+dot\s+/gi, '.')
          .trim();
        break;
      }
    }

    if (!email) return null;

    // Validate email format
    if (!this.isValidEmail(email)) return null;

    // Look for phone patterns (multiple formats)
    const phonePatterns = [
      /(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g, // US format
      /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/g, // Without area code brackets
      /(\+\d{1,2}\s?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g, // International
    ];

    let phone: string | undefined = undefined;
    for (const pattern of phonePatterns) {
      const matches = fullText.match(pattern);
      if (matches && matches.length > 0) {
        phone = matches[0].trim();
        break;
      }
    }

    // Extract name (improved patterns)
    const namePatterns = [
      /(?:contact|call|reach|email)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/, // "Contact John Doe"
      /([A-Z][a-z]+\s+[A-Z][a-z]+)/, // "John Doe"
      /(?:agent|advisor|broker):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i, // "Agent: John Doe"
    ];

    let name = 'Unknown';
    for (const pattern of namePatterns) {
      const match = fullText.match(pattern);
      if (match && match[1]) {
        name = match[1].trim();
        break;
      }
    }

    // If no name found, try extracting from title (business name patterns)
    if (name === 'Unknown' && title) {
      const businessNameMatch = title.match(/^([^|,•]+)/); // Everything before | or ,
      if (businessNameMatch) {
        name = businessNameMatch[1].trim();
      }
    }

    const city = this.extractCityFromKeyword(keyword) || this.extractCityFromContent(fullTextLower);
    const intentTag = this.determineIntentTag(fullTextLower);
    const source = this.determineSource(displayLink);

    return {
      id: this.generateLeadId(email, keyword),
      name,
      email,
      phone,
      city: city || 'Central Florida',
      source,
      sourceUrl: link,
      keyword,
      intentTag,
      dateFound: new Date().toISOString(),
      status: 'New'
    };
  }

  /**
   * Parse from business directory listings
   */
  private parseFromBusinessDirectory(title: string, snippet: string, link: string, displayLink: string, keyword: string): InsuranceLead | null {
    // Extract business name from title
    const businessName = title.split('|')[0].split('•')[0].trim();
    
    // Try to extract location/city from title or snippet
    const city = this.extractCityFromKeyword(keyword) || this.extractCityFromContent(`${title} ${snippet}`.toLowerCase());
    
    // For business directories, we often don't get email in snippet
    // But we can create a lead from the business listing
    // Email will need to be filled manually or from page scraping (future enhancement)
    
    // Look for phone in snippet
    const phonePatterns = [
      /(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g,
      /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/g,
    ];

    let phone: string | undefined = undefined;
    for (const pattern of phonePatterns) {
      const matches = snippet.match(pattern);
      if (matches && matches.length > 0) {
        phone = matches[0].trim();
        break;
      }
    }

    // For now, return null if no contact info
    // In future, we could scrape the actual page
    if (!phone) return null;

    // Generate a placeholder email from business name + domain
    // This is not ideal but allows tracking the lead
    const emailDomain = displayLink.replace(/^www\./, '').split('/')[0];
    const email = `contact@${emailDomain}`; // Placeholder

    return {
      id: this.generateLeadId(email, keyword),
      name: businessName,
      email, // Placeholder - needs manual verification
      phone,
      city: city || 'Central Florida',
      source: this.determineSource(displayLink),
      sourceUrl: link,
      keyword,
      intentTag: 'comparing options',
      dateFound: new Date().toISOString(),
      status: 'New'
    };
  }

  /**
   * Parse insurance business listings (even without direct contact)
   */
  private parseInsuranceBusiness(title: string, snippet: string, link: string, displayLink: string, keyword: string): InsuranceLead | null {
    if (!this.looksLikeInsuranceBusiness(title, snippet)) {
      return null;
    }

    const businessName = title.split('|')[0].split('•')[0].trim();
    const city = this.extractCityFromKeyword(keyword) || this.extractCityFromContent(`${title} ${snippet}`.toLowerCase());

    // Generate placeholder email
    const emailDomain = displayLink.replace(/^www\./, '').split('/')[0];
    const email = `info@${emailDomain}`; // Placeholder

    // Try to find phone
    const phoneMatch = snippet.match(/(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/);
    const phone = phoneMatch ? phoneMatch[1] : undefined;

    return {
      id: this.generateLeadId(email, keyword),
      name: businessName,
      email, // Placeholder - needs verification
      phone,
      city: city || 'Central Florida',
      source: this.determineSource(displayLink),
      sourceUrl: link,
      keyword,
      intentTag: 'general interest',
      dateFound: new Date().toISOString(),
      status: 'New'
    };
  }

  /**
   * Check if URL is a business directory
   */
  private isBusinessDirectory(displayLink: string): boolean {
    const directories = ['yelp.com', 'google.com/maps', 'bbb.org', 'yellowpages.com', 'superpages.com', 'whitepages.com'];
    return directories.some(dir => displayLink.includes(dir));
  }

  /**
   * Check if result looks like insurance business
   */
  private looksLikeInsuranceBusiness(title: string, snippet: string): boolean {
    const insuranceKeywords = ['life insurance', 'insurance agent', 'insurance broker', 'insurance company', 'life insurance agent', 'insurance advisor'];
    const text = `${title} ${snippet}`.toLowerCase();
    return insuranceKeywords.some(keyword => text.includes(keyword));
  }

  /**
   * Validate email format
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email) && !email.includes('example.com') && !email.includes('placeholder');
  }

  /**
   * Parse a single search result into a lead (legacy method for backward compatibility)
   */
  private parseLeadFromResult(result: GoogleSearchResult, keyword: string): InsuranceLead | null {
    const parsed = this.parseFromSnippet(result.title, result.snippet, result.link, result.displayLink, keyword);
    return parsed;
  }

  /**
   * Extract city from keyword
   */
  private extractCityFromKeyword(keyword: string): string | null {
    const cities = [
      'Kissimmee', 'Orlando', 'Davenport', 'Poinciana', 'Celebration',
      'Haines City', 'Winter Haven', 'St. Cloud', 'Sanford', 'Clermont'
    ];

    for (const city of cities) {
      if (keyword.toLowerCase().includes(city.toLowerCase())) {
        return city;
      }
    }

    return null;
  }

  /**
   * Extract city from content
   */
  private extractCityFromContent(content: string): string | null {
    const cities = [
      'Kissimmee', 'Orlando', 'Davenport', 'Poinciana', 'Celebration',
      'Haines City', 'Winter Haven', 'St. Cloud', 'Sanford', 'Clermont'
    ];

    for (const city of cities) {
      if (content.includes(city.toLowerCase())) {
        return city;
      }
    }

    return null;
  }

  /**
   * Determine intent tag from content
   */
  private determineIntentTag(content: string): string {
    const hotKeywords = ['quote', 'price', 'cost', 'rate', 'affordable', 'cheap', 'immediate'];
    const warmKeywords = ['compare', 'options', 'plans', 'coverage', 'policy'];
    const coldKeywords = ['information', 'learn', 'about', 'guide'];

    if (hotKeywords.some(keyword => content.includes(keyword))) {
      return 'actively seeking';
    } else if (warmKeywords.some(keyword => content.includes(keyword))) {
      return 'comparing options';
    } else if (coldKeywords.some(keyword => content.includes(keyword))) {
      return 'early interest';
    }

    return 'general interest';
  }

  /**
   * Determine source from display link
   */
  private determineSource(displayLink: string): string {
    if (displayLink.includes('google.com') || displayLink.includes('maps')) {
      return 'Google Maps';
    } else if (displayLink.includes('yelp.com')) {
      return 'Yelp';
    } else if (displayLink.includes('bbb.org')) {
      return 'Better Business Bureau';
    } else if (displayLink.includes('facebook.com')) {
      return 'Facebook';
    } else if (displayLink.includes('linkedin.com')) {
      return 'LinkedIn';
    } else {
      return 'Web Search';
    }
  }

  /**
   * Generate unique lead ID
   */
  private generateLeadId(email: string, keyword: string): string {
    return `${email.replace(/[^a-zA-Z0-9]/g, '')}_${keyword.replace(/[^a-zA-Z0-9]/g, '')}_${Date.now()}`;
  }

  /**
   * Check if lead already exists
   */
  private async isDuplicateLead(email: string): Promise<boolean> {
    if (!db) return false;

    try {
      const leadsRef = collection(db, 'insuranceLeads');
      const q = query(leadsRef, where('email', '==', email), limit(1));
      const snapshot = await getDocs(q);
      return !snapshot.empty;
    } catch (error: any) {
      console.error('Error checking duplicate lead:', error);
      // If permission denied, assume it's not a duplicate to avoid blocking
      if (error.code === 'permission-denied') {
        console.log('Permission denied for duplicate check, proceeding...');
        return false;
      }
      return false;
    }
  }

  /**
   * Save lead to Firestore
   */
  private async saveLead(lead: InsuranceLead): Promise<void> {
    if (!db) throw new Error('Firestore not initialized');

    try {
      await addDoc(collection(db, 'insuranceLeads'), lead);
    } catch (error: any) {
      console.error('Error saving lead:', error);
      // If permission denied, throw a more specific error
      if (error.code === 'permission-denied') {
        throw new Error('Firestore permission denied. Please update Firestore rules to allow writes to insuranceLeads collection.');
      }
      throw error;
    }
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
